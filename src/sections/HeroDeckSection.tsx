/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import {
  Check,
  ChevronDown,
  Download,
  Github,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  AMBIENT_PRESETS,
  type AmbientPreset,
} from "../components/AmbientBackdrop";
import { DotButton } from "../components/ui/DotButton";
import { MagneticButton } from "../components/ui/MagneticButton";
import { t, type LocaleKey } from "../locales/i18n";
import type { SplashShape } from "../splash/splashConfig";
import { RELEASES_URL, REPO_URL } from "./TopBar";

const YUMA_PORTRAIT_SRC = "assets/mascot/hero-portrait.png";

export type ReplayIntroShape = SplashShape;

const REPLAY_SHAPES: readonly ReplayIntroShape[] = ["ring", "cross"];

type OpenMobileMenu = "canvas" | "replay" | null;

interface HeroDeckSectionProps {
  replayShape: ReplayIntroShape;
  ambientPreset: AmbientPreset;
  isPlaying: boolean;
  onSelectAmbientPreset: (preset: AmbientPreset) => void;
  onSelectReplayShape: (shape: ReplayIntroShape) => void;
  onReplayIntro: (shape: ReplayIntroShape) => void;
  onOpenMobilePlayer: () => void;
  onActionClick: (pitch?: number) => void;
}

const SHAPE_LABELS: Record<ReplayIntroShape, LocaleKey> = {
  ring: "intro_shape_ring",
  cross: "intro_shape_cross",
};

const PRESET_LABELS: Record<AmbientPreset, LocaleKey> = {
  particles: "canvas_preset_particles",
  "aurora-snow": "canvas_preset_aurora_snow",
  "pixel-snow": "canvas_preset_pixel_snow",
  "aurora-field": "canvas_preset_aurora_field",
  "dot-grid": "canvas_preset_dot_grid",
  off: "canvas_preset_off",
};

function getMorphPillClass(selected: boolean): string {
  return selected
    ? "rounded-[var(--radius-morph-active)] border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--text-on-accent)] shadow-[0_6px_18px_-6px_var(--accent-glow)]"
    : "rounded-[var(--radius-full)] border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]";
}

export function HeroDeckSection({
  replayShape,
  ambientPreset,
  isPlaying,
  onSelectAmbientPreset,
  onSelectReplayShape,
  onReplayIntro,
  onOpenMobilePlayer,
  onActionClick,
}: HeroDeckSectionProps) {
  const [openMenu, setOpenMenu] = useState<OpenMobileMenu>(null);
  const mobileMenusRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (
        mobileMenusRef.current &&
        !mobileMenusRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  return (
    <section className="relative z-10">
      <div className="mx-auto max-w-7xl px-5 pt-10 pb-14 sm:px-8 lg:pt-14 lg:pb-18">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col gap-6 lg:col-span-7">
            <div className="space-y-4">
              <p className="accent-transition font-mono text-xs font-medium tracking-[0.2em] text-[var(--accent)] uppercase">
                {t("hero_meta_line")}
              </p>

              <h1
                className="font-display text-[clamp(2.35rem,4.4vw,4rem)] leading-[1.03] font-bold tracking-tight text-[var(--text-primary)]"
                style={{ textWrap: "balance" }}
              >
                {t("hero_headline")}
              </h1>

              <p className="max-w-2xl font-sans text-base leading-relaxed text-[var(--text-secondary)]">
                {t("hero_subheadline")}
              </p>
            </div>

            {/* Mobile pyramid: compact centered primary CTA above symmetric 2-button base; desktop stays single-row */}
            <div className="flex flex-col items-center gap-3 lg:flex-row lg:flex-wrap lg:items-center">
              <MagneticButton
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onActionClick(1.12)}
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("cta_download_apk")}</span>
              </MagneticButton>

              <div className="flex flex-wrap items-center justify-center gap-2.5 lg:contents">
                <DotButton
                  variant="ghost"
                  size="lg"
                  onClick={() => {
                    onActionClick(1.1);
                    onOpenMobilePlayer();
                  }}
                  className="border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 whitespace-nowrap text-[var(--text-primary)] sm:px-5 lg:hidden"
                >
                  {isPlaying ? (
                    <Pause
                      className="h-4 w-4 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Play
                      className="h-4 w-4 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                  )}
                  <span>{t("hero_open_player")}</span>
                </DotButton>

                <DotButton
                  variant="secondary"
                  size="lg"
                  href={REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onActionClick(0.95)}
                  className="px-3.5 whitespace-nowrap sm:px-5"
                >
                  <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("cta_source_code")}</span>
                </DotButton>
              </div>
            </div>

            <div className="border-t border-[var(--border-hairline)] pt-4 md:pt-5">
              {/* Mobile compact 1-row dropdowns so controls do not push the portrait below the fold */}
              <div
                ref={mobileMenusRef}
                className="relative grid grid-cols-2 gap-2.5 md:hidden"
              >
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={openMenu === "canvas"}
                    onClick={() => {
                      onActionClick(1.04);
                      setOpenMenu((prev) =>
                        prev === "canvas" ? null : "canvas"
                      );
                    }}
                    className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-md)] border px-3.5 py-2 font-mono text-[11px] tracking-wide transition-colors duration-200 ${
                      openMenu === "canvas"
                        ? "border-[var(--accent-border)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <span className="truncate">
                      {t(PRESET_LABELS[ambientPreset])}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${
                        openMenu === "canvas" ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {openMenu === "canvas" && (
                    <div
                      role="listbox"
                      aria-label={t("canvas_preset_label")}
                      className="absolute top-[calc(100%+6px)] left-0 z-30 w-full min-w-[176px] rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-1.5 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.65)]"
                    >
                      {AMBIENT_PRESETS.map((preset) => {
                        const selected = preset === ambientPreset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              onActionClick(1.06);
                              onSelectAmbientPreset(preset);
                              setOpenMenu(null);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left font-mono text-[11px] tracking-wide transition-colors ${
                              selected
                                ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                                : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            <span className="truncate">
                              {t(PRESET_LABELS[preset])}
                            </span>
                            {selected && (
                              <Check
                                className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={openMenu === "replay"}
                    onClick={() => {
                      onActionClick(1.04);
                      setOpenMenu((prev) =>
                        prev === "replay" ? null : "replay"
                      );
                    }}
                    className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-md)] border px-3.5 py-2 font-mono text-[11px] tracking-wide transition-colors duration-200 ${
                      openMenu === "replay"
                        ? "border-[var(--accent-border)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5 truncate">
                      <Sparkles
                        className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {t("cta_replay_intro")} · {t(SHAPE_LABELS[replayShape])}
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${
                        openMenu === "replay" ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {openMenu === "replay" && (
                    <div
                      role="menu"
                      aria-label={t("cta_replay_intro")}
                      className="absolute top-[calc(100%+6px)] right-0 z-30 w-full min-w-[160px] rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-1.5 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.65)]"
                    >
                      {REPLAY_SHAPES.map((shape) => {
                        const selected = shape === replayShape;
                        return (
                          <button
                            key={shape}
                            type="button"
                            role="menuitemradio"
                            aria-checked={selected}
                            onClick={() => {
                              onActionClick(1.12);
                              onSelectReplayShape(shape);
                              onReplayIntro(shape);
                              setOpenMenu(null);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left font-mono text-[11px] tracking-wider uppercase transition-colors ${
                              selected
                                ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                                : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            <span>{t(SHAPE_LABELS[shape])}</span>
                            {selected && (
                              <Check
                                className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="hidden flex-col gap-3.5 md:flex">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] tracking-wider text-[var(--text-muted)] uppercase">
                    {t("canvas_preset_label")}
                  </span>
                  <div
                    role="radiogroup"
                    aria-label={t("canvas_preset_label")}
                    className="flex flex-wrap gap-1.5"
                  >
                    {AMBIENT_PRESETS.map((preset) => {
                      const selected = preset === ambientPreset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => {
                            onActionClick(1.06);
                            onSelectAmbientPreset(preset);
                          }}
                          className={`active:translate-y-[1px] active:brightness-95 cursor-pointer border px-3.5 py-1.5 font-mono text-[11px] tracking-wide whitespace-nowrap transition-[border-radius,background-color,color,border-color,box-shadow,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${getMorphPillClass(
                            selected
                          )}`}
                        >
                          {t(PRESET_LABELS[preset])}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <DotButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      onActionClick(1.2);
                      onReplayIntro(replayShape);
                    }}
                  >
                    <Sparkles
                      className="h-3.5 w-3.5 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>{t("cta_replay_intro")}</span>
                  </DotButton>

                  <div
                    role="radiogroup"
                    aria-label={t("cta_replay_intro")}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {REPLAY_SHAPES.map((shape) => {
                      const selected = shape === replayShape;
                      return (
                        <button
                          key={shape}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => {
                            onActionClick(1.05);
                            onSelectReplayShape(shape);
                            onReplayIntro(shape);
                          }}
                          className={`active:translate-y-[1px] active:brightness-95 cursor-pointer border px-3.5 py-1 font-mono text-[11px] tracking-wider uppercase transition-[border-radius,background-color,color,border-color,box-shadow,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${getMorphPillClass(
                            selected
                          )}`}
                        >
                          {t(SHAPE_LABELS[shape])}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="relative mx-auto flex w-full max-w-[300px] items-end justify-center sm:max-w-[340px] lg:col-span-5 lg:max-w-[400px]">
            <div
              aria-hidden="true"
              className="accent-transition pointer-events-none absolute inset-0 rounded-[var(--radius-full)] opacity-45"
              style={{
                background:
                  "radial-gradient(circle at 50% 44%, var(--accent-glow) 0%, transparent 68%)",
              }}
            />
            <div className="yds-portrait-fade relative z-10 aspect-[10/9] w-full overflow-hidden">
              <img
                src={YUMA_PORTRAIT_SRC}
                alt={t("yuma_portrait_alt")}
                className="block h-full w-full select-none object-cover object-top"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
