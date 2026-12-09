/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import { Disc3 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { extractDominantColor } from "../../utils/extractDominantColor";
import { TrackCanvasVideo } from "./TrackCanvasVideo";

interface TrackArtworkProps {
  coverUrl?: string;
  canvasVideoUrl?: string;
  canvasEnabled?: boolean;
  isPlaying?: boolean;
  running?: boolean;
  alt: string;
  size?: "sm" | "lg" | "mobile-lg" | "xl";
  glowEnabled?: boolean;
  trackKey?: string;
  slideDirection?: 1 | -1;
  onColorExtracted?: (color: string | null) => void;
}

/**
 * Renders real track artwork if available and extracts its dominant color via
 * hidden <canvas> sampling; optionally renders a tight PlayerCoverGlow halo
 * behind the cover, horizontal slide + crossfade animation on track switch,
 * and an independent looping Track Canvas video when active.
 */
export function TrackArtwork({
  coverUrl,
  canvasVideoUrl,
  canvasEnabled = false,
  isPlaying = false,
  running = true,
  alt,
  size = "lg",
  glowEnabled = false,
  trackKey,
  slideDirection = 1,
  onColorExtracted,
}: TrackArtworkProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initialKeyRef = useRef(trackKey);
  const [animateSlide, setAnimateSlide] = useState(false);

  const hasCover = Boolean(coverUrl) && failedUrl !== coverUrl;
  const showCanvasVideo =
    size !== "sm" && canvasEnabled && Boolean(canvasVideoUrl);

  useEffect(() => {
    if (trackKey !== undefined && trackKey !== initialKeyRef.current) {
      setAnimateSlide(true);
    }
  }, [trackKey]);

  const runExtraction = useCallback(() => {
    if (!onColorExtracted) return;
    if (!hasCover) {
      onColorExtracted(null);
      return;
    }
    const img = imgRef.current;
    if (!img || !img.complete || img.naturalWidth === 0) return;
    const extracted = extractDominantColor(img);
    onColorExtracted(extracted);
  }, [hasCover, onColorExtracted]);

  useEffect(() => {
    if (!hasCover) {
      onColorExtracted?.(null);
      return;
    }
    runExtraction();
  }, [hasCover, onColorExtracted, runExtraction, coverUrl]);

  const wrapperSizeClass =
    size === "sm"
      ? "h-11 w-11"
      : size === "mobile-lg"
        ? "w-[82vw] max-w-[320px]"
        : size === "xl"
          ? "w-full max-w-[300px]"
          : "w-full max-w-[260px]";

  const frameSizeClass =
    size === "sm"
      ? "h-11 w-11 rounded-[var(--radius-sm)]"
      : size === "mobile-lg"
        ? "aspect-square w-full rounded-[var(--radius-artwork)]"
        : size === "xl"
          ? "aspect-square w-full rounded-[var(--radius-artwork)]"
          : "aspect-square w-full rounded-[var(--radius-artwork)]";

  const showGlow =
    glowEnabled && size !== "sm" && hasCover && Boolean(coverUrl);

  const slideAnimClass =
    animateSlide && size !== "sm"
      ? slideDirection >= 0
        ? "yds-cover-enter-next"
        : "yds-cover-enter-prev"
      : "";

  return (
    <div className={`relative shrink-0 ${wrapperSizeClass}`}>
      {/* Tighter PlayerCoverGlow layer hugging the artwork edges cleanly */}
      {size !== "sm" && hasCover && coverUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 z-0 transition-opacity duration-500"
          style={{ opacity: showGlow ? 0.78 : 0 }}
        >
          <img
            src={coverUrl}
            alt=""
            className="h-full w-full scale-[1.01] rounded-[var(--radius-artwork)] object-cover select-none"
            style={{
              filter:
                "blur(var(--player-glow-blur)) brightness(1.18) saturate(1.2)",
            }}
          />
        </div>
      )}

      <div
        className={`accent-transition relative z-10 overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)] ${frameSizeClass}`}
      >
        <div
          key={trackKey ?? coverUrl ?? "fallback"}
          className={`relative h-full w-full ${slideAnimClass}`}
        >
          {hasCover && coverUrl ? (
            <img
              ref={imgRef}
              src={coverUrl}
              alt={alt}
              onLoad={runExtraction}
              onError={() => {
                setFailedUrl(coverUrl);
                onColorExtracted?.(null);
              }}
              className="block h-full w-full object-cover select-none"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]">
              <Disc3
                className={size === "sm" ? "h-5 w-5" : "h-12 w-12 opacity-65"}
                aria-hidden="true"
              />
            </div>
          )}

          {showCanvasVideo && canvasVideoUrl && (
            <div className="pointer-events-none absolute inset-0">
              <TrackCanvasVideo
                src={canvasVideoUrl}
                posterUrl={coverUrl}
                playing={isPlaying}
                running={running}
                className="h-full w-full object-cover object-center"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
