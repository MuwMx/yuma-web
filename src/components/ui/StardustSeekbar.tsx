/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { t } from "../../locales/i18n";

type RGB = [number, number, number];

interface StardustParticle {
  normX: number;
  normY: number;
  vx: number;
  vy: number;
  radiusScale: number;
  depth: number;
  alpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
}

interface StardustSeekbarProps {
  currentTimeSec: number;
  durationSec: number;
  isPlaying: boolean;
  crossfadeEnabled?: boolean;
  onSeek: (timeSec: number) => void;
  onScrubClick?: (pitch?: number) => void;
}

const PARTICLE_COUNT = 48;
const TRACK_HEIGHT = 10;
const ACTIVE_TRACK_HEIGHT = 15;
const TRACK_HITBOX_HEIGHT = 36;
const BLACK_RGB: RGB = [0, 0, 0];
const WHITE_RGB: RGB = [255, 255, 255];
const FALLBACK_ACCENT_RGB: RGB = [225, 29, 72];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerpRgb(a: RGB, b: RGB, factor: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * factor),
    Math.round(a[1] + (b[1] - a[1]) * factor),
    Math.round(a[2] + (b[2] - a[2]) * factor),
  ];
}

function rgbCss(rgb: RGB, alpha = 1): string {
  return alpha >= 1
    ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`
    : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function createParticles(count: number, trail: boolean): StardustParticle[] {
  const rng = mulberry32(42);
  const dir = trail ? -1 : 1;
  const list: StardustParticle[] = [];

  for (let i = 0; i < count; i++) {
    const radiusScale = 0.55 + rng() * 0.85;
    const depth = 0.5 + radiusScale * 0.45;
    list.push({
      normX: rng(),
      normY: rng(),
      vx: dir * (0.035 + rng() * 0.055) * depth,
      vy: (rng() - 0.5) * 0.55,
      radiusScale,
      depth,
      alpha: 0.3 + rng() * 0.65,
      twinklePhase: rng() * Math.PI * 2,
      twinkleSpeed: 1.8 + rng() * 2.8,
    });
  }
  return list;
}

function parseCssColorToRgb(raw: string): RGB {
  const value = raw.trim();
  if (!value) return FALLBACK_ACCENT_RGB;

  const rgbMatch = value.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbMatch) {
    return [
      clamp(Math.round(Number(rgbMatch[1])), 0, 255),
      clamp(Math.round(Number(rgbMatch[2])), 0, 255),
      clamp(Math.round(Number(rgbMatch[3])), 0, 255),
    ];
  }

  if (value.startsWith("#")) {
    const hex = value.slice(1);
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
      ];
    }
    if (hex.length >= 6) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
      ];
    }
  }

  return FALLBACK_ACCENT_RGB;
}

function readAccentRgb(): RGB {
  if (typeof window === "undefined") return FALLBACK_ACCENT_RGB;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(
    "--accent"
  );
  return parseCssColorToRgb(raw);
}

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  if (radius <= 0 || w <= 0 || h <= 0) return;
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

/**
 * Unified Canvas 2D Stardust Progress Seekbar:
 * - Luminance-adaptive 3-stop gradient derived live from dynamic --accent cover token
 * - 48 deterministic twinkling stardust particles with trailing drift
 * - Smooth height expansion (10px -> 15px) on scrub with luminous white head dot
 * - ResizeObserver, DPR scaling, visibilitychange pause, and prefers-reduced-motion support
 */
export function StardustSeekbar({
  currentTimeSec,
  durationSec,
  isPlaying,
  crossfadeEnabled = true,
  onSeek,
  onScrubClick,
}: StardustSeekbarProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragSec, setDragSec] = useState<number | null>(null);

  const safeDuration = Math.max(1, durationSec);
  const effectiveSec = dragSec !== null ? dragSec : currentTimeSec;
  const ratio = clamp(effectiveSec / safeDuration, 0, 1);

  const ratioRef = useRef(ratio);
  ratioRef.current = ratio;

  const draggingRef = useRef(isDragging);
  draggingRef.current = isDragging;

  const playingRef = useRef(isPlaying);
  playingRef.current = isPlaying;

  const crossfadeWidthRef = useRef(0);
  crossfadeWidthRef.current = crossfadeEnabled
    ? clamp(2.2 / safeDuration, 0.06, 0.13)
    : 0;

  const particlesRef = useRef<StardustParticle[] | null>(null);
  if (!particlesRef.current) {
    particlesRef.current = createParticles(PARTICLE_COUNT, true);
  }

  const renderStaticRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const cvs = canvasRef.current;
    const container = trackRef.current;
    if (!cvs || !container) return;
    const ctx = cvs.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let cssW = 240;
    const cssH = TRACK_HITBOX_HEIGHT;
    let accentRgb = readAccentRgb();
    let currentHeight = TRACK_HEIGHT;
    let timeSec = 0;
    let lastTs = 0;
    let rafId = 0;
    let hidden = document.hidden;

    const syncCanvas = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = Math.max(80, rect.width);
      cvs.width = Math.round(cssW * dpr);
      cvs.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (dt: number) => {
      const val = ratioRef.current;
      const isGrab = draggingRef.current;
      const targetHeight = isGrab ? ACTIVE_TRACK_HEIGHT : TRACK_HEIGHT;

      if (reducedMotion || dt <= 0) {
        currentHeight = targetHeight;
      } else {
        const ease = 1 - Math.exp(-14 * dt);
        currentHeight += (targetHeight - currentHeight) * ease;
      }

      const th = currentHeight;
      const r = th * 0.5;
      const top = (cssH - th) * 0.5;
      const midY = cssH * 0.5;
      const fillW = Math.max(val > 0 ? th : 0, val * cssW);

      ctx.clearRect(0, 0, cssW, cssH);

      // Base translucent track pill
      drawRoundedPill(ctx, 0, top, cssW, th, r);
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fill();

      // Optional Dual-Deck crossfade tail zone clipped to track pill
      const cfFrac = crossfadeWidthRef.current;
      if (cfFrac > 0) {
        const cfW = cssW * cfFrac;
        ctx.save();
        drawRoundedPill(ctx, 0, top, cssW, th, r);
        ctx.clip();
        ctx.fillStyle = rgbCss(lerpRgb(accentRgb, WHITE_RGB, 0.2), 0.24);
        ctx.fillRect(cssW - cfW, top, cfW, th);
        ctx.restore();
      }

      if (fillW > 0.5) {
        // Luminance-adaptive 3-stop gradient
        const lum =
          (0.299 * accentRgb[0] +
            0.587 * accentRgb[1] +
            0.114 * accentRgb[2]) /
          255;
        const brightExcess = clamp((lum - 0.45) / 0.55, 0, 1);
        const startMul = 0.45 - brightExcess * 0.17;
        const midMul = 1 - brightExcess * 0.48;
        const endMul = 1 - brightExcess * 0.42;

        const startRgb = lerpRgb(BLACK_RGB, accentRgb, startMul);
        const midRgb = lerpRgb(BLACK_RGB, accentRgb, midMul);
        const endRgb = lerpRgb(
          lerpRgb(BLACK_RGB, accentRgb, endMul),
          WHITE_RGB,
          0.08 * (1 - brightExcess)
        );

        const grad = ctx.createLinearGradient(0, top, fillW, top);
        grad.addColorStop(0, rgbCss(startRgb));
        grad.addColorStop(0.55, rgbCss(midRgb));
        grad.addColorStop(1, rgbCss(endRgb));

        ctx.save();
        drawRoundedPill(ctx, 0, top, fillW, th, r);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.clip();

        // Clipped stardust particles with trailing flow
        const particleReveal = clamp((val - 0.04) / 0.25, 0, 1);
        const parts = particlesRef.current;
        if (parts && particleReveal > 0.005) {
          const speedMul = isGrab ? 1.4 : playingRef.current ? 1.0 : 0.45;
          const leftFadePx = th * 1.8;
          const rightFadePx = th * 0.6;
          const baseRadius = Math.max(0.85, th * 0.11);

          for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            if (!reducedMotion && dt > 0) {
              p.normX += p.vx * speedMul * dt;
              p.normY += p.vy * speedMul * dt;

              if (p.normX < 0) p.normX += 1;
              else if (p.normX > 1) p.normX -= 1;

              if (p.normY < 0.08) {
                p.normY = 0.08;
                p.vy = Math.abs(p.vy);
              } else if (p.normY > 0.92) {
                p.normY = 0.92;
                p.vy = -Math.abs(p.vy);
              }
            }

            const px = p.normX * fillW;
            const py = top + p.normY * th;

            const leftEdge = clamp(px / Math.max(1, leftFadePx), 0, 1);
            const rightEdge = clamp(
              (fillW - px) / Math.max(1, rightFadePx),
              0,
              1
            );
            const edgeFade = leftEdge * rightEdge;
            if (edgeFade <= 0.01) continue;

            const twinkle = reducedMotion
              ? 0.82
              : 0.48 + 0.52 * Math.sin(timeSec * p.twinkleSpeed + p.twinklePhase);
            const alpha = clamp(
              p.alpha * twinkle * edgeFade * particleReveal,
              0,
              1
            );
            if (alpha <= 0.01) continue;

            const pr = baseRadius * p.radiusScale;
            ctx.fillStyle = rgbCss(WHITE_RGB, alpha);
            ctx.beginPath();
            ctx.arc(px, py, pr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();

        // Luminous tip glow + crisp white head dot
        const tipX = clamp(fillW - r, r, cssW - r);
        const glowRadius = th * 0.65;
        const tipGlow = ctx.createRadialGradient(
          tipX,
          midY,
          0,
          tipX,
          midY,
          glowRadius
        );
        tipGlow.addColorStop(0, rgbCss(WHITE_RGB, isGrab ? 0.72 : 0.52));
        tipGlow.addColorStop(0.5, rgbCss(WHITE_RGB, isGrab ? 0.26 : 0.16));
        tipGlow.addColorStop(1, rgbCss(WHITE_RGB, 0));

        ctx.fillStyle = tipGlow;
        ctx.beginPath();
        ctx.arc(tipX, midY, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        const dotRadius = th * 0.32;
        ctx.fillStyle = rgbCss(WHITE_RGB, isGrab ? 1 : 0.94);
        ctx.beginPath();
        ctx.arc(tipX, midY, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = (ts: number) => {
      if (hidden || reducedMotion) return;
      const dt = lastTs > 0 ? clamp((ts - lastTs) / 1000, 0, 0.05) : 0.016;
      lastTs = ts;
      timeSec += dt;
      drawFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (reducedMotion) {
        drawFrame(0);
        return;
      }
      if (!rafId && !hidden) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    renderStaticRef.current = () => {
      accentRgb = readAccentRgb();
      if (reducedMotion || hidden) {
        drawFrame(0);
      }
    };

    syncCanvas();
    if (reducedMotion) {
      drawFrame(0);
    } else {
      startLoop();
    }

    const ro = new ResizeObserver(() => {
      syncCanvas();
      if (reducedMotion) drawFrame(0);
    });
    ro.observe(container);

    // Sync accent RGB immediately whenever applyDynamicAccent updates :root CSS variables
    const mo = new MutationObserver(() => {
      accentRgb = readAccentRgb();
      if (reducedMotion) drawFrame(0);
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style"],
    });

    const onVisibility = () => {
      hidden = document.hidden;
      if (hidden) {
        stopLoop();
      } else {
        accentRgb = readAccentRgb();
        startLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      renderStaticRef.current = null;
      stopLoop();
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Re-draw static reduced-motion frame when track time or drag state changes
  useEffect(() => {
    renderStaticRef.current?.();
  }, [ratio, isDragging, crossfadeEnabled]);

  const computeTimeFromClientX = useCallback(
    (clientX: number): number => {
      const el = trackRef.current;
      if (!el) return currentTimeSec;
      const rect = el.getBoundingClientRect();
      const nextRatio = clamp(
        (clientX - rect.left) / Math.max(1, rect.width),
        0,
        1
      );
      return nextRatio * safeDuration;
    },
    [currentTimeSec, safeDuration]
  );

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const nextSec = computeTimeFromClientX(e.clientX);
    ratioRef.current = clamp(nextSec / safeDuration, 0, 1);
    draggingRef.current = true;
    setIsDragging(true);
    setDragSec(nextSec);
    onScrubClick?.(1.15);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const nextSec = computeTimeFromClientX(e.clientX);
    ratioRef.current = clamp(nextSec / safeDuration, 0, 1);
    setDragSec(nextSec);
  };

  const finishScrub = (clientX: number) => {
    if (!draggingRef.current) return;
    const finalSec = computeTimeFromClientX(clientX);
    ratioRef.current = clamp(finalSec / safeDuration, 0, 1);
    draggingRef.current = false;
    setIsDragging(false);
    setDragSec(null);
    onSeek(finalSec);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      onSeek(Math.min(safeDuration, currentTimeSec + 5));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      onSeek(Math.max(0, currentTimeSec - 5));
    }
  };

  return (
    <div className="space-y-1.5 select-none">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={t("seekbar_aria_label")}
        aria-valuemin={0}
        aria-valuemax={Math.round(safeDuration)}
        aria-valuenow={Math.round(effectiveSec)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishScrub(e.clientX)}
        onPointerCancel={(e) => finishScrub(e.clientX)}
        onKeyDown={handleKeyDown}
        className="relative flex h-9 w-full cursor-pointer touch-none items-center rounded-[var(--radius-full)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none block h-9 w-full"
        />
      </div>

      {/* Tabular Timecodes */}
      <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
        <span
          className={
            isDragging
              ? "accent-transition font-semibold text-[var(--text-primary)]"
              : ""
          }
        >
          {formatTime(effectiveSec)}
        </span>
        <span>{formatTime(safeDuration)}</span>
      </div>
    </div>
  );
}
