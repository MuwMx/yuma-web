/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

export type Tier = "low" | "medium" | "high";
export type PhaseName = "idle" | "cross" | "ring";
export type CanvasLike = HTMLCanvasElement | OffscreenCanvas;
export type CanvasContext2D =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

export interface QualityPreset {
  tier: Tier;
  density: number;
  members: number;
  floaters: number;
  wideHalo: boolean;
}

export interface ParticleAPI {
  ripple: (x: number, y: number, strength?: number) => void;
  playRing: (x: number, y: number, onBurst?: () => void) => Promise<void>;
  playCross: (onBurst?: () => void) => Promise<void>;
  burstCross: (onBurst?: () => void) => void;
  release: () => void;
  focus: (ratio: number) => void;
  refreshAccent: () => void;
}

export interface Viewport {
  w: number;
  h: number;
  dpr: number;
}

export interface ParticleEngineOptions {
  flash?: HTMLElement | null;
  quality?: QualityPreset;
  saveTier?: (tier: Tier, ceiling?: Tier) => void;
  viewport?: () => Viewport;
  onResize?: (pw: number, ph: number, dpr: number) => void;
  onFlash?: (alpha: number) => void;
}

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  depth: number;
  seed: number;
  radius: number;
  baseRadius: number;
  phase: number;
  pulse: number;
  breath: number;
  lum: number;
  isMember: boolean;
  ring: number;
  targetX: number;
  targetY: number;
  zoom: number;
  z: number;
  burstEnergy: number;
}

export interface Slot {
  x: number;
  y: number;
  comp: number;
  order: number;
}

export interface ShapeLayout {
  slots: Slot[];
  center: { x: number; y: number };
  height: number;
}

export interface Ripple {
  x: number;
  y: number;
  strength: number;
  ts: number;
}

export interface RingRun {
  x: number;
  y: number;
  angle: number;
  stage: "gather" | "spin" | "implode" | "tail";
  stageElapsed: number;
  gatherElapsed: number;
  spinRatio: number;
  implodeProgress: number;
  onBurst: (() => void) | null;
  done: () => void;
}

export interface CrossRun {
  stage: "gather" | "show" | "implode" | "tail";
  stageElapsed: number;
  gatherElapsed: number;
  implodeProgress: number;
  onBurst: (() => void) | null;
  done: () => void;
}

export const TWO_PI = Math.PI * 2;

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function flowNoise(x: number, y: number, seed: number): number {
  const p = seed * TWO_PI;
  return (
    Math.sin(x * 1.37 + y * 0.71 + p) * 0.5 +
    Math.sin(x * 2.13 - y * 1.17 + p * 1.83) * 0.3 +
    Math.sin(x * 0.61 + y * 1.93 + p * 0.47) * 0.2
  );
}
