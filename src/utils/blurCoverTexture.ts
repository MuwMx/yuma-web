/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

const BLUR_CANVAS_SIZE = 128;
const BOX_BLUR_RADIUS = 12;
const BOX_BLUR_PASSES = 3;
const MAX_BLUR_CACHE_ENTRIES = 12;

interface BlurCacheEntry {
  url: string;
  isObjectUrl: boolean;
}

const blurCache = new Map<string, BlurCacheEntry>();
const inFlightRequests = new Map<string, Promise<string | null>>();

function getCachedEntry(key: string): string | null {
  const entry = blurCache.get(key);
  if (!entry) return null;
  // Refresh LRU recency
  blurCache.delete(key);
  blurCache.set(key, entry);
  return entry.url;
}

function setCachedEntry(key: string, entry: BlurCacheEntry): void {
  const existing = blurCache.get(key);
  if (existing) {
    blurCache.delete(key);
    if (existing.isObjectUrl && existing.url !== entry.url) {
      URL.revokeObjectURL(existing.url);
    }
  } else if (blurCache.size >= MAX_BLUR_CACHE_ENTRIES) {
    const oldestKey = blurCache.keys().next().value;
    if (oldestKey !== undefined) {
      const evicted = blurCache.get(oldestKey);
      blurCache.delete(oldestKey);
      if (evicted?.isObjectUrl) {
        URL.revokeObjectURL(evicted.url);
      }
    }
  }
  blurCache.set(key, entry);
}

/**
 * 3-pass separable clamped box blur approximating a deep Gaussian backdrop blur.
 * Runs in < 1.5ms on a 128x128 offscreen canvas with identical visuals across
 * Android Chrome (3x DPR), iOS Safari, Desktop, and GitHub Pages without GPU filter drops.
 */
function boxBlurImageData(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
  passes: number
): void {
  const tmp = new Uint8ClampedArray(src.length);
  const windowSize = radius * 2 + 1;
  const invWindow = 1 / windowSize;

  for (let pass = 0; pass < passes; pass++) {
    // Horizontal pass: src -> tmp
    for (let y = 0; y < height; y++) {
      const rowOffset = y * width * 4;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;

      for (let i = -radius; i <= radius; i++) {
        const cx = i < 0 ? 0 : i >= width ? width - 1 : i;
        const idx = rowOffset + cx * 4;
        rSum += src[idx];
        gSum += src[idx + 1];
        bSum += src[idx + 2];
      }

      for (let x = 0; x < width; x++) {
        const outIdx = rowOffset + x * 4;
        tmp[outIdx] = Math.round(rSum * invWindow);
        tmp[outIdx + 1] = Math.round(gSum * invWindow);
        tmp[outIdx + 2] = Math.round(bSum * invWindow);
        tmp[outIdx + 3] = 255;

        const addX = x + radius + 1 < width ? x + radius + 1 : width - 1;
        const subX = x - radius > 0 ? x - radius : 0;
        const addIdx = rowOffset + addX * 4;
        const subIdx = rowOffset + subX * 4;

        rSum += src[addIdx] - src[subIdx];
        gSum += src[addIdx + 1] - src[subIdx + 1];
        bSum += src[addIdx + 2] - src[subIdx + 2];
      }
    }

    // Vertical pass: tmp -> src
    for (let x = 0; x < width; x++) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;

      for (let i = -radius; i <= radius; i++) {
        const cy = i < 0 ? 0 : i >= height ? height - 1 : i;
        const idx = (cy * width + x) * 4;
        rSum += tmp[idx];
        gSum += tmp[idx + 1];
        bSum += tmp[idx + 2];
      }

      for (let y = 0; y < height; y++) {
        const outIdx = (y * width + x) * 4;
        src[outIdx] = Math.round(rSum * invWindow);
        src[outIdx + 1] = Math.round(gSum * invWindow);
        src[outIdx + 2] = Math.round(bSum * invWindow);
        src[outIdx + 3] = 255;

        const addY = y + radius + 1 < height ? y + radius + 1 : height - 1;
        const subY = y - radius > 0 ? y - radius : 0;
        const addIdx = (addY * width + x) * 4;
        const subIdx = (subY * width + x) * 4;

        rSum += tmp[addIdx] - tmp[subIdx];
        gSum += tmp[addIdx + 1] - tmp[subIdx + 1];
        bSum += tmp[addIdx + 2] - tmp[subIdx + 2];
      }
    }
  }
}

function loadCoverImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    // Request CORS-clean pixels for remote/same-origin URLs; blob/data URLs are local
    if (!/^(data:|blob:)/i.test(url)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function exportCanvasTexture(
  canvas: HTMLCanvasElement
): Promise<BlurCacheEntry | null> {
  return new Promise((resolve) => {
    try {
      if (typeof canvas.toBlob === "function") {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve({
                url: URL.createObjectURL(blob),
                isObjectUrl: true,
              });
              return;
            }
            try {
              resolve({
                url: canvas.toDataURL("image/jpeg", 0.84),
                isObjectUrl: false,
              });
            } catch {
              resolve(null);
            }
          },
          "image/jpeg",
          0.84
        );
        return;
      }

      resolve({
        url: canvas.toDataURL("image/jpeg", 0.84),
        isObjectUrl: false,
      });
    } catch {
      // SecurityError on tainted canvas -> fall back cleanly to adaptive gradient
      resolve(null);
    }
  });
}

async function generateBlurredTexture(
  coverUrl: string
): Promise<string | null> {
  if (typeof document === "undefined") return null;

  const img = await loadCoverImage(coverUrl);
  if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) {
    return null;
  }

  const size = BLUR_CANVAS_SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  // Center-crop square cover draw so non-square artwork never stretches
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  const cropSide = Math.min(srcW, srcH);
  const sx = (srcW - cropSide) * 0.5;
  const sy = (srcH - cropSide) * 0.5;

  try {
    ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, size, size);
    const imageData = ctx.getImageData(0, 0, size, size);
    boxBlurImageData(
      imageData.data,
      size,
      size,
      BOX_BLUR_RADIUS,
      BOX_BLUR_PASSES
    );
    ctx.putImageData(imageData, 0, 0);
  } catch {
    // Tainted canvas (CORS SecurityError) -> let caller fall back to adaptive gradient
    return null;
  }

  const entry = await exportCanvasTexture(canvas);
  if (!entry) return null;

  setCachedEntry(coverUrl, entry);
  return entry.url;
}

/**
 * Generates and caches a pre-blurred offscreen canvas texture for a cover URL.
 * Returns null if the cover fails to load or is blocked by CORS so the caller
 * can display the adaptive gradient fallback without errors.
 */
export function getBlurredCoverUrl(
  coverUrl?: string
): Promise<string | null> {
  if (!coverUrl) return Promise.resolve(null);

  const cached = getCachedEntry(coverUrl);
  if (cached) return Promise.resolve(cached);

  const pending = inFlightRequests.get(coverUrl);
  if (pending) return pending;

  const promise = generateBlurredTexture(coverUrl).finally(() => {
    inFlightRequests.delete(coverUrl);
  });
  inFlightRequests.set(coverUrl, promise);
  return promise;
}
