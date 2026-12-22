/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import type { CanvasContext2D, CanvasLike, Rgb } from "./particleTypes";

const HALO_ACCENT_MIX = 0.44;
const LINK_ACCENT_MIX = 0.36;
const GLOW_ACCENT_MIX = 0.58;

export interface ParticleSpriteSet {
  linkRgbStr: string;
  particleSprite: CanvasLike;
  glowSprite: CanvasLike;
}

function createBuffer(w: number, h: number): CanvasLike {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function readAccentRgb(): Rgb {
  const fallback: Rgb = { r: 225, g: 29, b: 56 };
  if (typeof document === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue("--accent")
    .trim();
  if (!raw) return fallback;

  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const ctx = probe.getContext("2d");
  if (!ctx) return fallback;
  ctx.fillStyle = raw;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return { r, g, b };
}

function mixWithWhite(rgb: Rgb, amount: number): string {
  const r = Math.round(255 + (rgb.r - 255) * amount);
  const g = Math.round(255 + (rgb.g - 255) * amount);
  const b = Math.round(255 + (rgb.b - 255) * amount);
  return `${r},${g},${b}`;
}

function buildParticleSprite(rgb: string): CanvasLike {
  const c = createBuffer(96, 96);
  const ctx = c.getContext("2d") as CanvasContext2D;
  const grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.12, `rgba(${rgb},0.78)`);
  grad.addColorStop(0.28, `rgba(${rgb},0.36)`);
  grad.addColorStop(0.55, `rgba(${rgb},0.12)`);
  grad.addColorStop(0.82, `rgba(${rgb},0.03)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);
  return c;
}

function buildGlowSprite(rgb: string): CanvasLike {
  const c = createBuffer(128, 128);
  const ctx = c.getContext("2d") as CanvasContext2D;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb},0.2)`);
  grad.addColorStop(0.38, `rgba(${rgb},0.08)`);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

export function buildPaletteSprites(): ParticleSpriteSet {
  const accent = readAccentRgb();
  const haloRgbStr = mixWithWhite(accent, HALO_ACCENT_MIX);
  const linkRgbStr = mixWithWhite(accent, LINK_ACCENT_MIX);
  const glowRgbStr = mixWithWhite(accent, GLOW_ACCENT_MIX);
  return {
    linkRgbStr,
    particleSprite: buildParticleSprite(haloRgbStr),
    glowSprite: buildGlowSprite(glowRgbStr),
  };
}
