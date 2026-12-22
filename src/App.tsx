/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioDeck } from "./audio/useAudioDeck";
import {
  AmbientBackdrop,
  type AmbientPreset,
} from "./components/AmbientBackdrop";
import { FloatingMiniPlayer } from "./components/FloatingMiniPlayer";
import { MobilePlayerSheet } from "./components/MobilePlayerSheet";
import {
  DEFAULT_PLAYER_CUSTOMIZATION,
  type PlayerCustomizationState,
} from "./components/ui/PlayerCustomizationTypes";
import { AppShowcaseSection } from "./sections/AppShowcaseSection";
import { DesktopPlayerSection } from "./sections/DesktopPlayerSection";
import { FaqSection } from "./sections/FaqSection";
import {
  HeroDeckSection,
  type ReplayIntroShape,
} from "./sections/HeroDeckSection";
import { ReleaseFooterSection } from "./sections/ReleaseFooterSection";
import { TopBar } from "./sections/TopBar";
import { ConstellationIntro } from "./splash/ConstellationIntro";
import type { SplashShape } from "./splash/splashConfig";
import {
  DEFAULT_AMBIENT_TONES,
  loadAmbientTones,
  type AmbientToneSet,
} from "./utils/extractAmbientTones";
import { applyDynamicAccent } from "./utils/extractDominantColor";

export default function App() {
  const deck = useAudioDeck();
  const desktopPlayerRef = useRef<HTMLElement | null>(null);
  const prevTrackIndexRef = useRef<number>(deck.activeIndex);

  const [introActive, setIntroActive] = useState(true);
  const [revealSettled, setRevealSettled] = useState(false);
  const [introShape, setIntroShape] = useState<SplashShape>("ring");
  const [replayShape, setReplayShape] = useState<ReplayIntroShape>("ring");
  const [replayToken, setReplayToken] = useState(0);
  const [ambientPreset, setAmbientPreset] =
    useState<AmbientPreset>("particles");
  const [customization, setCustomization] = useState<PlayerCustomizationState>(
    DEFAULT_PLAYER_CUSTOMIZATION
  );
  const [ambientTones, setAmbientTones] = useState<AmbientToneSet>(
    DEFAULT_AMBIENT_TONES
  );
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [accentRevision, setAccentRevision] = useState("default");
  const [showDesktopMiniPlayer, setShowDesktopMiniPlayer] = useState(false);
  const [mobileScrolled, setMobileScrolled] = useState(false);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);

  // Enforce strict start at the very top of Hero on initial page load (never jump to #demo)
  useEffect(() => {
    let userInteractedScroll = false;
    const markUserScrolled = () => {
      userInteractedScroll = true;
    };

    const snapTop = () => {
      if (userInteractedScroll) return;
      if (window.location.hash) {
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search
        );
      }
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      document.documentElement.scrollTop = 0;
    };

    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    snapTop();
    const rafId = window.requestAnimationFrame(snapTop);

    window.addEventListener("wheel", markUserScrolled, { passive: true, once: true });
    window.addEventListener("touchmove", markUserScrolled, { passive: true, once: true });
    window.addEventListener("load", snapTop, { once: true });
    window.addEventListener("pageshow", snapTop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("wheel", markUserScrolled);
      window.removeEventListener("touchmove", markUserScrolled);
      window.removeEventListener("load", snapTop);
      window.removeEventListener("pageshow", snapTop);
    };
  }, []);

  // Track horizontal artwork slide direction whenever active track index changes
  useEffect(() => {
    const prev = prevTrackIndexRef.current;
    const next = deck.activeIndex;
    if (prev !== next) {
      const len = deck.tracks.length;
      const wrappedForward = prev === len - 1 && next === 0;
      const wrappedBackward = prev === 0 && next === len - 1;
      const dir: 1 | -1 = wrappedForward
        ? 1
        : wrappedBackward
          ? -1
          : next > prev
            ? 1
            : -1;
      setSlideDirection(dir);
      prevTrackIndexRef.current = next;
    }
  }, [deck.activeIndex, deck.tracks.length]);

  const handleIntroComplete = useCallback(() => {
    setIntroActive(false);
  }, []);

  // Remove transform after the whole-tree upward glide settles so sticky TopBar stays native
  useEffect(() => {
    if (introActive) {
      setRevealSettled(false);
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setRevealSettled(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setRevealSettled(true);
    }, 860);
    return () => window.clearTimeout(timer);
  }, [introActive]);

  const handleReplayIntro = useCallback((shape: ReplayIntroShape) => {
    setReplayShape(shape);
    setIntroShape(shape);
    setAmbientPreset("particles");
    setReplayToken((prev) => prev + 1);
    setRevealSettled(false);
    setIntroActive(true);
  }, []);

  const handleCoverColorExtracted = useCallback((color: string | null) => {
    applyDynamicAccent(color);
    setAccentRevision(color ?? "default");
  }, []);

  const handleToggleCustomization = useCallback(
    (key: keyof PlayerCustomizationState) => {
      setCustomization((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    []
  );

  const handleOpenMobilePlayerFromHero = useCallback(() => {
    setMobileSheetOpen(true);
    if (!deck.isPlaying) {
      deck.togglePlay();
    }
  }, [deck]);

  // Extract 4-tone ambient palette whenever active track cover changes
  useEffect(() => {
    let cancelled = false;
    void loadAmbientTones(deck.activeTrack.coverUrl).then((tones) => {
      if (!cancelled) {
        setAmbientTones(tones);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [deck.activeTrack.coverUrl]);

  // Reveal FloatingMiniPlayer smoothly on desktop (lg+) once scrolled past DesktopPlayerSection
  useEffect(() => {
    const playerEl = desktopPlayerRef.current;
    if (!playerEl || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setShowDesktopMiniPlayer(
          !entry.isIntersecting && entry.boundingClientRect.top < 0
        );
      },
      { threshold: 0.08 }
    );

    observer.observe(playerEl);
    return () => observer.disconnect();
  }, []);

  // Reveal FloatingMiniPlayer smoothly on mobile (< lg) after a light scroll down (> 80px)
  useEffect(() => {
    const updateScroll = () => {
      setMobileScrolled(window.scrollY > 80);
    };
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateScroll);
  }, []);

  const showMobileMiniPlayer = mobileScrolled || deck.isPlaying;

  return (
    <div
      id="top"
      className="relative min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      <AmbientBackdrop
        preset={ambientPreset}
        accentRevision={accentRevision}
      />

      <ConstellationIntro
        introActive={introActive}
        visible={ambientPreset === "particles"}
        shape={introShape}
        replayToken={replayToken}
        accentRevision={accentRevision}
        onReveal={handleIntroComplete}
      />

      <div
        className={
          introActive
            ? "pointer-events-none relative z-10 translate-y-[90px] opacity-0 transition-opacity duration-200 will-change-[translate,opacity]"
            : revealSettled
              ? "relative z-10 opacity-100"
              : "relative z-10 translate-y-0 opacity-100 transition-[translate,opacity] duration-[800ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[translate,opacity]"
        }
      >
        <TopBar onNavClick={() => deck.triggerClick(1)} />

        <main className="relative z-10">
          <HeroDeckSection
            replayShape={replayShape}
            ambientPreset={ambientPreset}
            isPlaying={deck.isPlaying}
            onSelectAmbientPreset={setAmbientPreset}
            onSelectReplayShape={setReplayShape}
            onReplayIntro={handleReplayIntro}
            onOpenMobilePlayer={handleOpenMobilePlayerFromHero}
            onActionClick={deck.triggerClick}
          />

          <DesktopPlayerSection
            sectionRef={desktopPlayerRef}
            deck={deck}
            slideDirection={slideDirection}
            customization={customization}
            tones={ambientTones}
            introActive={introActive}
            onToggleCustomization={handleToggleCustomization}
            onCoverColorExtracted={handleCoverColorExtracted}
          />

          <AppShowcaseSection onInteract={deck.triggerClick} />

          <FaqSection onToggleItem={() => deck.triggerClick(1.04)} />

          <ReleaseFooterSection onActionClick={() => deck.triggerClick(1.1)} />
        </main>
      </div>

      <div
        className={`relative z-40 transition-opacity duration-500 ease-out ${
          introActive ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <FloatingMiniPlayer
          visibleMobile={showMobileMiniPlayer}
          visibleDesktop={showDesktopMiniPlayer}
          mobileSheetOpen={mobileSheetOpen}
          deck={deck}
          onOpenMobileSheet={() => setMobileSheetOpen(true)}
          onCoverColorExtracted={handleCoverColorExtracted}
        />

        <MobilePlayerSheet
          open={mobileSheetOpen}
          deck={deck}
          slideDirection={slideDirection}
          customization={customization}
          tones={ambientTones}
          onToggleCustomization={handleToggleCustomization}
          onClose={() => setMobileSheetOpen(false)}
        />
      </div>
    </div>
  );
}
