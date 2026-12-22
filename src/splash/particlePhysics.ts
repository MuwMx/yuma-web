/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import {
  clamp,
  flowNoise,
  smoothstep,
  TWO_PI,
  type Particle,
  type Ripple,
  type ShapeLayout,
} from "./particleTypes";

const NOISE_TIME_SCALE = 0.05;
const NOISE_SPACE_SCALE = 0.0022;
const DRIFT_FORCE = 0.019;
const IDLE_SPEED_BASE = 0.7;
const IDLE_SPEED_DEPTH = 0.55;
const RARE_CHANCE = 0.055;
const CRUISE_STRENGTH = 0.0016;

const RIPPLE_SPEED = 250;
const RIPPLE_DECAY = 0.62;
const RIPPLE_RADIUS = 72;
const RIPPLE_MAX_AGE_MS = 1700;

export function createParticle(
  x: number,
  y: number,
  vx: number,
  vy: number,
  depth: number,
  seed: number
): Particle {
  const c = Math.abs((Math.sin(seed * 127.1) * 43758.5453) % 1);
  const f = Math.abs((Math.sin(seed * 311.7 + 74.7) * 43758.5453) % 1);
  const rare = c < RARE_CHANCE;
  const radius = (1.1 + depth * 3.4 + f * 1.5) * (rare ? 1.48 : 1);

  return {
    x,
    y,
    vx,
    vy,
    ax: 0,
    ay: 0,
    depth,
    seed,
    radius,
    baseRadius: radius,
    phase: seed * TWO_PI,
    pulse: 0.35 + f * 0.9,
    breath: 0.06 + c * 0.22,
    lum: (0.55 + f * 0.55) * (rare ? 1.5 : 1),
    isMember: false,
    ring: 0,
    targetX: 0,
    targetY: 0,
    zoom: 1,
    z: 1 / (0.3 + depth),
    burstEnergy: 0,
  };
}

export function wavePulse(
  idx: number,
  wave: number,
  memberCount: number
): number {
  let d = Math.abs(idx - wave);
  const half = memberCount / 2;
  if (d > half) d = memberCount - d;
  return d < 2 ? smoothstep(0, 1, 1 - d / 2) : 0;
}

export function stepParticle(
  p: Particle,
  w: number,
  h: number,
  time: number,
  bound: boolean,
  wrap: boolean,
  boundMaxSpeed: number,
  burstMaxSpeed: number,
  step: number,
  damping: number
): void {
  if (!bound) {
    const angle =
      flowNoise(
        (p.x + p.y * 0.7) * NOISE_SPACE_SCALE,
        time * NOISE_TIME_SCALE,
        p.seed
      ) * Math.PI;
    const force = DRIFT_FORCE * (0.4 + p.depth * 0.6);
    p.ax += Math.cos(angle) * force;
    p.ay += Math.sin(angle) * force;
  }

  p.vx = (p.vx + p.ax * step) * damping;
  p.vy = (p.vy + p.ay * step) * damping;
  p.ax = 0;
  p.ay = 0;

  const idleMax = IDLE_SPEED_BASE + p.depth * IDLE_SPEED_DEPTH;
  const maxSpeed = bound
    ? boundMaxSpeed
    : p.burstEnergy > 0.02
      ? Math.max(idleMax, burstMaxSpeed * (0.35 + p.burstEnergy * 0.65))
      : wrap
        ? idleMax
        : Math.max(12, burstMaxSpeed * 0.55);

  const speedSq = p.vx * p.vx + p.vy * p.vy;
  if (speedSq > maxSpeed * maxSpeed) {
    const scale = maxSpeed / Math.sqrt(speedSq);
    p.vx *= scale;
    p.vy *= scale;
  }

  p.x += p.vx * step;
  p.y += p.vy * step;
  p.radius = p.baseRadius * (1 + Math.sin(time * p.pulse + p.phase) * p.breath);

  if (p.burstEnergy > 0) {
    p.burstEnergy = Math.max(0, p.burstEnergy - 0.028 * step);
    if (p.burstEnergy <= 0.01) p.burstEnergy = 0;
  }

  if (!wrap) return;
  const pad = 48;
  if (p.x < -pad) p.x = w + pad;
  else if (p.x > w + pad) p.x = -pad;
  if (p.y < -pad) p.y = h + pad;
  else if (p.y > h + pad) p.y = -pad;
}

export function applyCruise(
  particles: Particle[],
  vanish: { x: number; y: number },
  w: number,
  h: number,
  step: number,
  forming: boolean
): void {
  const rate = CRUISE_STRENGTH * step;
  const pad = 30;

  for (const p of particles) {
    if (p.isMember && forming) continue;
    if (p.burstEnergy > 0.05) continue;
    const scale = 1 + rate / p.z;
    p.x = vanish.x + (p.x - vanish.x) * scale;
    p.y = vanish.y + (p.y - vanish.y) * scale;
    if (p.x < -pad || p.x > w + pad || p.y < -pad || p.y > h + pad) {
      p.x = Math.random() * w;
      p.y = Math.random() * h;
      p.z = 1 / (0.3 + p.depth);
      p.vx *= 0.2;
      p.vy *= 0.2;
      p.zoom = 0.05;
    }
  }
}

export interface FormationForceParams {
  particles: Particle[];
  layout: ShapeLayout;
  ringSlots: number[] | null;
  springK: number;
  isCrossShow: boolean;
  isCrossImplode: boolean;
  crossImplodeProgress: number;
  time: number;
  wave: number;
  memberCount: number;
}

export function applyFormationForces(params: FormationForceParams): void {
  const {
    particles,
    layout,
    ringSlots,
    springK,
    isCrossShow,
    isCrossImplode,
    crossImplodeProgress,
    time,
    wave,
    memberCount,
  } = params;

  const swayY = isCrossShow ? Math.sin(time * 0.55) * 5 : 0;
  const rot = isCrossShow ? Math.sin(time * 0.42) * 0.042 : 0;
  const breath = isCrossShow ? 1 + Math.sin(time * 0.72) * 0.045 : 1;
  const crossScale = isCrossImplode
    ? Math.pow(1 - crossImplodeProgress, 1.8)
    : breath;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  for (const p of particles) {
    if (!p.isMember) continue;
    if (ringSlots) {
      p.ax += (ringSlots[p.ring * 2] - p.x) * springK;
      p.ay += (ringSlots[p.ring * 2 + 1] - p.y) * springK;
      continue;
    }

    let tx = p.targetX;
    let ty = p.targetY;
    if (isCrossShow || isCrossImplode) {
      const cx = layout.center.x;
      const cy = layout.center.y;
      const rx = (tx - cx) * crossScale;
      const ry = (ty - cy) * crossScale;
      tx = cx + rx * cosR - ry * sinR;
      ty = cy + rx * sinR + ry * cosR + swayY;

      if (isCrossShow && wave >= 0) {
        const wv = wavePulse(p.ring, wave, memberCount);
        if (wv > 0) {
          const dx = p.x - cx;
          const dy = p.y - cy;
          const dist = Math.hypot(dx, dy) + 0.1;
          const push = wv * 0.3;
          p.ax += (dx / dist) * push;
          p.ay += (dy / dist) * push;
        }
      }
    }

    p.ax += (tx - p.x) * springK;
    p.ay += (ty - p.y) * springK;
  }
}

export function detonateParticles(
  particles: Particle[],
  origin: { x: number; y: number },
  w: number,
  h: number,
  memberCount: number,
  angleOffset: number,
  swirlCarry: number
): void {
  const diag = Math.hypot(w, h);
  const basePower = clamp(diag * 0.0155, 16, 30);
  const totalMembers = Math.max(1, memberCount);

  for (const p of particles) {
    const dx = p.x - origin.x;
    const dy = p.y - origin.y;
    const dist = Math.hypot(dx, dy);

    if (p.isMember) {
      // After inward implosion members sit near origin, so fall back to balanced polar angles to prevent clumping.
      let nx: number;
      let ny: number;
      if (dist > 14) {
        nx = dx / dist;
        ny = dy / dist;
      } else {
        const a =
          (p.ring / totalMembers) * TWO_PI +
          angleOffset +
          (Math.random() - 0.5) * 0.24;
        nx = Math.cos(a);
        ny = Math.sin(a);
      }

      const speed = basePower * (0.72 + Math.random() * 0.62);
      const carryX = swirlCarry > 0 ? p.vx * swirlCarry : 0;
      const carryY = swirlCarry > 0 ? p.vy * swirlCarry : 0;
      p.vx = nx * speed + carryX + (Math.random() - 0.5) * 1.8;
      p.vy = ny * speed + carryY + (Math.random() - 0.5) * 1.8;
      p.burstEnergy = 1;
    } else {
      const safeDist = dist + 0.1;
      const falloff = clamp(1 - dist / (diag * 0.65), 0.25, 1);
      const speed = basePower * (0.24 + Math.random() * 0.2) * falloff;
      p.vx += (dx / safeDist) * speed;
      p.vy += (dy / safeDist) * speed;
      p.burstEnergy = Math.max(p.burstEnergy, 0.3 * falloff);
    }
  }
}

export function applyRipples(
  particles: Particle[],
  ripples: Ripple[],
  now: number
): void {
  if (!ripples.length) return;
  while (ripples.length && now - ripples[0].ts >= RIPPLE_MAX_AGE_MS) {
    ripples.shift();
  }
  for (const r of ripples) {
    const age = (now - r.ts) / 1000;
    const front = age * RIPPLE_SPEED;
    for (const p of particles) {
      const dist = Math.hypot(p.x - r.x, p.y - r.y);
      const diff = Math.abs(dist - front);
      if (diff >= RIPPLE_RADIUS || dist <= 1) continue;
      const push =
        (1 - diff / RIPPLE_RADIUS) *
        r.strength *
        Math.max(0, 1 - age * RIPPLE_DECAY) *
        0.38;
      p.ax += ((p.x - r.x) / dist) * push;
      p.ay += ((p.y - r.y) / dist) * push;
    }
  }
}

export function computeRipplePop(
  p: Particle,
  ripples: Ripple[],
  now: number
): number {
  let best = 0;
  for (const r of ripples) {
    const age = (now - r.ts) / 1000;
    const front = age * RIPPLE_SPEED;
    const dist = Math.hypot(p.x - r.x, p.y - r.y);
    const diff = Math.abs(dist - front);
    if (diff >= RIPPLE_RADIUS) continue;
    const s =
      (1 - diff / RIPPLE_RADIUS) *
      r.strength *
      Math.max(0, 1 - age * RIPPLE_DECAY);
    if (s > best) best = s;
  }
  return 1 + best * 1.1;
}
