import type React from "react";

export type GlassBackgroundFit = "cover" | "contain" | "fill";

export interface GlassBackgroundConfig {
  /** Background image URL (e.g. `"/img-bg-10.webp"`). */
  src: string;
  /**
   * Reference container the background fills.
   * Defaults to the viewport (`window.innerWidth` x `window.innerHeight`).
   */
  container?: HTMLElement | React.RefObject<HTMLElement | null> | null;
  /** How the image fits its reference container. @default "cover" */
  fit?: GlassBackgroundFit;
  /** Horizontal alignment inside the reference container (`0` = left, `0.5` = center, `1` = right). @default 0.5 */
  positionX?: number;
  /** Vertical alignment inside the reference container (`0` = top, `0.5` = center, `1` = bottom). @default 0.5 */
  positionY?: number;
  /**
   * Live X offset of an ancestor GPU transform (number in px, or CSS length / `var(--...)`).
   * The background counter-translates by `-offsetX` so it stays locked to the wallpaper.
   */
  offsetX?: number | string;
  /**
   * Live Y offset of an ancestor GPU transform (number in px, or CSS length / `var(--...)`).
   * The background counter-translates by `-offsetY` so it stays locked to the wallpaper.
   */
  offsetY?: number | string;
  /**
   * Pre-blur the background image once into a shared offscreen cache instead of running
   * a per-frame CSS/SVG blur. @default true
   */
  preblur?: boolean;
}

export type GlassBackground = string | GlassBackgroundConfig | false;

export interface ResolvedGlassBackground {
  src: string;
  container: HTMLElement | React.RefObject<HTMLElement | null> | null;
  fit: GlassBackgroundFit;
  positionX: number;
  positionY: number;
  offsetX?: number | string;
  offsetY?: number | string;
  preblur: boolean;
}

export interface BackgroundImageRect {
  width: number;
  height: number;
  x: number;
  y: number;
}

export interface BackgroundLayoutMetrics {
  /** Element top-left relative to the reference container's padding box (subpixel accurate). */
  elX: number;
  elY: number;
  containerW: number;
  containerH: number;
}

const MAX_IMAGE_CACHE = 8;
const MAX_BLUR_CACHE = 12;

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
const blurUrlCache = new Map<string, string>();
const blurInflight = new Map<string, Promise<string | null>>();

export function resolveGlassBackground(
  bg?: GlassBackground,
): ResolvedGlassBackground | null {
  if (!bg) return null;
  if (typeof bg === "string") {
    return {
      src: bg,
      container: null,
      fit: "cover",
      positionX: 0.5,
      positionY: 0.5,
      preblur: true,
    };
  }
  if (!bg.src) return null;
  return {
    src: bg.src,
    container: bg.container ?? null,
    fit: bg.fit ?? "cover",
    positionX: bg.positionX ?? 0.5,
    positionY: bg.positionY ?? 0.5,
    offsetX: bg.offsetX,
    offsetY: bg.offsetY,
    preblur: bg.preblur ?? true,
  };
}

export function resolveContainerElement(
  container: HTMLElement | React.RefObject<HTMLElement | null> | null,
): HTMLElement | null {
  if (!container) return null;
  if (typeof HTMLElement !== "undefined" && container instanceof HTMLElement) {
    return container;
  }
  if (typeof container === "object" && "current" in container) {
    return container.current;
  }
  return null;
}

export function formatCssOffset(value: number | string): string {
  return typeof value === "number" ? `${value}px` : value;
}

export function loadBackgroundImage(
  src: string,
): Promise<HTMLImageElement | null> {
  if (typeof window === "undefined" || !src) return Promise.resolve(null);

  const existing = imageCache.get(src);
  if (existing) {
    imageCache.delete(src);
    imageCache.set(src, existing);
    return existing;
  }

  const loadWithCors = (useCors: boolean): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      const img = new Image();
      if (useCors) img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const promise = loadWithCors(true).then((img) => {
    if (img) return img;
    // Retry without CORS so live rendering still works even if canvas pre-blur cannot read pixels
    return loadWithCors(false);
  });

  if (imageCache.size >= MAX_IMAGE_CACHE) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey !== undefined) imageCache.delete(oldestKey);
  }
  imageCache.set(src, promise);
  return promise;
}

function getEffectiveDpr(): number {
  if (typeof window === "undefined") return 1;
  return Math.min(2, Math.max(1, window.devicePixelRatio || 1));
}

function createPreblurredBlobUrl(
  img: HTMLImageElement,
  stdDev: number,
  displayW: number,
  displayH: number,
  dpr: number,
): Promise<string | null> {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (natW <= 0 || natH <= 0 || displayW <= 0 || displayH <= 0 || stdDev <= 0) {
    return Promise.resolve(null);
  }

  // Keep full physical resolution (display * dpr) for crisp low/medium frost,
  // and only gently step down when heavy blur already removes fine detail.
  const targetScale =
    stdDev >= 16 ? 0.75 : stdDev >= 8 ? Math.min(dpr, 1) : dpr;
  const maxDim = Math.max(displayW, displayH);
  const cap = maxDim * targetScale > 2560 ? 2560 / maxDim : targetScale;
  // Never upscale past the source image's natural resolution
  const sourceCap = Math.min(natW / displayW, natH / displayH);
  const scale = Math.min(cap, Math.max(1, sourceCap));

  const dw = Math.max(1, Math.round(displayW * scale));
  const dh = Math.max(1, Math.round(displayH * scale));
  // Convert CSS-pixel stdDev into canvas pixels so screen-space blur matches 1:1
  const blurPx = stdDev * (dw / displayW);
  const pad = Math.max(1, Math.ceil(blurPx * 3));

  try {
    const scaled = document.createElement("canvas");
    scaled.width = dw;
    scaled.height = dh;
    const sCtx = scaled.getContext("2d");
    if (!sCtx) return Promise.resolve(null);
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = "high";
    sCtx.drawImage(img, 0, 0, dw, dh);

    // Pad with clamped edges (equivalent to SVG edgeMode="duplicate") so borders never darken
    const padded = document.createElement("canvas");
    padded.width = dw + pad * 2;
    padded.height = dh + pad * 2;
    const pCtx = padded.getContext("2d");
    if (!pCtx) return Promise.resolve(null);

    pCtx.drawImage(scaled, 0, 0, dw, dh, pad, pad, dw, dh);
    pCtx.drawImage(scaled, 0, 0, dw, 1, pad, 0, dw, pad);
    pCtx.drawImage(scaled, 0, dh - 1, dw, 1, pad, pad + dh, dw, pad);
    pCtx.drawImage(scaled, 0, 0, 1, dh, 0, pad, pad, dh);
    pCtx.drawImage(scaled, dw - 1, 0, 1, dh, pad + dw, pad, pad, dh);
    pCtx.drawImage(scaled, 0, 0, 1, 1, 0, 0, pad, pad);
    pCtx.drawImage(scaled, dw - 1, 0, 1, 1, pad + dw, 0, pad, pad);
    pCtx.drawImage(scaled, 0, dh - 1, 1, 1, 0, pad + dh, pad, pad);
    pCtx.drawImage(scaled, dw - 1, dh - 1, 1, 1, pad + dw, pad + dh, pad, pad);

    const out = document.createElement("canvas");
    out.width = dw;
    out.height = dh;
    const oCtx = out.getContext("2d");
    if (!oCtx) return Promise.resolve(null);

    oCtx.imageSmoothingEnabled = true;
    oCtx.imageSmoothingQuality = "high";
    oCtx.filter = `blur(${blurPx.toFixed(2)}px)`;
    oCtx.drawImage(padded, -pad, -pad);

    // Lossless PNG avoids WebP 4:2:0 chroma subsampling & banding on smooth blurred gradients
    return new Promise((resolve) => {
      try {
        out.toBlob((blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          resolve(URL.createObjectURL(blob));
        }, "image/png");
      } catch {
        // Canvas tainted by cross-origin image without CORS headers
        resolve(null);
      }
    });
  } catch {
    return Promise.resolve(null);
  }
}

export function getOrCreateBlurredBackground(
  src: string,
  img: HTMLImageElement,
  stdDev: number,
  displayW: number,
  displayH: number,
): Promise<string | null> {
  if (stdDev <= 0) return Promise.resolve(src);

  const dpr = getEffectiveDpr();
  const quantizedW = Math.max(1, Math.round(displayW / 32) * 32);
  const quantizedH = Math.max(1, Math.round(displayH / 32) * 32);
  const key = `${src}|${stdDev.toFixed(1)}|${quantizedW}x${quantizedH}@${dpr.toFixed(2)}`;

  const cached = blurUrlCache.get(key);
  if (cached) {
    blurUrlCache.delete(key);
    blurUrlCache.set(key, cached);
    return Promise.resolve(cached);
  }

  const pending = blurInflight.get(key);
  if (pending) return pending;

  const task = createPreblurredBlobUrl(img, stdDev, displayW, displayH, dpr)
    .then((url) => {
      if (!url) return null;
      if (blurUrlCache.size >= MAX_BLUR_CACHE) {
        const oldestKey = blurUrlCache.keys().next().value;
        if (oldestKey !== undefined) {
          const oldestUrl = blurUrlCache.get(oldestKey);
          blurUrlCache.delete(oldestKey);
          if (oldestUrl?.startsWith("blob:")) {
            URL.revokeObjectURL(oldestUrl);
          }
        }
      }
      blurUrlCache.set(key, url);
      return url;
    })
    .finally(() => {
      blurInflight.delete(key);
    });

  blurInflight.set(key, task);
  return task;
}

/** Clears cached background images and revokes any pre-blurred blob URLs. */
export function clearBackgroundCache(): void {
  for (const url of blurUrlCache.values()) {
    if (url.startsWith("blob:")) {
      URL.revokeObjectURL(url);
    }
  }
  blurUrlCache.clear();
  blurInflight.clear();
  imageCache.clear();
}

export function computeBackgroundImageRect(
  containerW: number,
  containerH: number,
  naturalW: number,
  naturalH: number,
  fit: GlassBackgroundFit,
  positionX: number,
  positionY: number,
): BackgroundImageRect {
  if (containerW <= 0 || containerH <= 0 || naturalW <= 0 || naturalH <= 0) {
    return { width: containerW, height: containerH, x: 0, y: 0 };
  }

  if (fit === "fill") {
    return { width: containerW, height: containerH, x: 0, y: 0 };
  }

  const scale =
    fit === "cover"
      ? Math.max(containerW / naturalW, containerH / naturalH)
      : Math.min(containerW / naturalW, containerH / naturalH);

  const width = naturalW * scale;
  const height = naturalH * scale;
  return {
    width,
    height,
    x: (containerW - width) * positionX,
    y: (containerH - height) * positionY,
  };
}

/**
 * Measures `el`'s subpixel top-left offset relative to `container`'s padding box
 * (or the viewport if null). When `ignoreTransforms` is true, subtracts active
 * ancestor CSS translations via `DOMMatrixReadOnly` so GPU swipe transforms are
 * not double-counted alongside `offsetX` / `offsetY`.
 */
export function measureBackgroundLayout(
  el: HTMLElement,
  container: HTMLElement | null,
  ignoreTransforms: boolean,
): BackgroundLayoutMetrics {
  const elRect = el.getBoundingClientRect();
  let transformX = 0;
  let transformY = 0;

  if (ignoreTransforms && typeof DOMMatrixReadOnly !== "undefined") {
    let node: HTMLElement | null = el;
    while (node && node !== container) {
      const tf = getComputedStyle(node).transform;
      if (tf && tf !== "none") {
        const m = new DOMMatrixReadOnly(tf);
        transformX += m.m41;
        transformY += m.m42;
      }
      node = node.parentElement;
    }
  }

  if (container) {
    const cRect = container.getBoundingClientRect();
    const cs = getComputedStyle(container);
    const borderLeft = parseFloat(cs.borderLeftWidth) || 0;
    const borderRight = parseFloat(cs.borderRightWidth) || 0;
    const borderTop = parseFloat(cs.borderTopWidth) || 0;
    const borderBottom = parseFloat(cs.borderBottomWidth) || 0;

    return {
      elX: elRect.left - (cRect.left + borderLeft) - transformX,
      elY: elRect.top - (cRect.top + borderTop) - transformY,
      containerW: cRect.width - borderLeft - borderRight,
      containerH: cRect.height - borderTop - borderBottom,
    };
  }

  return {
    elX: elRect.left - transformX,
    elY: elRect.top - transformY,
    containerW: window.innerWidth,
    containerH: window.innerHeight,
  };
}
