"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  computeBackgroundImageRect,
  formatCssOffset,
  getOrCreateBlurredBackground,
  loadBackgroundImage,
  measureBackgroundLayout,
  resolveContainerElement,
  resolveGlassBackground,
  type BackgroundLayoutMetrics,
  type GlassBackground,
} from "./background";
import {
  detectCssPlusDarkerSupport,
  detectSvgBackdropSupport,
  getOrGenerateLayers,
  type LayerState,
} from "./layers";
import {
  GLASS_CONFIG,
  GLASS_TINT_PRESETS,
  parseColor,
  resolvePreset,
  type GlassTheme,
  type GlassTintColor,
  type GlassVariant,
  type LiquidGlassConfig,
} from "./presets";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const SVG_STYLE: React.CSSProperties = {
  pointerEvents: "none",
  position: "absolute",
  left: 0,
  top: 0,
  overflow: "visible",
};

const RING_BASE_STYLE: React.CSSProperties = {
  pointerEvents: "none",
  position: "absolute",
  boxSizing: "border-box",
};

const RING_MASK_STYLE: React.CSSProperties = {
  WebkitMask:
    "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
  mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
  WebkitMaskComposite: "xor",
  maskComposite: "exclude",
};

const LAYER_BASE_STYLE: React.CSSProperties = {
  pointerEvents: "none",
  position: "absolute",
  inset: 0,
  borderRadius: "inherit",
  boxSizing: "border-box",
};

const LAYER_BG_STYLE: React.CSSProperties = {
  ...LAYER_BASE_STYLE,
  backgroundSize: "100% 100%",
  backgroundPosition: "center",
};

const CONTENT_SLOT_STYLE: React.CSSProperties = {
  position: "relative",
  zIndex: 10,
  height: "100%",
  width: "100%",
};

interface ResolvedBgMedia {
  src: string;
  naturalW: number;
  naturalH: number;
  blurredUrl: string | null;
}

function sanitizeIdPart(value: number | string): string {
  return String(value).replace(/[^a-zA-Z0-9_-]/g, "_");
}

function plusDarkerGray(intensity: number): string {
  const v = Math.round(Math.max(0, Math.min(1, 1 - intensity)) * 255);
  return `rgb(${v}, ${v}, ${v})`;
}

function PlusDarkerFilter({
  id,
  r,
  g = r,
  b = r,
}: {
  id: string;
  r: number;
  g?: number;
  b?: number;
}) {
  return (
    <filter id={id} key={id} colorInterpolationFilters="sRGB">
      <feComponentTransfer>
        <feFuncR type="linear" slope="1" intercept={-r} />
        <feFuncG type="linear" slope="1" intercept={-g} />
        <feFuncB type="linear" slope="1" intercept={-b} />
      </feComponentTransfer>
    </filter>
  );
}

function getOuterRingStyle(
  radius: number,
  widthPx: number,
  intensity: number,
  filterId: string,
  useCssPlusDarker: boolean,
  useSvg: boolean,
): React.CSSProperties {
  return {
    ...RING_BASE_STYLE,
    ...RING_MASK_STYLE,
    inset: `-${widthPx}px`,
    padding: `${widthPx}px`,
    borderRadius: radius > 0 ? `${radius + widthPx}px` : "0px",
    ...(useCssPlusDarker
      ? {
          backgroundColor: plusDarkerGray(intensity),
          mixBlendMode: "plus-darker",
        }
      : useSvg
        ? {
            backdropFilter: `url(#${filterId})`,
            WebkitBackdropFilter: `url(#${filterId})`,
          }
        : {
            backgroundColor: `rgba(0, 0, 0, ${intensity})`,
            mixBlendMode: "normal",
          }),
  };
}

export interface LiquidGlassProps
  extends React.ComponentPropsWithRef<"div">, LiquidGlassConfig {
  /** Color theme calibrated for dark or light surfaces. @default "dark" */
  theme?: GlassTheme;
  /** Glass preset variant. Automatically defaults to `"tinted"` when `tint` is provided without `variant`. @default "clear" */
  variant?: GlassVariant;
  /** Tint preset name or custom color (hex, `rgb()`, or `rgba()`, e.g. `"purple"`, `"#FF2D55"`, `"rgb(255, 45, 85)"`). Automatically switches `variant` to `"tinted"` unless `variant` is explicitly set. @default "blue" */
  tint?: GlassTintColor | (string & {});
  /** Explicit corner radius in pixels. Omit to use CSS / Tailwind border-radius utilities. */
  radius?: number;
  /**
   * Optional background image rendered internally behind the glass layers.
   * Eliminates `backdrop-filter` readbacks, enables cross-browser refraction (Safari/Firefox),
   * and keeps blend modes intact inside GPU-transformed (`translate3d` / `scale`) containers.
   */
  background?: GlassBackground;
  /** Class name applied to the inner `z-10` content slot. */
  contentClassName?: string;
  /** Inline styles applied to the inner `z-10` content slot. */
  contentStyle?: React.CSSProperties;
}

export const LiquidGlass = React.memo(function LiquidGlass({
  ref,
  theme = GLASS_CONFIG.defaults.theme,
  variant,
  tint,
  refraction,
  depth,
  dispersion,
  frost,
  splay,
  lightAngle,
  lightOpacity,
  backingColor,
  bevel,
  innerShadow,
  rim,
  dropShadow,
  gradient,
  fills: fillsOverride,
  radius,
  background,
  className,
  contentClassName,
  contentStyle,
  children,
  style,
  ...props
}: LiquidGlassProps) {
  const resolvedVariant: GlassVariant =
    variant ?? (tint !== undefined ? "tinted" : GLASS_CONFIG.defaults.variant);
  const resolvedTint = tint ?? GLASS_CONFIG.defaults.tint;

  const preset = resolvePreset(theme, resolvedVariant, {
    refraction,
    depth,
    dispersion,
    frost,
    splay,
    lightAngle,
    lightOpacity,
    backingColor,
    bevel,
    innerShadow,
    rim,
    dropShadow,
    gradient,
    fills: fillsOverride,
  });

  const {
    refraction: resolvedRefraction,
    depth: resolvedDepth,
    dispersion: resolvedDispersion,
    frost: resolvedFrost,
    splay: resolvedSplay,
    lightAngle: resolvedLightAngle,
    lightOpacity: resolvedLightOpacity,
    backingColor: resolvedBackingColor,
    bevel: bevelCfg,
    innerShadow: { light: isLightCfg, dark: isDarkCfg },
    rim: rimCfg,
    dropShadow: dsCfg,
    gradient: gradientCfg,
    fills,
  } = preset;

  const refCfg = GLASS_CONFIG.refraction;
  const baseScale =
    (Math.max(0, resolvedRefraction) / 100) * refCfg.baseScaleFactor;
  const rawChromaOffset =
    (Math.max(0, resolvedDispersion) / 100) * refCfg.chromaOffsetFactor;
  // Clamp dispersion to baseScale so scaleR never goes negative and samples
  // outside the filter bounds (which drops the red channel to black).
  const chromaOffset = Math.min(rawChromaOffset, baseScale);

  const hasSolidBacking = Boolean(resolvedBackingColor);
  const hasOpaqueFill = fills.some((fill) => {
    if ((fill.blendMode ?? "normal") !== "normal") return false;
    const parsed = parseColor(fill.color);
    return parsed !== null && parsed[3] >= 1;
  });
  const occludesBackdrop = hasSolidBacking || hasOpaqueFill;
  const needsDisplacement = !occludesBackdrop && baseScale > 0;
  const hasDispersion = chromaOffset > 0;
  const hasFrost = resolvedFrost > 0;
  const stdDevNum = resolvedFrost * refCfg.frostStdDevFactor;
  const stdDev = stdDevNum.toFixed(2);

  const bgConfig = !occludesBackdrop
    ? resolveGlassBackground(background)
    : null;
  const hasCustomBg = Boolean(bgConfig);
  const bgSrc = bgConfig?.src ?? "";
  const bgContainer = bgConfig?.container ?? null;
  const bgFit = bgConfig?.fit ?? "cover";
  const bgPosX = bgConfig?.positionX ?? 0.5;
  const bgPosY = bgConfig?.positionY ?? 0.5;
  const bgOffsetX = bgConfig?.offsetX;
  const bgOffsetY = bgConfig?.offsetY;
  const bgPreblur = bgConfig?.preblur ?? true;
  const hasLiveBgOffset = bgOffsetX !== undefined || bgOffsetY !== undefined;

  // Only re-observe on className / borderRadius changes when radius isn't explicit
  const dynamicClassName = radius === undefined ? className : undefined;
  const dynamicBorderRadius =
    radius === undefined ? style?.borderRadius : undefined;

  // Primitive extraction keeps useEffect immune to inline object literal re-renders
  const {
    shadeRadiusFactor,
    shadeDepthMin,
    shadeDepthFactor,
    topDarkenScale,
    topProfileExp,
    topDirExp,
    bottomBrightenScale,
    bottomProfileExp,
    bottomDirExp,
  } = bevelCfg;
  const {
    depth: isLightDepth,
    intensity: isLightIntensity,
    falloff: isLightFalloff,
    dirExp: isLightDirExp,
  } = isLightCfg;
  const {
    depth: isDarkDepth,
    intensity: isDarkIntensity,
    falloff: isDarkFalloff,
    dirExp: isDarkDirExp,
  } = isDarkCfg;
  const {
    primaryScale: rimPrimaryScale,
    bounceScale: rimBounceScale,
    exp: rimExp,
    widthPx: rimWidthPx,
  } = rimCfg;

  const isTinted = resolvedVariant === "tinted";
  const tintHex = isTinted
    ? (GLASS_TINT_PRESETS[resolvedTint as GlassTintColor] ?? resolvedTint)
    : null;
  const [tintR, tintG, tintB] = (tintHex ? parseColor(tintHex) : null) ?? [
    0, 136, 255,
  ];
  const tintSubR = Number((1 - tintR / 255).toFixed(4));
  const tintSubG = Number((1 - tintG / 255).toFixed(4));
  const tintSubB = Number((1 - tintB / 255).toFixed(4));

  const rawId = useId();
  const cleanId = rawId.replace(/:/g, "");
  const dsRingFilterId = `lg-ds-ring-${cleanId}-${sanitizeIdPart(dsCfg.ring.intensity)}`;
  const tintFilterId = tintHex
    ? `lg-tint-${cleanId}-${sanitizeIdPart(tintHex)}`
    : "";

  const containerRef = useRef<HTMLDivElement>(null);
  const [layers, setLayers] = useState<LayerState | null>(null);
  const [bgMedia, setBgMedia] = useState<ResolvedBgMedia | null>(null);
  const [bgLayout, setBgLayout] = useState<BackgroundLayoutMetrics | null>(
    null,
  );

  const setContainerRef = useCallback(
    (node: HTMLDivElement | null) => {
      containerRef.current = node;
      if (typeof ref === "function") {
        return ref(node);
      }
      if (ref) {
        ref.current = node;
      }
    },
    [ref],
  );

  const dynamicWidth = style?.width;
  const dynamicHeight = style?.height;
  const syncLayersRef = useRef<(onlyIfResized?: boolean) => void>(() => {});
  const lastSizeRef = useRef({ w: 0, h: 0, r: -1 });

  const bgContainerW = bgLayout?.containerW ?? 0;
  const bgContainerH = bgLayout?.containerH ?? 0;

  // Measure element position relative to the background reference container
  useIsomorphicLayoutEffect(() => {
    if (!hasCustomBg) {
      setBgLayout(null);
      return;
    }
    const el = containerRef.current;
    if (!el) return;

    const refContainerEl = resolveContainerElement(bgContainer);

    const syncBgLayout = () => {
      const next = measureBackgroundLayout(el, refContainerEl, hasLiveBgOffset);
      setBgLayout((prev) => {
        if (
          prev &&
          prev.elX === next.elX &&
          prev.elY === next.elY &&
          prev.containerW === next.containerW &&
          prev.containerH === next.containerH
        ) {
          return prev;
        }
        return next;
      });
    };

    syncBgLayout();

    let rafId: number | null = null;
    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncBgLayout();
      });
    };

    // Re-check once on the next frame in case a parent layout effect settled offsets
    scheduleSync();

    const observer = new ResizeObserver(scheduleSync);
    observer.observe(el);
    if (refContainerEl) {
      observer.observe(refContainerEl);
    } else {
      window.addEventListener("resize", scheduleSync);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      if (!refContainerEl) {
        window.removeEventListener("resize", scheduleSync);
      }
    };
  }, [
    hasCustomBg,
    bgContainer,
    hasLiveBgOffset,
    dynamicWidth,
    dynamicHeight,
    dynamicClassName,
  ]);

  // Load and optionally pre-blur the internal background image (shared LRU cache)
  useEffect(() => {
    if (!hasCustomBg || !bgSrc) {
      setBgMedia(null);
      return;
    }

    let cancelled = false;

    void loadBackgroundImage(bgSrc).then((img) => {
      if (cancelled || !img) return;

      const natW = img.naturalWidth;
      const natH = img.naturalHeight;

      if (!hasFrost || !bgPreblur || bgContainerW <= 0 || bgContainerH <= 0) {
        setBgMedia((prev) => {
          if (
            prev &&
            prev.src === bgSrc &&
            prev.naturalW === natW &&
            prev.naturalH === natH &&
            prev.blurredUrl === null
          ) {
            return prev;
          }
          return {
            src: bgSrc,
            naturalW: natW,
            naturalH: natH,
            blurredUrl: null,
          };
        });
        return;
      }

      // Show existing pre-blurred image (if same src) or raw image while new pre-blur builds
      setBgMedia((prev) =>
        prev && prev.src === bgSrc
          ? prev
          : { src: bgSrc, naturalW: natW, naturalH: natH, blurredUrl: null },
      );

      const displayRect = computeBackgroundImageRect(
        bgContainerW,
        bgContainerH,
        natW,
        natH,
        bgFit,
        bgPosX,
        bgPosY,
      );

      void getOrCreateBlurredBackground(
        bgSrc,
        img,
        stdDevNum,
        displayRect.width,
        displayRect.height,
      ).then((blurredUrl) => {
        if (cancelled || !blurredUrl) return;
        setBgMedia({
          src: bgSrc,
          naturalW: natW,
          naturalH: natH,
          blurredUrl,
        });
      });
    });

    return () => {
      cancelled = true;
    };
  }, [
    hasCustomBg,
    bgSrc,
    hasFrost,
    bgPreblur,
    stdDevNum,
    bgContainerW,
    bgContainerH,
    bgFit,
    bgPosX,
    bgPosY,
  ]);

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const svgBackdrop = detectSvgBackdropSupport();
    const cssPlusDarker = detectCssPlusDarkerSupport();
    // Standard CSS `filter: url(#...)` works in all browsers when `background` is passed
    const useSvgPipeline = hasCustomBg || svgBackdrop;
    const svgDarken = useSvgPipeline && !cssPlusDarker;
    const effectiveTopDarkenScale = hasOpaqueFill ? 0 : topDarkenScale;
    const effectiveIsDarkIntensity = hasOpaqueFill ? 0 : isDarkIntensity;

    const layerConfig = {
      needsDisplacement,
      bevel: {
        shadeRadiusFactor,
        shadeDepthMin,
        shadeDepthFactor,
        topDarkenScale: effectiveTopDarkenScale,
        topProfileExp,
        topDirExp,
        bottomBrightenScale,
        bottomProfileExp,
        bottomDirExp,
      },
      innerShadow: {
        light: {
          depth: isLightDepth,
          intensity: isLightIntensity,
          falloff: isLightFalloff,
          dirExp: isLightDirExp,
        },
        dark: {
          depth: isDarkDepth,
          intensity: effectiveIsDarkIntensity,
          falloff: isDarkFalloff,
          dirExp: isDarkDirExp,
        },
      },
      rim: {
        primaryScale: rimPrimaryScale,
        bounceScale: rimBounceScale,
        exp: rimExp,
        widthPx: rimWidthPx,
      },
    };

    const syncLayers = (onlyIfResized = false) => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      const computedRadius =
        radius ??
        (parseFloat(getComputedStyle(container).borderTopLeftRadius) || 0);

      if (
        onlyIfResized &&
        lastSizeRef.current.w === w &&
        lastSizeRef.current.h === h &&
        lastSizeRef.current.r === computedRadius
      ) {
        return;
      }
      lastSizeRef.current = { w, h, r: computedRadius };

      const generated = getOrGenerateLayers({
        w,
        h,
        radius: computedRadius,
        depth: resolvedDepth,
        splay: resolvedSplay,
        lightAngle: resolvedLightAngle,
        lightOpacity: resolvedLightOpacity,
        config: layerConfig,
        svgBackdrop: useSvgPipeline,
        svgDarken,
      });
      const clampedRadius = Math.min(computedRadius, w / 2, h / 2);

      setLayers((prev) => {
        if (
          prev &&
          prev.w === w &&
          prev.h === h &&
          prev.radius === clampedRadius &&
          prev.svgBackdrop === svgBackdrop &&
          prev.cssPlusDarker === cssPlusDarker &&
          prev.displacementUrl === generated.displacementUrl &&
          prev.darkenUrl === generated.darkenUrl &&
          prev.brightenUrl === generated.brightenUrl &&
          prev.rimUrl === generated.rimUrl
        ) {
          return prev;
        }
        return {
          version: (prev?.version ?? 0) + 1,
          w,
          h,
          radius: clampedRadius,
          svgBackdrop,
          cssPlusDarker,
          ...generated,
        };
      });
    };

    syncLayersRef.current = syncLayers;
    syncLayers();
  }, [
    radius,
    hasCustomBg,
    dynamicWidth,
    dynamicHeight,
    dynamicBorderRadius,
    dynamicClassName,
    resolvedDepth,
    resolvedSplay,
    resolvedLightAngle,
    resolvedLightOpacity,
    hasOpaqueFill,
    needsDisplacement,
    shadeRadiusFactor,
    shadeDepthMin,
    shadeDepthFactor,
    topDarkenScale,
    topProfileExp,
    topDirExp,
    bottomBrightenScale,
    bottomProfileExp,
    bottomDirExp,
    isLightDepth,
    isLightIntensity,
    isLightFalloff,
    isLightDirExp,
    isDarkDepth,
    isDarkIntensity,
    isDarkFalloff,
    isDarkDirExp,
    rimPrimaryScale,
    rimBounceScale,
    rimExp,
    rimWidthPx,
  ]);

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let rafId: number | null = null;
    const observer = new ResizeObserver(() => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncLayersRef.current(true);
      });
    });
    observer.observe(container);
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      observer.disconnect();
    };
  }, []);

  const useSvgBackdrop = layers?.svgBackdrop ?? false;
  const useSvgPipeline = hasCustomBg || useSvgBackdrop;
  const useCssPlusDarker = layers?.cssPlusDarker ?? false;
  const useSvgDarken = useSvgPipeline && !useCssPlusDarker;
  const fallbackDarkBlend: React.CSSProperties["mixBlendMode"] =
    useCssPlusDarker ? "plus-darker" : "normal";

  const hasDarkenLayer =
    !hasOpaqueFill &&
    Boolean(layers?.darkenUrl) &&
    ((resolvedLightOpacity > 0 && topDarkenScale > 0) || isDarkIntensity > 0);
  const hasBrightenLayer =
    Boolean(layers?.brightenUrl) &&
    ((resolvedLightOpacity > 0 && bottomBrightenScale > 0) ||
      isLightIntensity > 0);
  const hasRimLayer =
    Boolean(layers?.rimUrl) && rimCfg.enabled && rimWidthPx > 0;
  const hasDisplacementPass =
    needsDisplacement && Boolean(layers?.displacementUrl);

  const isBgPreblurred = Boolean(
    hasCustomBg && bgPreblur && hasFrost && bgMedia?.blurredUrl,
  );
  const bgRenderUrl = isBgPreblurred
    ? (bgMedia?.blurredUrl ?? bgSrc)
    : (bgMedia?.src ?? bgSrc);
  const needsRuntimeBlur = !occludesBackdrop && hasFrost && !isBgPreblurred;

  // Outset bleed margin (3 * stdDev) when running live CSS/SVG blur on an internal
  // background so the blur kernel samples real surrounding wallpaper instead of
  // transparent pixels outside the glass clip box.
  const blurBleed =
    hasCustomBg && needsRuntimeBlur ? Math.ceil(stdDevNum * 3) : 0;

  // 1. Blur / Displacement pipeline:
  //    - Backdrop mode: use SVG filter only when displacement is active; otherwise CSS blur().
  //    - Internal background mode: use SVG filter when displacement OR SVG darken is active
  //      (so zero `backdrop-filter` elements are ever needed inside the glass).
  const useSvgForMain = hasCustomBg
    ? hasDisplacementPass || (useSvgDarken && hasDarkenLayer)
    : useSvgBackdrop && hasDisplacementPass;
  const needsMainSvgFilter = useSvgForMain;

  // 2. Plus-Darker pipeline (detached):
  const fuseDarkenIntoMainSvg = useSvgForMain && useSvgDarken && hasDarkenLayer;
  const needsStandaloneDarkenSvg =
    !hasCustomBg && !fuseDarkenIntoMainSvg && useSvgDarken && hasDarkenLayer;

  // Prefer native CSS plus-darker over extra backdrop-filter SVG readbacks
  const needsDsRingSvg =
    useSvgBackdrop && !useCssPlusDarker && dsCfg.ring.enabled;
  const needsTintSvg = useSvgBackdrop && !useCssPlusDarker && Boolean(tintHex);
  const hasAnySvgFilter =
    needsMainSvgFilter ||
    needsStandaloneDarkenSvg ||
    needsDsRingSvg ||
    needsTintSvg;

  const scaleRNum = baseScale - chromaOffset;
  const hasRedDisplacement = scaleRNum > 0;
  const scaleR = scaleRNum.toFixed(2);
  const scaleG = baseScale.toFixed(2);
  const scaleB = (baseScale + chromaOffset).toFixed(2);

  const filterBleed = hasCustomBg ? blurBleed : 0;
  const activeFilterId = `lg-${cleanId}-v${layers?.version ?? 0}-${hasCustomBg ? 1 : 0}-${filterBleed}-${occludesBackdrop ? 1 : 0}-${sanitizeIdPart(resolvedRefraction)}-${sanitizeIdPart(resolvedDispersion)}-${sanitizeIdPart(needsRuntimeBlur ? resolvedFrost : 0)}`;
  const darkenFilterId = `lg-darken-${cleanId}-v${layers?.version ?? 0}`;

  // Backdrop mode CSS value
  const glassBackdrop = hasCustomBg
    ? undefined
    : useSvgForMain
      ? `url(#${activeFilterId})`
      : occludesBackdrop || !hasFrost
        ? undefined
        : useSvgBackdrop
          ? `blur(${stdDev}px)`
          : `blur(${resolvedFrost * refCfg.fallbackBlurFactor}px)`;

  // Internal background mode CSS `filter` value
  const internalBgFilter = !hasCustomBg
    ? undefined
    : useSvgForMain
      ? `url(#${activeFilterId})`
      : needsRuntimeBlur
        ? `blur(${stdDev}px)`
        : undefined;

  const blurResult = needsRuntimeBlur ? "blurred" : "SourceGraphic";
  const dispResult = hasDisplacementPass
    ? hasDispersion
      ? "rgb"
      : "disp"
    : blurResult;

  // Compute counter-translated internal background image transform
  let bgImgStyle: React.CSSProperties | null = null;
  if (hasCustomBg && bgMedia && bgLayout) {
    const rect = computeBackgroundImageRect(
      bgLayout.containerW,
      bgLayout.containerH,
      bgMedia.naturalW,
      bgMedia.naturalH,
      bgFit,
      bgPosX,
      bgPosY,
    );
    const tx = rect.x - bgLayout.elX + blurBleed;
    const ty = rect.y - bgLayout.elY + blurBleed;
    const xExpr =
      bgOffsetX !== undefined
        ? `calc(${tx}px - (${formatCssOffset(bgOffsetX)}))`
        : `${tx}px`;
    const yExpr =
      bgOffsetY !== undefined
        ? `calc(${ty}px - (${formatCssOffset(bgOffsetY)}))`
        : `${ty}px`;

    bgImgStyle = {
      position: "absolute",
      left: 0,
      top: 0,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      maxWidth: "none",
      maxHeight: "none",
      pointerEvents: "none",
      userSelect: "none",
      transform: `translate3d(${xExpr}, ${yExpr}, 0)`,
      ...(hasLiveBgOffset ? { willChange: "transform" } : {}),
    };
  }

  const resolvedBoxShadow =
    dsCfg.ambient && style?.boxShadow
      ? `${dsCfg.ambient}, ${style.boxShadow}`
      : (dsCfg.ambient ?? style?.boxShadow);

  const primitiveBounds =
    filterBleed > 0 && layers
      ? { x: filterBleed, y: filterBleed, width: layers.w, height: layers.h }
      : undefined;

  return (
    <div
      ref={setContainerRef}
      className={className || undefined}
      style={{
        position: "relative",
        ...(hasCustomBg ? { isolation: "isolate" } : {}),
        ...style,
        ...(radius !== undefined ? { borderRadius: `${radius}px` } : {}),
        ...(resolvedBoxShadow ? { boxShadow: resolvedBoxShadow } : {}),
      }}
      {...props}
    >
      {useSvgPipeline && layers && hasAnySvgFilter && (
        <svg width="0" height="0" style={SVG_STYLE} aria-hidden="true">
          <defs>
            {/* Main Glass Filter (displacement, dispersion, frost, and fused darken) */}
            {needsMainSvgFilter && (
              <filter
                key={activeFilterId}
                id={activeFilterId}
                x="0"
                y="0"
                width={layers.w + filterBleed * 2}
                height={layers.h + filterBleed * 2}
                filterUnits="userSpaceOnUse"
                primitiveUnits="userSpaceOnUse"
                colorInterpolationFilters="sRGB"
              >
                {needsRuntimeBlur && (
                  <feGaussianBlur
                    in="SourceGraphic"
                    stdDeviation={stdDev}
                    edgeMode="duplicate"
                    result="blurred"
                  />
                )}

                {hasDisplacementPass && (
                  <>
                    <feImage
                      x={filterBleed}
                      y={filterBleed}
                      width={layers.w}
                      height={layers.h}
                      href={layers.displacementUrl}
                      preserveAspectRatio="none"
                      result="dispMap"
                    />
                    {hasDispersion ? (
                      <>
                        {hasRedDisplacement && (
                          <feDisplacementMap
                            {...primitiveBounds}
                            in={blurResult}
                            in2="dispMap"
                            scale={scaleR}
                            xChannelSelector="R"
                            yChannelSelector="G"
                            result="dispR"
                          />
                        )}
                        <feColorMatrix
                          {...primitiveBounds}
                          in={hasRedDisplacement ? "dispR" : blurResult}
                          type="matrix"
                          values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                          result="r"
                        />
                        <feDisplacementMap
                          {...primitiveBounds}
                          in={blurResult}
                          in2="dispMap"
                          scale={scaleG}
                          xChannelSelector="R"
                          yChannelSelector="G"
                          result="dispG"
                        />
                        <feColorMatrix
                          {...primitiveBounds}
                          in="dispG"
                          type="matrix"
                          values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                          result="g"
                        />
                        <feDisplacementMap
                          {...primitiveBounds}
                          in={blurResult}
                          in2="dispMap"
                          scale={scaleB}
                          xChannelSelector="R"
                          yChannelSelector="G"
                          result="dispB"
                        />
                        <feColorMatrix
                          {...primitiveBounds}
                          in="dispB"
                          type="matrix"
                          values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                          result="b"
                        />
                        <feBlend
                          {...primitiveBounds}
                          in="r"
                          in2="g"
                          mode="screen"
                          result="rg"
                        />
                        <feBlend
                          {...primitiveBounds}
                          in="rg"
                          in2="b"
                          mode="screen"
                          result="rgb"
                        />
                      </>
                    ) : (
                      <feDisplacementMap
                        {...primitiveBounds}
                        in={blurResult}
                        in2="dispMap"
                        scale={scaleG}
                        xChannelSelector="R"
                        yChannelSelector="G"
                        result="disp"
                      />
                    )}
                  </>
                )}

                {fuseDarkenIntoMainSvg && (
                  <>
                    <feImage
                      x={filterBleed}
                      y={filterBleed}
                      width={layers.w}
                      height={layers.h}
                      href={layers.darkenUrl}
                      preserveAspectRatio="none"
                      result="darkMap"
                    />
                    <feComposite
                      {...primitiveBounds}
                      in={occludesBackdrop ? "SourceGraphic" : dispResult}
                      in2="darkMap"
                      operator="arithmetic"
                      k1="0"
                      k2="1"
                      k3="1"
                      k4="-1"
                      result="darkened"
                    />
                  </>
                )}
              </filter>
            )}

            {/* Standalone Plus-Darker Filter (used on CSS fast-blur backdrop path when native CSS plus-darker is unsupported) */}
            {needsStandaloneDarkenSvg && (
              <filter
                key={darkenFilterId}
                id={darkenFilterId}
                x="0"
                y="0"
                width={layers.w}
                height={layers.h}
                filterUnits="userSpaceOnUse"
                primitiveUnits="userSpaceOnUse"
                colorInterpolationFilters="sRGB"
              >
                <feImage
                  x="0"
                  y="0"
                  width={layers.w}
                  height={layers.h}
                  href={layers.darkenUrl}
                  preserveAspectRatio="none"
                  result="darkMap"
                />
                <feComposite
                  in="SourceGraphic"
                  in2="darkMap"
                  operator="arithmetic"
                  k1="0"
                  k2="1"
                  k3="1"
                  k4="-1"
                />
              </filter>
            )}

            {needsDsRingSvg && (
              <PlusDarkerFilter id={dsRingFilterId} r={dsCfg.ring.intensity} />
            )}

            {needsTintSvg && (
              <PlusDarkerFilter
                id={tintFilterId}
                r={tintSubR}
                g={tintSubG}
                b={tintSubB}
              />
            )}
          </defs>
        </svg>
      )}

      {/* 0A. Outer Drop Shadow Ring */}
      {layers && dsCfg.ring.enabled && (
        <div
          style={getOuterRingStyle(
            layers.radius,
            dsCfg.ring.widthPx,
            dsCfg.ring.intensity,
            dsRingFilterId,
            useCssPlusDarker,
            useSvgBackdrop,
          )}
        />
      )}

      {/* 0B. Solid Backing (Tinted variant: 100% white behind the glass) */}
      {resolvedBackingColor && !hasOpaqueFill && (
        <div
          style={{
            ...LAYER_BASE_STYLE,
            backgroundColor: resolvedBackingColor,
          }}
        />
      )}

      {/* 1. Internal Background Layer (when `background` prop is provided) */}
      {hasCustomBg && bgMedia && bgImgStyle && (
        <div style={{ ...LAYER_BASE_STYLE, overflow: "hidden" }}>
          <div
            style={{
              position: "absolute",
              inset: `-${blurBleed}px`,
              overflow: "hidden",
              ...(internalBgFilter
                ? {
                    filter: internalBgFilter,
                    WebkitFilter: internalBgFilter,
                  }
                : {}),
            }}
          >
            <img
              src={bgRenderUrl}
              alt=""
              aria-hidden="true"
              draggable={false}
              style={bgImgStyle}
            />
          </div>
        </div>
      )}

      {/* 1. Glass Backdrop (SVG displacement + blur, or fast native CSS blur) */}
      {glassBackdrop && (
        <div
          style={{
            ...LAYER_BASE_STYLE,
            overflow: "hidden",
            backdropFilter: glassBackdrop,
            WebkitBackdropFilter: glassBackdrop,
          }}
        />
      )}

      {/* 1A. Top Darkening + Inner Shadow 3 (detached from blur/displacement) */}
      {layers && hasDarkenLayer && !fuseDarkenIntoMainSvg && (
        <div
          style={
            useSvgDarken && !hasCustomBg
              ? {
                  ...LAYER_BASE_STYLE,
                  overflow: "hidden",
                  backdropFilter: `url(#${darkenFilterId})`,
                  WebkitBackdropFilter: `url(#${darkenFilterId})`,
                }
              : {
                  ...LAYER_BG_STYLE,
                  backgroundImage: `url(${layers.darkenUrl})`,
                  mixBlendMode: fallbackDarkBlend,
                }
          }
        />
      )}

      {/* 1B. Tinted Variant Fill (100% Tint Color, Plus Darker) */}
      {tintHex && (
        <div
          style={{
            ...LAYER_BASE_STYLE,
            ...(useCssPlusDarker
              ? {
                  backgroundColor: `rgb(${tintR}, ${tintG}, ${tintB})`,
                  mixBlendMode: "plus-darker",
                }
              : useSvgBackdrop
                ? {
                    backdropFilter: `url(#${tintFilterId})`,
                    WebkitBackdropFilter: `url(#${tintFilterId})`,
                  }
                : {
                    backgroundColor: tintHex,
                    mixBlendMode: "multiply",
                  }),
          }}
        />
      )}

      {/* 1C. Glass Body Fills (rendered bottom-to-top) */}
      {fills.map((fill, index) => (
        <div
          key={index}
          style={{
            ...LAYER_BASE_STYLE,
            backgroundColor: fill.color,
            mixBlendMode: fill.blendMode ?? "normal",
          }}
        />
      ))}

      {/* 1D. Container Gradient */}
      {gradientCfg.enabled && gradientCfg.backgroundImage && (
        <div
          style={{
            ...LAYER_BASE_STYLE,
            backgroundImage: gradientCfg.backgroundImage,
            mixBlendMode: gradientCfg.blendMode ?? "normal",
          }}
        />
      )}

      {/* 2. Additive Brightening + Inner Shadows 1 & 2 (mixBlendMode: "plus-lighter") */}
      {hasBrightenLayer && layers && (
        <div
          style={{
            ...LAYER_BG_STYLE,
            mixBlendMode: "plus-lighter",
            backgroundImage: `url(${layers.brightenUrl})`,
          }}
        />
      )}

      {/* 3. Pre-Clipped Surface-Normal Specular Rim */}
      {hasRimLayer && layers && (
        <div
          style={{
            ...LAYER_BG_STYLE,
            backgroundImage: `url(${layers.rimUrl})`,
          }}
        />
      )}

      {/* Content Slot */}
      <div
        className={contentClassName || undefined}
        style={
          contentStyle
            ? { ...CONTENT_SLOT_STYLE, ...contentStyle }
            : CONTENT_SLOT_STYLE
        }
      >
        {children}
      </div>
    </div>
  );
});
