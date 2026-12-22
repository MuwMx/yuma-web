/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import { computeRipplePop, wavePulse } from "./particlePhysics";
import type { ParticleSpriteSet } from "./particleSprites";
import {
  TWO_PI,
  type CanvasContext2D,
  type CanvasLike,
  type Particle,
  type Ripple,
  type ShapeLayout,
} from "./particleTypes";

const LINK_BINS = 16;

function drawParticle(
  ctx: CanvasContext2D,
  p: Particle,
  sprite: CanvasLike,
  globalOpacity: number,
  glow: number,
  pop: number,
  wideHalo: boolean,
  haloScale: number
): void {
  const alpha =
    globalOpacity * (0.46 + p.depth * 0.62) * p.lum * (1 + glow * 0.65);
  if (alpha <= 0.004) return;

  const r = p.radius * pop * (1 + glow * 0.35);
  if (wideHalo) {
    const wide = r * (5.0 + p.depth * 2.5) * (1 + glow * 0.85);
    ctx.globalAlpha = Math.min(1, alpha * 0.44 * haloScale);
    ctx.drawImage(sprite, p.x - wide / 2, p.y - wide / 2, wide, wide);
  }

  const mid = r * 2.6 * (1 + glow * 0.52);
  ctx.globalAlpha = Math.min(1, alpha * 0.88 * haloScale);
  ctx.drawImage(sprite, p.x - mid / 2, p.y - mid / 2, mid, mid);

  ctx.globalAlpha = Math.min(1, alpha * 1.15);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.56, 0, TWO_PI);
  ctx.fill();
}

export function drawFormationLinks(
  ctx: CanvasContext2D,
  components: Particle[][],
  linkBins: number[][],
  layout: ShapeLayout,
  linkRgbStr: string,
  formStrength: number,
  wave: number,
  memberCount: number,
  fadeMultiplier: number
): void {
  ctx.save();
  ctx.lineWidth = 1.5;

  for (const bin of linkBins) bin.length = 0;
  const maxDist = layout.height * 0.5;

  for (const comp of components) {
    if (comp.length < 2) continue;
    for (let i = 0; i < comp.length; i++) {
      const a = comp[i];
      const b = comp[(i + 1) % comp.length];
      const boost =
        wave >= 0
          ? 1 +
            Math.max(
              wavePulse(a.ring, wave, memberCount),
              wavePulse(b.ring, wave, memberCount)
            ) *
              1.4
          : 1;
      const convA = Math.max(
        0,
        1 - Math.hypot(a.x - a.targetX, a.y - a.targetY) / maxDist
      );
      const convB = Math.max(
        0,
        1 - Math.hypot(b.x - b.targetX, b.y - b.targetY) / maxDist
      );
      const alpha =
        Math.min(1, formStrength * Math.min(convA, convB) * 0.74 * boost) *
        fadeMultiplier;
      if (alpha < 0.007) continue;
      const bin = Math.min(LINK_BINS - 1, (alpha * LINK_BINS) | 0);
      linkBins[bin].push(a.x, a.y, b.x, b.y);
    }
  }

  for (let i = 0; i < linkBins.length; i++) {
    const segs = linkBins[i];
    if (!segs.length) continue;
    ctx.strokeStyle = `rgba(${linkRgbStr},${(i + 0.5) / LINK_BINS})`;
    ctx.beginPath();
    for (let j = 0; j < segs.length; j += 4) {
      ctx.moveTo(segs[j], segs[j + 1]);
      ctx.lineTo(segs[j + 2], segs[j + 3]);
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function drawFormationGlow(
  ctx: CanvasContext2D,
  glowSprite: CanvasLike,
  formStrength: number,
  cx: number,
  cy: number,
  radius: number,
  alphaScale: number
): void {
  const alpha = (Math.round(formStrength * 20) / 20) * alphaScale;
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(glowSprite, cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

export interface RenderParticlesParams {
  ctx: CanvasContext2D;
  particles: Particle[];
  sprites: ParticleSpriteSet;
  ripples: Ripple[];
  now: number;
  w: number;
  h: number;
  vanish: { x: number; y: number };
  step: number;
  globalOpacity: number;
  formStrength: number;
  wideHalo: boolean;
  isPreBurstRing: boolean;
  ringGlowScale: number;
  ringSpinBoost: number;
  implodeBoost: number;
  wave: number;
  memberCount: number;
}

export function renderParticles(params: RenderParticlesParams): void {
  const {
    ctx,
    particles,
    sprites,
    ripples,
    now,
    w,
    h,
    vanish,
    step,
    globalOpacity,
    formStrength,
    wideHalo,
    isPreBurstRing,
    ringGlowScale,
    ringSpinBoost,
    implodeBoost,
    wave,
    memberCount,
  } = params;

  ctx.fillStyle = "#ffffff";
  const hasRipples = ripples.length > 0;
  const zoomEase = 1 - 0.95 ** step;
  const halfDiag = Math.hypot(w, h) * 0.5;
  const formed = formStrength > 0.2;

  for (const p of particles) {
    if (p.zoom !== 1) {
      p.zoom =
        Math.abs(1 - p.zoom) < 0.01 ? 1 : p.zoom + (1 - p.zoom) * zoomEase;
    }
    let pop = (hasRipples ? computeRipplePop(p, ripples, now) : 1) * p.zoom;
    if (!(p.isMember && formed)) {
      pop *=
        0.72 +
        0.56 * Math.min(1, Math.hypot(p.x - vanish.x, p.y - vanish.y) / halfDiag);
    }
    if (p.burstEnergy > 0.05) {
      pop *= 1 + p.burstEnergy * 0.35;
    }

    const isRingMember = isPreBurstRing && p.isMember;
    const memberGlow = isRingMember
      ? formStrength * ringGlowScale
      : formStrength;
    let glow = p.isMember
      ? memberGlow + ringSpinBoost + implodeBoost + p.burstEnergy * 0.75
      : p.burstEnergy * 0.45;

    if (wave >= 0 && p.isMember) {
      const wv = wavePulse(p.ring, wave, memberCount);
      pop *= 1 + wv * 1.1;
      glow += wv * 0.8;
    }

    drawParticle(
      ctx,
      p,
      sprites.particleSprite,
      globalOpacity,
      glow,
      pop,
      wideHalo,
      isRingMember ? ringGlowScale : 1
    );
  }
  ctx.globalAlpha = 1;
}

export function createLinkBins(): number[][] {
  return Array.from({ length: LINK_BINS }, () => []);
}
