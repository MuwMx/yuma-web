/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import { useEffect, useRef } from "react";
import { t } from "../locales/i18n";
import { ParticleEngine, type ParticleAPI } from "./ParticleEngine";
import type { SplashShape } from "./splashConfig";

interface ConstellationIntroProps {
  introActive: boolean;
  visible: boolean;
  shape: SplashShape;
  replayToken: number;
  accentRevision: string;
  onReveal: () => void;
}

const REVEAL_AFTER_BURST_MS = 150;

export function ConstellationIntro({
  introActive,
  visible,
  shape,
  replayToken,
  accentRevision,
  onReveal,
}: ConstellationIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ParticleEngine | null>(null);
  const apiRef = useRef<ParticleAPI | null>(null);
  const onRevealRef = useRef(onReveal);
  const hiddenRef = useRef(false);

  onRevealRef.current = onReveal;

  const shouldRenderParticles = visible || introActive;

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      onRevealRef.current();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new ParticleEngine(canvas, {
      flash: flashRef.current,
    });
    const api = engine.getAPI();
    engineRef.current = engine;
    apiRef.current = api;
    engine.start();

    const handleResize = () => engine.resize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(document.documentElement);

    const handleVisibility = () => {
      hiddenRef.current = document.hidden;
      if (document.hidden) engine.pause();
      else engine.resume();
    };

    const handlePointerDown = (e: PointerEvent) => {
      api.ripple(e.clientX, e.clientY, 0.6);
    };

    let lastTouchTs = 0;
    const handleTouchMove = (e: TouchEvent) => {
      const now = performance.now();
      if (now - lastTouchTs < 140) return;
      const touch = e.touches[0];
      if (!touch) return;
      lastTouchTs = now;
      api.ripple(touch.clientX, touch.clientY, 0.25);
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("visibilitychange", handleVisibility);
      engine.stop();
      engineRef.current = null;
      apiRef.current = null;
    };
  }, []);

  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    api.refreshAccent();
    // Re-read after CSS accent transition settles so sprites match the final computed token.
    const timer = window.setTimeout(() => {
      apiRef.current?.refreshAccent();
    }, 65);
    return () => window.clearTimeout(timer);
  }, [accentRevision]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!shouldRenderParticles || hiddenRef.current) engine.pause();
    else engine.resume();
  }, [shouldRenderParticles]);

  useEffect(() => {
    if (!introActive) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      onRevealRef.current();
      return;
    }

    const engine = engineRef.current;
    const api = apiRef.current;
    if (!engine || !api) return;

    if (!hiddenRef.current) engine.resume();

    let cancelled = false;
    let revealed = false;
    const timers: number[] = [];

    const reveal = () => {
      if (cancelled || revealed) return;
      revealed = true;
      onRevealRef.current();
    };

    const scheduleRevealAfterBurst = () => {
      if (cancelled || revealed) return;
      timers.push(window.setTimeout(reveal, REVEAL_AFTER_BURST_MS));
    };

    if (shape === "ring") {
      void api.playRing(
        window.innerWidth * 0.5,
        window.innerHeight * 0.5,
        scheduleRevealAfterBurst
      );
    } else {
      void api.playCross(scheduleRevealAfterBurst);
    }

    const handleSkip = () => {
      if (cancelled) return;
      for (const id of timers) window.clearTimeout(id);
      timers.length = 0;
      api.release();
      reveal();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleSkip();
    };

    // Delay pointer skip arming so the click that triggered Replay Intro does not skip it immediately.
    const skipArmTimer = window.setTimeout(() => {
      if (!cancelled) {
        window.addEventListener("pointerdown", handleSkip, { once: true });
      }
    }, 120);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      cancelled = true;
      window.clearTimeout(skipArmTimer);
      for (const id of timers) window.clearTimeout(id);
      window.removeEventListener("pointerdown", handleSkip);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [introActive, shape, replayToken]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none fixed top-0 left-0 z-0 block transition-opacity duration-500 ease-out ${
          shouldRenderParticles ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        ref={flashRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 bg-white opacity-0 will-change-[opacity]"
      />
      {introActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed bottom-8 left-1/2 z-50 -translate-x-1/2 font-mono text-xs tracking-widest whitespace-nowrap text-[var(--text-muted)] uppercase"
        >
          {t("intro_skip_hint")}
        </div>
      )}
    </>
  );
}
