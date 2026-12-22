/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import {
  assignRingOrder,
  buildCrossLayout,
  fillRingSlots,
  matchSlots,
  selectNearestMembers,
  shiftLayoutY,
} from "./particleFormations";
import {
  applyCruise,
  applyFormationForces,
  applyRipples,
  createParticle,
  detonateParticles,
  stepParticle,
} from "./particlePhysics";
import { detectQuality, getPreset, TierWatcher } from "./particleQuality";
import {
  createLinkBins,
  drawFormationGlow,
  drawFormationLinks,
  renderParticles,
} from "./particleRenderer";
import { buildPaletteSprites, type ParticleSpriteSet } from "./particleSprites";
import {
  clamp,
  smoothstep,
  TWO_PI,
  type CanvasContext2D,
  type CanvasLike,
  type CrossRun,
  type Particle,
  type ParticleAPI,
  type ParticleEngineOptions,
  type PhaseName,
  type QualityPreset,
  type RingRun,
  type Ripple,
  type ShapeLayout,
  type Tier,
  type Viewport,
} from "./particleTypes";

export type {
  ParticleAPI,
  ParticleEngineOptions,
  PhaseName,
  QualityPreset,
  Tier,
  Viewport,
} from "./particleTypes";

const VANISH_Y_RATIO = 0.46;
const RING_GATHER_MIN_MS = 240;
const RING_GATHER_MAX_MS = 720;
const RING_SPIN_MS = 500;
const RING_TAIL_MS = 520;
const RING_GLOW_SCALE = 0.7;

const CROSS_GATHER_MIN_MS = 320;
const CROSS_GATHER_MAX_MS = 840;
const CROSS_SHOW_MS = 680;
const CROSS_TAIL_MS = 520;

const IMPLODE_MS = 150;
const CONVERGENCE_THRESHOLD = 0.92;
const BURST_FLASH_PEAK = 0.16;
const UNBOUNDED_FRAMES = 95;
const PROCESSING_OPACITY = 0.92;
const IDLE_OPACITY = 0.74;
const RIPPLE_MAX_COUNT = 6;

export class ParticleEngine {
  private ctx: CanvasContext2D;
  private dpr = 1;
  private w = 0;
  private h = 0;
  private quality: QualityPreset;
  private tierWatch: TierWatcher;
  private viewport: () => Viewport;
  private onPage: boolean;
  private skipFrame = false;
  private onResize: ((pw: number, ph: number, dpr: number) => void) | null;
  private onFlash: ((alpha: number) => void) | null;
  private flashEl: HTMLElement | null;

  private particles: Particle[] = [];
  private sprites!: ParticleSpriteSet;
  private layout!: ShapeLayout;
  private components: Particle[][] = [];
  private linkBins: number[][] = createLinkBins();

  private phaseName: PhaseName = "idle";
  private phaseStart = 0;
  private elapsed = 0;
  private time = 0;
  private lastTs = 0;
  private raf = 0;
  private running = false;

  private formStrength = 0;
  private vanish = { x: 0, y: 0 };
  private globalOpacity = 0;
  private screenFlash = 0;
  private flashShown = 0;
  private unboundedFrames = 0;

  private ripples: Ripple[] = [];
  private pulseWave = 0;
  private focusShift = 0;
  private ringRun: RingRun | null = null;
  private crossRun: CrossRun | null = null;
  private memberCount = 0;
  private ringCache: number[] = [];
  private ringCacheAngle = NaN;
  private ringCacheRadius = NaN;
  private step = 1;
  private dtMs = 16.67;

  constructor(
    private canvas: CanvasLike,
    options: ParticleEngineOptions = {}
  ) {
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) throw new Error("2D canvas context unavailable");
    this.ctx = ctx as CanvasContext2D;
    this.flashEl = options.flash ?? null;
    this.quality = options.quality ?? detectQuality();
    this.tierWatch = new TierWatcher(this.quality.tier, options.saveTier);
    this.onPage = !options.viewport;
    this.viewport =
      options.viewport ??
      (() => ({
        w: window.innerWidth,
        h: window.innerHeight,
        dpr: window.devicePixelRatio || 1,
      }));
    this.onResize = options.onResize ?? null;
    this.onFlash = options.onFlash ?? null;

    this.refreshAccent();
    this.resize();
  }

  refreshAccent(): void {
    this.sprites = buildPaletteSprites();
  }

  private loop = (ts: number) => {
    if (!this.running) return;
    if (this.lastTs === 0) this.lastTs = ts;
    const dtMs = Math.min(Math.max(ts - this.lastTs, 1), 50);
    this.dtMs = dtMs;
    this.step = clamp(dtMs / 16.67, 0.05, 2.5);

    if (
      this.onPage &&
      this.quality.tier === "low" &&
      this.phaseName === "idle" &&
      !this.ripples.length &&
      (this.skipFrame = !this.skipFrame)
    ) {
      this.raf = requestAnimationFrame(this.loop);
      return;
    }

    this.lastTs = ts;
    this.time += dtMs * 0.001;
    this.elapsed = ts - this.phaseStart;

    const downgrade = this.tierWatch.add(dtMs);
    if (downgrade) this.applyTier(downgrade);

    this.tickPhase();
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  resize(): void {
    const vp = this.viewport();
    const dpr = Math.min(vp.dpr, this.quality.density);
    if (
      dpr === this.dpr &&
      Math.abs(vp.w - this.w) < 2 &&
      Math.abs(vp.h - this.h) < 2
    ) {
      return;
    }

    const sizeChanged =
      Math.abs(vp.w - this.w) >= 2 || Math.abs(vp.h - this.h) >= 2;
    this.dpr = dpr;
    this.w = vp.w;
    this.h = vp.h;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);

    if ("style" in this.canvas) {
      this.canvas.style.width = `${this.canvas.width}px`;
      this.canvas.style.height = `${this.canvas.height}px`;
      this.canvas.style.transformOrigin = "0 0";
      this.canvas.style.transform = `scale(${1 / this.dpr})`;
    } else {
      this.onResize?.(this.canvas.width, this.canvas.height, this.dpr);
    }

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.vanish.x = this.w / 2;
    this.vanish.y = this.h * VANISH_Y_RATIO;
    if (sizeChanged && this.particles.length) {
      this.relayoutCross(false);
    }
  }

  private spawn(): void {
    const { members, floaters } = this.quality;
    this.layout = buildCrossLayout(members, this.w, this.h);
    this.particles = [];

    for (let i = 0; i < members + floaters; i++) {
      const p = createParticle(
        Math.random() * this.w,
        Math.random() * this.h,
        (Math.random() - 0.5) * 0.4,
        (Math.random() - 0.5) * 0.4,
        0.15 + Math.random() * 0.85,
        Math.random()
      );
      p.isMember = i < members;
      this.particles.push(p);
    }

    this.particles.sort((a, b) => a.depth - b.depth);
    this.memberCount = selectNearestMembers(
      this.particles,
      members,
      this.w * 0.5,
      this.h * 0.5
    ).length;
    this.applyLayout();
  }

  private applyLayout(): void {
    const members = this.particles.filter((p) => p.isMember);
    const assignment = matchSlots(members, this.layout.slots);
    const byComp = new Map<number, { p: Particle; order: number }[]>();

    members.forEach((p, i) => {
      const slot = this.layout.slots[assignment[i]];
      if (!slot) return;
      p.targetX = slot.x;
      p.targetY = slot.y;
      const list = byComp.get(slot.comp);
      if (list) list.push({ p, order: slot.order });
      else byComp.set(slot.comp, [{ p, order: slot.order }]);
    });

    this.components = [...byComp.values()].map((list) =>
      list.sort((a, b) => a.order - b.order).map((item) => item.p)
    );
    this.memberCount = members.length;

    let ringIdx = 0;
    for (const comp of this.components) {
      for (const p of comp) p.ring = ringIdx++;
    }
  }

  private applyTier(tier: Tier): void {
    const preset = getPreset(tier);
    const dprChanged = preset.density !== this.quality.density;
    this.quality = preset;

    if (this.particles.length) {
      let extra =
        this.particles.filter((p) => !p.isMember).length - preset.floaters;
      if (extra > 0) {
        this.particles = this.particles.filter((p) => {
          if (p.isMember || extra <= 0) return true;
          extra--;
          return false;
        });
      }
    }

    if (dprChanged) {
      this.dpr = 0;
      this.resize();
    }
  }

  private relayoutCross(rematch = true): void {
    const count = this.particles.filter((p) => p.isMember).length;
    if (!count) return;
    this.layout = buildCrossLayout(count, this.w, this.h);
    if (this.focusShift) shiftLayoutY(this.layout, this.focusShift);

    if (!rematch && this.components.length) {
      let slotIdx = 0;
      for (const comp of this.components) {
        for (const p of comp) {
          const slot = this.layout.slots[slotIdx++];
          if (!slot) break;
          p.targetX = slot.x;
          p.targetY = slot.y;
        }
      }
      return;
    }

    this.applyLayout();
  }

  private cancelRuns(): void {
    if (this.ringRun) {
      const prev = this.ringRun;
      this.ringRun = null;
      prev.done();
    }
    if (this.crossRun) {
      const prev = this.crossRun;
      this.crossRun = null;
      prev.done();
    }
  }

  playRing(x: number, y: number, onBurst?: () => void): Promise<void> {
    this.cancelRuns();
    this.screenFlash = 0;

    const startAngle = Math.random() * TWO_PI;
    const members = selectNearestMembers(
      this.particles,
      this.quality.members,
      x,
      y
    );
    this.memberCount = members.length;
    assignRingOrder(members, x, y, startAngle);

    return new Promise((resolve) => {
      this.ringCacheAngle = NaN;
      this.ringCacheRadius = NaN;
      this.ringRun = {
        x,
        y,
        angle: startAngle,
        stage: "gather",
        stageElapsed: 0,
        gatherElapsed: 0,
        spinRatio: 0,
        implodeProgress: 0,
        onBurst: onBurst ?? null,
        done: resolve,
      };
      this.setPhase("ring");
    });
  }

  playCross(onBurst?: () => void): Promise<void> {
    this.cancelRuns();
    this.screenFlash = 0;
    this.pulseWave = 0;

    const cx = this.w * 0.5;
    const cy = this.h * 0.5 + this.focusShift;
    this.memberCount = selectNearestMembers(
      this.particles,
      this.quality.members,
      cx,
      cy
    ).length;
    if (this.particles.length) {
      this.relayoutCross(true);
    }

    return new Promise((resolve) => {
      this.crossRun = {
        stage: "gather",
        stageElapsed: 0,
        gatherElapsed: 0,
        implodeProgress: 0,
        onBurst: onBurst ?? null,
        done: resolve,
      };
      this.setPhase("cross");
    });
  }

  burstCross(onBurst?: () => void): void {
    const run = this.crossRun;
    if (run && run.stage !== "tail") {
      run.stage = "tail";
      run.stageElapsed = 0;
      const cb = onBurst ?? run.onBurst;
      run.onBurst = null;
      this.formStrength = 0;
      this.triggerBurst(this.layout.center, 0, 0);
      cb?.();
      return;
    }
    this.formStrength = 0;
    this.triggerBurst(this.layout.center, 0, 0);
    this.setPhase("idle");
    onBurst?.();
  }

  release(): void {
    this.screenFlash = 0;
    this.cancelRuns();
    this.formStrength = 0;
    if (this.phaseName !== "idle") this.setPhase("idle");
  }

  focus(ratio: number): void {
    const targetShift = this.h * ratio;
    const dy = targetShift - this.focusShift;
    if (Math.abs(dy) < 0.5) return;
    this.focusShift = targetShift;
    shiftLayoutY(this.layout, dy);
    for (const p of this.particles) {
      if (p.isMember) p.targetY += dy;
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.spawn();
    this.setPhase("idle");
    this.lastTs = 0;
    this.raf = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.formStrength = 0;
    this.cancelRuns();
  }

  pause(): void {
    if (!this.running) return;
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  resume(): void {
    if (this.running || !this.particles.length) return;
    this.running = true;
    const now = performance.now();
    this.lastTs = now;
    this.phaseStart = now - this.elapsed;
    this.raf = requestAnimationFrame(this.loop);
  }

  private setPhase(phase: PhaseName): void {
    this.phaseName = phase;
    this.phaseStart = performance.now();
    this.elapsed = 0;
  }

  private triggerBurst(
    origin: { x: number; y: number },
    angleOffset: number,
    swirlCarry: number
  ): void {
    this.unboundedFrames = UNBOUNDED_FRAMES;
    this.screenFlash = BURST_FLASH_PEAK;
    detonateParticles(
      this.particles,
      origin,
      this.w,
      this.h,
      this.memberCount,
      angleOffset,
      swirlCarry
    );
  }

  private ringRadius(): number {
    return Math.max(30, Math.min(this.w, this.h) * 0.072);
  }

  private ringSlots(
    cx: number,
    cy: number,
    radius: number,
    angle: number
  ): number[] {
    if (
      this.ringCache.length === this.memberCount * 2 &&
      this.ringCacheAngle === angle &&
      this.ringCacheRadius === radius
    ) {
      return this.ringCache;
    }
    this.ringCacheAngle = angle;
    this.ringCacheRadius = radius;
    this.ringCache = fillRingSlots(
      this.ringCache,
      this.memberCount,
      cx,
      cy,
      radius,
      angle
    );
    return this.ringCache;
  }

  private ringSettledRatio(run: RingRun): number {
    const ring = this.ringSlots(run.x, run.y, this.ringRadius(), run.angle);
    const tolSq = Math.max(22, this.ringRadius() * 0.38) ** 2;
    let total = 0;
    let settled = 0;
    for (const p of this.particles) {
      if (!p.isMember) continue;
      total++;
      const dx = p.x - ring[p.ring * 2];
      const dy = p.y - ring[p.ring * 2 + 1];
      if (dx * dx + dy * dy <= tolSq) settled++;
    }
    return total > 0 ? settled / total : 1;
  }

  private crossSettledRatio(): number {
    const tolSq = Math.max(18, this.layout.height * 0.11) ** 2;
    let total = 0;
    let settled = 0;
    for (const p of this.particles) {
      if (!p.isMember) continue;
      total++;
      const dx = p.x - p.targetX;
      const dy = p.y - p.targetY;
      if (dx * dx + dy * dy <= tolSq) settled++;
    }
    return total > 0 ? settled / total : 1;
  }

  private tickPhase(): void {
    if (this.phaseName === "idle") {
      this.formStrength = Math.max(0, this.formStrength - 0.03 * this.step);
      this.globalOpacity += clamp(
        IDLE_OPACITY - this.globalOpacity,
        -0.015 * this.step,
        0.015 * this.step
      );
      this.screenFlash = Math.max(0, this.screenFlash - 0.014 * this.step);
      return;
    }
    if (this.phaseName === "cross") this.tickCross();
    else this.tickRing();
  }

  private tickCross(): void {
    const run = this.crossRun;
    if (!run) {
      this.setPhase("idle");
      return;
    }
    run.stageElapsed += this.dtMs;
    this.globalOpacity = Math.min(
      PROCESSING_OPACITY,
      this.globalOpacity + 0.035 * this.step
    );

    if (run.stage === "gather") {
      run.gatherElapsed += this.dtMs;
      run.implodeProgress = 0;
      this.formStrength = smoothstep(0, 1, Math.min(1, run.gatherElapsed / 320));
      if (
        (run.gatherElapsed >= CROSS_GATHER_MIN_MS &&
          this.crossSettledRatio() >= CONVERGENCE_THRESHOLD) ||
        run.gatherElapsed >= CROSS_GATHER_MAX_MS
      ) {
        run.stage = "show";
        run.stageElapsed = 0;
        this.pulseWave = 0;
      }
    } else if (run.stage === "show") {
      run.implodeProgress = 0;
      this.formStrength = 0.94 + Math.sin(this.time * 1.6) * 0.06;
      this.pulseWave =
        (this.pulseWave + 0.16 * this.step) % Math.max(1, this.memberCount);
      if (run.stageElapsed >= CROSS_SHOW_MS) {
        run.stage = "implode";
        run.stageElapsed = 0;
      }
    } else if (run.stage === "implode") {
      run.implodeProgress = clamp(run.stageElapsed / IMPLODE_MS, 0, 1);
      this.formStrength = 1;
      if (run.stageElapsed >= IMPLODE_MS) {
        run.stage = "tail";
        run.stageElapsed = 0;
        run.implodeProgress = 0;
        this.formStrength = 0;
        this.triggerBurst(this.layout.center, 0, 0);
        run.onBurst?.();
        run.onBurst = null;
      }
    } else {
      this.formStrength = 0;
      this.screenFlash = Math.max(0, this.screenFlash - 0.014 * this.step);
      if (run.stageElapsed >= CROSS_TAIL_MS) {
        run.done();
        this.crossRun = null;
        this.setPhase("idle");
      }
    }
  }

  private tickRing(): void {
    const run = this.ringRun;
    if (!run) {
      this.setPhase("idle");
      return;
    }
    run.stageElapsed += this.dtMs;
    this.globalOpacity = Math.min(
      PROCESSING_OPACITY,
      this.globalOpacity + 0.035 * this.step
    );

    if (run.stage === "gather") {
      run.gatherElapsed += this.dtMs;
      run.implodeProgress = 0;
      this.formStrength = smoothstep(0, 1, Math.min(1, run.gatherElapsed / 260));
      run.angle += 0.08 * this.step;
      run.spinRatio = 0;
      if (
        (run.gatherElapsed >= RING_GATHER_MIN_MS &&
          this.ringSettledRatio(run) >= CONVERGENCE_THRESHOLD) ||
        run.gatherElapsed >= RING_GATHER_MAX_MS
      ) {
        run.stage = "spin";
        run.stageElapsed = 0;
      }
    } else if (run.stage === "spin") {
      const spinRatio = clamp(run.stageElapsed / RING_SPIN_MS, 0, 1);
      run.spinRatio = spinRatio;
      run.implodeProgress = 0;
      this.formStrength = 1;
      run.angle += (0.12 + spinRatio * 0.16) * this.step;
      if (run.stageElapsed >= RING_SPIN_MS) {
        run.stage = "implode";
        run.stageElapsed = 0;
      }
    } else if (run.stage === "implode") {
      const p = clamp(run.stageElapsed / IMPLODE_MS, 0, 1);
      run.implodeProgress = p;
      run.spinRatio = 1;
      this.formStrength = 1;
      run.angle += (0.28 + p * 0.14) * this.step;
      if (run.stageElapsed >= IMPLODE_MS) {
        run.stage = "tail";
        run.stageElapsed = 0;
        run.spinRatio = 0;
        run.implodeProgress = 0;
        this.formStrength = 0;
        this.triggerBurst({ x: run.x, y: run.y }, run.angle, 0.22);
        run.onBurst?.();
        run.onBurst = null;
      }
    } else {
      this.formStrength = 0;
      this.screenFlash = Math.max(0, this.screenFlash - 0.014 * this.step);
      if (run.stageElapsed >= RING_TAIL_MS) {
        run.done();
        this.ringRun = null;
        this.setPhase("idle");
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    const isPreBurstRing =
      this.phaseName === "ring" &&
      this.ringRun !== null &&
      this.ringRun.stage !== "tail";
    const isPreBurstCross =
      this.phaseName === "cross" &&
      this.crossRun !== null &&
      this.crossRun.stage !== "tail";
    const isImploding =
      (this.phaseName === "ring" && this.ringRun?.stage === "implode") ||
      (this.phaseName === "cross" && this.crossRun?.stage === "implode");
    const isForming = isPreBurstRing || isPreBurstCross || this.formStrength > 0.2;
    const wave =
      this.phaseName === "cross" &&
      this.crossRun?.stage === "show" &&
      this.formStrength > 0.5
        ? this.pulseWave
        : -1;

    applyCruise(
      this.particles,
      this.vanish,
      this.w,
      this.h,
      this.step,
      isForming
    );

    if (this.formStrength > 0.01) {
      const run = isPreBurstRing ? this.ringRun : null;
      const isRingImplode = run?.stage === "implode";
      const isCrossImplode =
        this.phaseName === "cross" && this.crossRun?.stage === "implode";
      const isCrossGather =
        this.phaseName === "cross" && this.crossRun?.stage === "gather";
      const springK =
        (isRingImplode
          ? 0.44
          : run
            ? 0.3
            : isCrossImplode
              ? 0.4
              : isCrossGather
                ? 0.21
                : 0.14) * this.formStrength;
      const activeRingRadius = run
        ? isRingImplode
          ? this.ringRadius() * Math.pow(1 - run.implodeProgress, 1.8)
          : this.ringRadius()
        : 0;
      const ringSlots = run
        ? this.ringSlots(run.x, run.y, activeRingRadius, run.angle)
        : null;

      applyFormationForces({
        particles: this.particles,
        layout: this.layout,
        ringSlots,
        springK,
        isCrossShow:
          this.phaseName === "cross" && this.crossRun?.stage === "show",
        isCrossImplode,
        crossImplodeProgress: this.crossRun?.implodeProgress ?? 0,
        time: this.time,
        wave,
        memberCount: this.memberCount,
      });
    }

    const now = performance.now();
    applyRipples(this.particles, this.ripples, now);

    const wrap = this.unboundedFrames <= 0;
    if (this.unboundedFrames > 0) this.unboundedFrames -= this.step;

    const diag = Math.hypot(this.w, this.h);
    const gatherMaxSpeed = clamp(diag / 52, 16, 38);
    const burstMaxSpeed = clamp(diag * 0.022, 24, 46);
    const dampBound = (isImploding ? 0.74 : 0.8) ** this.step;
    const dampBurst = 0.946 ** this.step;
    const dampFree = 0.972 ** this.step;

    for (const p of this.particles) {
      const bound = isForming && p.isMember;
      const damping = bound
        ? dampBound
        : p.burstEnergy > 0.25
          ? dampBurst
          : dampFree;
      stepParticle(
        p,
        this.w,
        this.h,
        this.time,
        bound,
        wrap,
        isImploding ? Math.max(gatherMaxSpeed, 30) : gatherMaxSpeed,
        burstMaxSpeed,
        this.step,
        damping
      );
    }

    if (isPreBurstCross && this.formStrength > 0.05) {
      const linkFade =
        this.crossRun?.stage === "implode"
          ? Math.max(0, 1 - this.crossRun.implodeProgress * 1.4)
          : 1;
      if (linkFade > 0.01) {
        drawFormationLinks(
          ctx,
          this.components,
          this.linkBins,
          this.layout,
          this.sprites.linkRgbStr,
          this.formStrength,
          wave,
          this.memberCount,
          linkFade
        );
      }
    }

    const ringSpinBoost =
      isPreBurstRing && this.ringRun ? this.ringRun.spinRatio * 0.26 : 0;
    const implodeBoost =
      this.phaseName === "ring" && this.ringRun?.stage === "implode"
        ? this.ringRun.implodeProgress * 0.3
        : this.phaseName === "cross" && this.crossRun?.stage === "implode"
          ? this.crossRun.implodeProgress * 0.45
          : 0;

    renderParticles({
      ctx,
      particles: this.particles,
      sprites: this.sprites,
      ripples: this.ripples,
      now,
      w: this.w,
      h: this.h,
      vanish: this.vanish,
      step: this.step,
      globalOpacity: this.globalOpacity,
      formStrength: this.formStrength,
      wideHalo: this.quality.wideHalo,
      isPreBurstRing,
      ringGlowScale: RING_GLOW_SCALE,
      ringSpinBoost,
      implodeBoost,
      wave,
      memberCount: this.memberCount,
    });

    if (this.formStrength > 0.18) {
      if (isPreBurstRing && this.ringRun) {
        const shrink =
          this.ringRun.stage === "implode"
            ? Math.max(0.28, 1 - this.ringRun.implodeProgress * 0.72)
            : 1;
        drawFormationGlow(
          ctx,
          this.sprites.glowSprite,
          this.formStrength,
          this.ringRun.x,
          this.ringRun.y,
          this.ringRadius() * (2.15 + ringSpinBoost * 0.9) * shrink,
          RING_GLOW_SCALE
        );
      } else if (isPreBurstCross && this.crossRun) {
        const shrink =
          this.crossRun.stage === "implode"
            ? Math.max(0.25, 1 - this.crossRun.implodeProgress * 0.75)
            : 1;
        drawFormationGlow(
          ctx,
          this.sprites.glowSprite,
          this.formStrength,
          this.layout.center.x,
          this.layout.center.y,
          this.layout.height * 0.9 * shrink,
          1
        );
      }
    }

    this.syncFlash();
  }

  private syncFlash(): void {
    if (!this.flashEl && !this.onFlash) return;
    const nextFlash = this.screenFlash > 0.003 ? this.screenFlash : 0;
    if (nextFlash === this.flashShown) return;
    if (this.flashEl) {
      this.flashEl.style.opacity = nextFlash === 0 ? "0" : String(nextFlash);
    } else {
      this.onFlash?.(nextFlash);
    }
    this.flashShown = nextFlash;
  }

  getAPI(): ParticleAPI {
    return {
      ripple: (x, y, strength = 1) => {
        if (this.ripples.length >= RIPPLE_MAX_COUNT) return;
        this.ripples.push({ x, y, strength, ts: performance.now() });
      },
      playRing: (x, y, onBurst) => this.playRing(x, y, onBurst),
      playCross: (onBurst) => this.playCross(onBurst),
      burstCross: (onBurst) => this.burstCross(onBurst),
      release: () => this.release(),
      focus: (ratio) => this.focus(ratio),
      refreshAccent: () => this.refreshAccent(),
    };
  }
}
