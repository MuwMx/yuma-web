/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import type { QualityPreset, Tier } from "./particleTypes";

const TIER_PRESETS: Record<Tier, Omit<QualityPreset, "tier">> = {
  high: { density: 3, members: 24, floaters: 30, wideHalo: true },
  medium: { density: 2, members: 24, floaters: 20, wideHalo: true },
  low: { density: 1, members: 24, floaters: 12, wideHalo: false },
};

const TIER_KEY = "field_tier_2";
const TIER_MAX_KEY = "field_tier_max_2";
const TIER_ORDER: Tier[] = ["low", "medium", "high"];

function parseTier(v: string | null): Tier | null {
  return v === "high" || v === "medium" || v === "low" ? v : null;
}

function loadSavedTier(): Tier | null {
  try {
    return parseTier(localStorage.getItem(TIER_KEY));
  } catch {
    return null;
  }
}

function loadTierCeiling(): Tier {
  try {
    return parseTier(localStorage.getItem(TIER_MAX_KEY)) ?? "high";
  } catch {
    return "high";
  }
}

function saveTierDefault(tier: Tier, ceiling?: Tier): void {
  try {
    localStorage.setItem(TIER_KEY, tier);
    if (ceiling) localStorage.setItem(TIER_MAX_KEY, ceiling);
  } catch {
    // Storage may be unavailable in restricted iframe contexts.
  }
}

function detectDefaultTier(): Tier {
  if (typeof window === "undefined") return "high";
  if (window.matchMedia("(pointer: coarse)").matches) {
    const hasOffscreen =
      typeof OffscreenCanvas !== "undefined" &&
      typeof HTMLCanvasElement.prototype.transferControlToOffscreen ===
        "function";
    return hasOffscreen ? "medium" : "low";
  }
  return "high";
}

export function getPreset(tier: Tier): QualityPreset {
  return { tier, ...TIER_PRESETS[tier] };
}

export function detectQuality(): QualityPreset {
  return getPreset(loadSavedTier() ?? detectDefaultTier());
}

export class TierWatcher {
  private frames: number[] = [];
  private skip = 30;
  private settled = false;

  constructor(
    private current: Tier,
    private save: (tier: Tier, ceiling?: Tier) => void = saveTierDefault
  ) {}

  add(frameMs: number): Tier | null {
    if (this.settled) return null;
    if (this.skip > 0) {
      this.skip--;
      return null;
    }
    this.frames.push(frameMs);
    if (this.frames.length < 90) return null;

    this.settled = true;
    const sorted = [...this.frames].sort((a, b) => a - b);
    const p50 = sorted[sorted.length >> 1];
    const p90 =
      sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))];

    let next = this.current;
    let ceiling: Tier | undefined;

    if (p50 > 33) next = "low";
    else if (p50 > 22) next = this.current === "high" ? "medium" : "low";
    else if (p50 < 18 && p90 < 26 && this.current !== "high") {
      next = this.current === "low" ? "medium" : "high";
    }

    if (TIER_ORDER.indexOf(next) < TIER_ORDER.indexOf(this.current)) {
      ceiling = this.current === "high" ? "medium" : "low";
    } else {
      const savedCeiling = loadTierCeiling();
      if (TIER_ORDER.indexOf(next) > TIER_ORDER.indexOf(savedCeiling)) {
        next = savedCeiling;
      }
    }

    this.save(next, ceiling);
    if (next === this.current) return null;
    return next === "low" || (next === "medium" && this.current === "high")
      ? next
      : null;
  }
}
