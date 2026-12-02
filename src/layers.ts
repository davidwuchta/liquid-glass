import { GLASS_CONFIG, type ResolvedPreset } from "./presets";

interface ShadingLayers {
  darkenUrl: string;
  brightenUrl: string;
  rimUrl: string;
}

export interface CachedLayers extends ShadingLayers {
  displacementUrl: string;
}

export interface LayerState extends CachedLayers {
  version: number;
  w: number;
  h: number;
  radius: number;
  svgBackdrop: boolean;
  cssPlusDarker: boolean;
}

export interface LayerShadingConfig {
  needsDisplacement: boolean;
  bevel: ResolvedPreset["bevel"];
  innerShadow: ResolvedPreset["innerShadow"];
  rim: Pick<
    ResolvedPreset["rim"],
    "primaryScale" | "bounceScale" | "exp" | "widthPx"
  >;
}

const EMPTY_SHADING: ShadingLayers = {
  darkenUrl: "",
  brightenUrl: "",
  rimUrl: "",
};

const dispCache = new Map<string, string>();
const shadingCache = new Map<string, ShadingLayers>();

function getDispScale(): number {
  if (typeof window === "undefined") return 1;
  return Math.min(Math.max(1, window.devicePixelRatio || 1), 2);
}

function lruGet<T>(cache: Map<string, T>, key: string): T | undefined {
  const value = cache.get(key);
  if (value !== undefined) {
    cache.delete(key);
    cache.set(key, value);
  }
  return value;
}

function lruSet<T>(cache: Map<string, T>, key: string, value: T): void {
  if (cache.size >= GLASS_CONFIG.cache.maxEntries) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, value);
}

let cachedSvgBackdropSupport: boolean | null = null;
let cachedCssPlusDarkerSupport: boolean | null = null;

export function detectSvgBackdropSupport(): boolean {
  if (cachedSvgBackdropSupport !== null) return cachedSvgBackdropSupport;
  if (typeof navigator === "undefined" || typeof CSS === "undefined") {
    return false;
  }
  const ua = navigator.userAgent;
  const isIOS = /iP(ad|hone|od)/.test(ua);
  const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR/.test(ua);
  const isFirefox = /Firefox|FxiOS/.test(ua);
  if (isIOS || isSafari || isFirefox) {
    cachedSvgBackdropSupport = false;
    return false;
  }

  cachedSvgBackdropSupport =
    CSS.supports("backdrop-filter", "url(#a)") ||
    CSS.supports("-webkit-backdrop-filter", "url(#a)");
  return cachedSvgBackdropSupport;
}

export function detectCssPlusDarkerSupport(): boolean {
  if (cachedCssPlusDarkerSupport !== null) return cachedCssPlusDarkerSupport;
  if (typeof CSS === "undefined" || typeof CSS.supports !== "function") {
    return false;
  }
  cachedCssPlusDarkerSupport = CSS.supports("mix-blend-mode", "plus-darker");
  return cachedCssPlusDarkerSupport;
}

function createCanvas2D(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(w, h);
  return { canvas, ctx, img, data: img.data };
}

/**
 * Applies a Gaussian blur with edge-clamped padding (equivalent to SVG
 * `edgeMode="duplicate"`) so the displacement map borders never darken toward 0.
 */
function blurDisplacementCanvas(
  src: HTMLCanvasElement,
  blurPx: number,
): string {
  if (blurPx <= 0) return src.toDataURL();

  const dw = src.width;
  const dh = src.height;
  const pad = Math.max(1, Math.ceil(blurPx * 3));

  const padded = document.createElement("canvas");
  padded.width = dw + pad * 2;
  padded.height = dh + pad * 2;
  const pCtx = padded.getContext("2d");
  if (!pCtx) return src.toDataURL();

  // Center
  pCtx.drawImage(src, 0, 0, dw, dh, pad, pad, dw, dh);
  // 4 edges (stretched 1px strips)
  pCtx.drawImage(src, 0, 0, dw, 1, pad, 0, dw, pad);
  pCtx.drawImage(src, 0, dh - 1, dw, 1, pad, pad + dh, dw, pad);
  pCtx.drawImage(src, 0, 0, 1, dh, 0, pad, pad, dh);
  pCtx.drawImage(src, dw - 1, 0, 1, dh, pad + dw, pad, pad, dh);
  // 4 corners
  pCtx.drawImage(src, 0, 0, 1, 1, 0, 0, pad, pad);
  pCtx.drawImage(src, dw - 1, 0, 1, 1, pad + dw, 0, pad, pad);
  pCtx.drawImage(src, 0, dh - 1, 1, 1, 0, pad + dh, pad, pad);
  pCtx.drawImage(src, dw - 1, dh - 1, 1, 1, pad + dw, pad + dh, pad, pad);

  const out = document.createElement("canvas");
  out.width = dw;
  out.height = dh;
  const oCtx = out.getContext("2d");
  if (!oCtx) return src.toDataURL();

  oCtx.filter = `blur(${blurPx}px)`;
  oCtx.drawImage(padded, -pad, -pad);
  return out.toDataURL();
}

export function getOrGenerateLayers(
  w: number,
  h: number,
  radius: number,
  depth: number,
  splay: number,
  lightAngle: number,
  lightOpacity: number,
  config: LayerShadingConfig,
  svgBackdrop: boolean,
): CachedLayers {
  const refCfg = GLASS_CONFIG.refraction;
  const {
    needsDisplacement,
    bevel: bevelCfg,
    innerShadow: { light: isLightCfg, dark: isDarkCfg },
    rim: rimCfg,
  } = config;

  const rx = w / 2;
  const ry = h / 2;
  const r = Math.min(radius, rx, ry);

  const l = Math.max(0, lightOpacity) / 100;
  const primaryRimMax = Math.min(1, l * rimCfg.primaryScale);
  const bounceRimMax = Math.min(1, l * rimCfg.bounceScale);
  const topDarkenMax = Math.min(1, l * bevelCfg.topDarkenScale);
  const bottomBrightenMax = Math.min(1, l * bevelCfg.bottomBrightenScale);

  const needsDarken = topDarkenMax > 0 || isDarkCfg.intensity > 0;
  const needsBrighten = bottomBrightenMax > 0 || isLightCfg.intensity > 0;
  const needsRim =
    rimCfg.widthPx > 0 && (primaryRimMax > 0 || bounceRimMax > 0);
  const needsAnyShading = needsDarken || needsBrighten || needsRim;

  const needsDisp = svgBackdrop && needsDisplacement;
  const dispScale = getDispScale();
  const dispKey = `${w}x${h}-${r}-${depth}-${splay}-${dispScale}`;
  const shadingKey = [
    `${w}x${h}`,
    r,
    depth,
    lightAngle,
    lightOpacity,
    bevelCfg.shadeRadiusFactor,
    bevelCfg.shadeDepthMin,
    bevelCfg.shadeDepthFactor,
    bevelCfg.topDarkenScale,
    bevelCfg.topProfileExp,
    bevelCfg.topDirExp,
    bevelCfg.bottomBrightenScale,
    bevelCfg.bottomProfileExp,
    bevelCfg.bottomDirExp,
    isLightCfg.depth,
    isLightCfg.intensity,
    isLightCfg.falloff,
    isLightCfg.dirExp,
    isDarkCfg.depth,
    isDarkCfg.intensity,
    isDarkCfg.falloff,
    isDarkCfg.dirExp,
    rimCfg.primaryScale,
    rimCfg.bounceScale,
    rimCfg.exp,
    rimCfg.widthPx,
    svgBackdrop ? 1 : 0,
  ].join("-");

  const cachedDisp = needsDisp ? lruGet(dispCache, dispKey) : "";
  const cachedShading = needsAnyShading
    ? lruGet(shadingCache, shadingKey)
    : EMPTY_SHADING;

  const computeDisp = needsDisp && cachedDisp === undefined;
  const computeShading = needsAnyShading && cachedShading === undefined;

  if (!computeDisp && cachedShading !== undefined) {
    return {
      displacementUrl: cachedDisp ?? "",
      ...cachedShading,
    };
  }

  const innerX = rx - r;
  const innerY = ry - r;

  const sdRoundedBox = (px: number, py: number, cornerR: number) => {
    const qx = Math.abs(px) - (rx - cornerR);
    const qy = Math.abs(py) - (ry - cornerR);
    return (
      Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
      Math.min(Math.max(qx, qy), 0) -
      cornerR
    );
  };

  const normal = { x: 0, y: 0 };
  const computeRoundedBoxNormal = (
    px: number,
    py: number,
    boxInnerX: number,
    boxInnerY: number,
  ) => {
    const qx = Math.abs(px) - boxInnerX;
    const qy = Math.abs(py) - boxInnerY;

    if (qx > 0 && qy > 0) {
      const len = Math.hypot(qx, qy) || 1;
      normal.x = (px < 0 ? -qx : qx) / len;
      normal.y = (py < 0 ? -qy : qy) / len;
    } else if (qx > qy) {
      normal.x = px < 0 ? -1 : px > 0 ? 1 : 0;
      normal.y = 0;
    } else if (qy > qx) {
      normal.x = 0;
      normal.y = py < 0 ? -1 : py > 0 ? 1 : 0;
    } else {
      normal.x = px < 0 ? -Math.SQRT1_2 : px > 0 ? Math.SQRT1_2 : 0;
      normal.y = py < 0 ? -Math.SQRT1_2 : py > 0 ? Math.SQRT1_2 : 0;
    }
  };

  const bevel = Math.max(1, depth);

  let displacementUrl = cachedDisp ?? "";
  if (computeDisp) {
    const dw = Math.max(1, Math.ceil(w * dispScale));
    const dh = Math.max(1, Math.ceil(h * dispScale));
    const dispSurface = createCanvas2D(dw, dh);

    if (dispSurface) {
      const dispData = dispSurface.data;
      const splayExp = 1.85 + ((100 - splay) / 100) * 0.75;
      const shoulderT = refCfg.shoulderThreshold;
      const shoulderSpan = 1 - shoulderT;
      const shoulderNorm = shoulderT + shoulderSpan * 0.5;
      const scaleX = w / dw;
      const scaleY = h / dh;

      for (let y = 0; y < dh; y++) {
        const py = (y + 0.5) * scaleY - ry;
        for (let x = 0; x < dw; x++) {
          const px = (x + 0.5) * scaleX - rx;
          const distFromEdge = -sdRoundedBox(px, py, r);
          const idx = (y * dw + x) * 4;

          if (distFromEdge >= bevel) {
            dispData[idx] = 128;
            dispData[idx + 1] = 128;
            dispData[idx + 2] = 128;
            dispData[idx + 3] = 255;
            continue;
          }

          computeRoundedBoxNormal(px, py, innerX, innerY);
          const normX = normal.x;
          const normY = normal.y;

          const clampedDist = Math.max(0, distFromEdge);
          const t = 1 - clampedDist / bevel;
          let tSoft: number;
          if (t < shoulderT) {
            tSoft = t / shoulderNorm;
          } else {
            const u = (t - shoulderT) / shoulderSpan;
            tSoft =
              (shoulderT + shoulderSpan * (u - 0.5 * u * u)) / shoulderNorm;
          }
          const mag = Math.pow(tSoft, splayExp);
          const nx = -normX * mag;
          const ny = -normY * mag;

          dispData[idx] = Math.round(
            Math.min(255, Math.max(0, 128 + nx * 127)),
          );
          dispData[idx + 1] = Math.round(
            Math.min(255, Math.max(0, 128 + ny * 127)),
          );
          dispData[idx + 2] = 128;
          dispData[idx + 3] = 255;
        }
      }

      dispSurface.ctx.putImageData(dispSurface.img, 0, 0);
      displacementUrl = blurDisplacementCanvas(
        dispSurface.canvas,
        refCfg.dispMapBlurStdDev * dispScale,
      );
      lruSet(dispCache, dispKey, displacementUrl);
    }
  }

  // --- 2. Full-Resolution Shading & Baked Specular Rim ---
  let shading: ShadingLayers;
  if (computeShading) {
    const darkSurface = needsDarken ? createCanvas2D(w, h) : null;
    const brightSurface = needsBrighten ? createCanvas2D(w, h) : null;
    const rimSurface = needsRim ? createCanvas2D(w, h) : null;

    if (
      (needsDarken && !darkSurface) ||
      (needsBrighten && !brightSurface) ||
      (needsRim && !rimSurface)
    ) {
      return {
        displacementUrl,
        ...EMPTY_SHADING,
      };
    }

    if (darkSurface && svgBackdrop) darkSurface.data.fill(255);

    const darkData = darkSurface?.data ?? null;
    const brightData = brightSurface?.data ?? null;
    const rimData = rimSurface?.data ?? null;

    const rShade = Math.min(
      Math.max(r, bevel * bevelCfg.shadeRadiusFactor),
      rx,
      ry,
    );
    const sameShadeRadius = rShade === r;
    const shadeInnerX = rx - rShade;
    const shadeInnerY = ry - rShade;
    const shadeDepth = Math.max(
      bevelCfg.shadeDepthMin,
      depth * bevelCfg.shadeDepthFactor,
    );

    const rad = ((lightAngle - 90) * Math.PI) / 180;
    const lx = Math.cos(rad);
    const ly = Math.sin(rad);

    // Deterministic Interleaved Gradient Noise in [0, 1) to eliminate 8-bit quantization banding
    const ign = (x: number, y: number) => {
      const n = 52.9829189 * ((0.06711056 * x + 0.00583715 * y) % 1);
      return n - Math.floor(n);
    };

    const maxShadeDist = Math.max(
      topDarkenMax > 0 || bottomBrightenMax > 0 ? shadeDepth : 0,
      isLightCfg.intensity > 0 ? isLightCfg.depth : 0,
      isDarkCfg.intensity > 0 ? isDarkCfg.depth : 0,
    );
    const rimMaxDist = rimCfg.widthPx + 0.5;
    const maxComputeDist = Math.max(
      darkData || brightData ? maxShadeDist : 0,
      rimData ? rimMaxDist : 0,
    );

    for (let y = 0; y < h; y++) {
      const py = y + 0.5 - ry;
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - rx;
        const distFromEdge = -sdRoundedBox(px, py, r);

        if (distFromEdge < -0.5 || distFromEdge >= maxComputeDist) continue;

        const idx = (y * w + x) * 4;
        computeRoundedBoxNormal(px, py, innerX, innerY);
        const normX = normal.x;
        const normY = normal.y;

        // --- A. Fixed-Distance Bevel Shading + Inner Shadows 1, 2 & 3 ---
        if (
          (darkData || brightData) &&
          distFromEdge >= 0 &&
          distFromEdge < maxShadeDist
        ) {
          let darkSub = 0;
          let addAlpha = 0;

          let sNormX = normX;
          let sNormY = normY;
          if (!sameShadeRadius) {
            computeRoundedBoxNormal(px, py, shadeInnerX, shadeInnerY);
            sNormX = normal.x;
            sNormY = normal.y;
          }

          const shadeDot = sNormX * lx + sNormY * ly;

          if (distFromEdge < shadeDepth) {
            const s = 1 - distFromEdge / shadeDepth;

            if (darkData && topDarkenMax > 0 && shadeDot > 0) {
              const topProfile = Math.pow(s, bevelCfg.topProfileExp);
              const dir = Math.pow(shadeDot, bevelCfg.topDirExp);
              darkSub += topDarkenMax * topProfile * dir;
            } else if (brightData && bottomBrightenMax > 0 && shadeDot < 0) {
              const bottomProfile = Math.pow(s, bevelCfg.bottomProfileExp);
              const dir = Math.pow(-shadeDot, bevelCfg.bottomDirExp);
              addAlpha += bottomBrightenMax * bottomProfile * dir;
            }
          }

          // Inner Shadows 1 & 2 (Top + Bottom, Plus lighter)
          if (
            brightData &&
            isLightCfg.intensity > 0 &&
            distFromEdge < isLightCfg.depth
          ) {
            const verticalDot = Math.abs(sNormY);
            if (verticalDot > 0) {
              const innerT = Math.max(
                0,
                1 - Math.max(0, distFromEdge - 1) / isLightCfg.depth,
              );
              const profile = Math.pow(innerT, isLightCfg.falloff);
              const dir = Math.pow(verticalDot, isLightCfg.dirExp);
              addAlpha += isLightCfg.intensity * profile * dir;
            }
          }

          // Inner Shadow 3 (Top only: #E6E6E6, Plus darker)
          if (
            darkData &&
            isDarkCfg.intensity > 0 &&
            distFromEdge < isDarkCfg.depth
          ) {
            const topVerticalDot = -sNormY;
            if (topVerticalDot > 0) {
              const innerT3 = Math.max(
                0,
                1 - Math.max(0, distFromEdge - 1) / isDarkCfg.depth,
              );
              const profile = Math.pow(innerT3, isDarkCfg.falloff);
              const dir = Math.pow(topVerticalDot, isDarkCfg.dirExp);
              darkSub += isDarkCfg.intensity * profile * dir;
            }
          }

          if (darkData && darkSub > 0) {
            const dither = ign(x, y) - 0.5;
            if (svgBackdrop) {
              const val = Math.round(
                Math.min(255, Math.max(0, (1 - darkSub) * 255 + dither)),
              );
              darkData[idx] = val;
              darkData[idx + 1] = val;
              darkData[idx + 2] = val;
              darkData[idx + 3] = 255;
            } else {
              darkData[idx] = 0;
              darkData[idx + 1] = 0;
              darkData[idx + 2] = 0;
              darkData[idx + 3] = Math.round(
                Math.min(255, Math.max(0, Math.min(1, darkSub) * 255 + dither)),
              );
            }
          }

          if (brightData && addAlpha > 0) {
            const dither = ign(x + 11, y + 23) - 0.5;
            brightData[idx] = 255;
            brightData[idx + 1] = 255;
            brightData[idx + 2] = 255;
            brightData[idx + 3] = Math.round(
              Math.min(255, Math.max(0, Math.min(1, addAlpha) * 255 + dither)),
            );
          }
        }

        // --- B. Pre-Clipped, Anti-Aliased Surface-Normal Specular Rim ---
        if (rimData && distFromEdge >= -0.5 && distFromEdge <= rimMaxDist) {
          const outerAA = Math.min(1, Math.max(0, distFromEdge + 0.5));
          const innerAA = Math.min(1, Math.max(0, rimMaxDist - distFromEdge));
          const coverage = outerAA * innerAA;
          const dot = normX * lx + normY * ly;
          const primary =
            Math.pow(Math.max(0, dot), rimCfg.exp) * primaryRimMax;
          const bounce = Math.pow(Math.max(0, -dot), rimCfg.exp) * bounceRimMax;
          const rimAlpha = Math.min(1, primary + bounce) * coverage;

          rimData[idx] = 255;
          rimData[idx + 1] = 255;
          rimData[idx + 2] = 255;
          rimData[idx + 3] = Math.round(rimAlpha * 255);
        }
      }
    }

    if (darkSurface) darkSurface.ctx.putImageData(darkSurface.img, 0, 0);
    if (brightSurface) brightSurface.ctx.putImageData(brightSurface.img, 0, 0);
    if (rimSurface) rimSurface.ctx.putImageData(rimSurface.img, 0, 0);
    shading = {
      darkenUrl: darkSurface ? darkSurface.canvas.toDataURL() : "",
      brightenUrl: brightSurface ? brightSurface.canvas.toDataURL() : "",
      rimUrl: rimSurface ? rimSurface.canvas.toDataURL() : "",
    };
    lruSet(shadingCache, shadingKey, shading);
  } else {
    shading = cachedShading!;
  }

  return {
    displacementUrl,
    ...shading,
  };
}
