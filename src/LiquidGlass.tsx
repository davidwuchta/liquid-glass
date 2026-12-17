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
    <filter id={id} colorInterpolationFilters="sRGB">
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
  // outside the backdrop-filter bounds (which drops the red channel to black).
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

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const svgBackdrop = detectSvgBackdropSupport();
    const cssPlusDarker = detectCssPlusDarkerSupport();
    // Detached from displacement: use SVG arithmetic plus-darker whenever
    // SVG backdrop filters are supported and native CSS plus-darker is not.
    const svgDarken = svgBackdrop && !cssPlusDarker;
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
        svgBackdrop,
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

  const useSvg = layers?.svgBackdrop ?? false;
  const useCssPlusDarker = layers?.cssPlusDarker ?? false;
  const useSvgDarken = useSvg && !useCssPlusDarker;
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

  // 1. Blur / Displacement pipeline: use fast native CSS blur whenever
  //    edge displacement (refraction) is disabled.
  const useSvgForMain = useSvg && hasDisplacementPass;
  const needsMainSvgFilter = useSvgForMain;

  // 2. Plus-Darker pipeline (detached): fuse into the main SVG filter when
  //    already running one, otherwise apply as its own SVG backdrop pass
  //    (or native CSS plus-darker when supported).
  const fuseDarkenIntoMainSvg = useSvgForMain && useSvgDarken && hasDarkenLayer;
  const needsStandaloneDarkenSvg =
    !fuseDarkenIntoMainSvg && useSvgDarken && hasDarkenLayer;

  // Prefer native CSS plus-darker over extra backdrop-filter SVG readbacks
  const needsDsRingSvg = !useCssPlusDarker && dsCfg.ring.enabled;
  const needsTintSvg = !useCssPlusDarker && Boolean(tintHex);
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
  const stdDev = (resolvedFrost * refCfg.frostStdDevFactor).toFixed(2);

  const activeFilterId = `lg-${cleanId}-v${layers?.version ?? 0}-${occludesBackdrop ? 1 : 0}-${sanitizeIdPart(resolvedRefraction)}-${sanitizeIdPart(resolvedDispersion)}-${sanitizeIdPart(resolvedFrost)}`;
  const darkenFilterId = `lg-darken-${cleanId}-v${layers?.version ?? 0}`;

  // Match SVG feGaussianBlur stdDeviation 1:1 on the Chromium CSS fast path
  const glassBackdrop = useSvgForMain
    ? `url(#${activeFilterId})`
    : occludesBackdrop || !hasFrost
      ? undefined
      : useSvg
        ? `blur(${stdDev}px)`
        : `blur(${resolvedFrost * refCfg.fallbackBlurFactor}px)`;

  const blurResult = hasFrost ? "blurred" : "SourceGraphic";
  const dispResult = hasDisplacementPass
    ? hasDispersion
      ? "rgb"
      : "disp"
    : blurResult;

  const resolvedBoxShadow =
    dsCfg.ambient && style?.boxShadow
      ? `${dsCfg.ambient}, ${style.boxShadow}`
      : (dsCfg.ambient ?? style?.boxShadow);

  return (
    <div
      ref={setContainerRef}
      className={className || undefined}
      style={{
        position: "relative",
        ...style,
        ...(radius !== undefined ? { borderRadius: `${radius}px` } : {}),
        ...(resolvedBoxShadow ? { boxShadow: resolvedBoxShadow } : {}),
      }}
      {...props}
    >
      {useSvg && layers && hasAnySvgFilter && (
        <svg width="0" height="0" style={SVG_STYLE} aria-hidden="true">
          <defs>
            {/* Main Glass Filter (displacement, dispersion, frost, and fused darken) */}
            {needsMainSvgFilter && (
              <filter
                id={activeFilterId}
                x="0"
                y="0"
                width={layers.w}
                height={layers.h}
                filterUnits="userSpaceOnUse"
                primitiveUnits="userSpaceOnUse"
                colorInterpolationFilters="sRGB"
              >
                {!occludesBackdrop && hasFrost && (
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
                      x="0"
                      y="0"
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
                            in={blurResult}
                            in2="dispMap"
                            scale={scaleR}
                            xChannelSelector="R"
                            yChannelSelector="G"
                            result="dispR"
                          />
                        )}
                        <feColorMatrix
                          in={hasRedDisplacement ? "dispR" : blurResult}
                          type="matrix"
                          values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                          result="r"
                        />
                        <feDisplacementMap
                          in={blurResult}
                          in2="dispMap"
                          scale={scaleG}
                          xChannelSelector="R"
                          yChannelSelector="G"
                          result="dispG"
                        />
                        <feColorMatrix
                          in="dispG"
                          type="matrix"
                          values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                          result="g"
                        />
                        <feDisplacementMap
                          in={blurResult}
                          in2="dispMap"
                          scale={scaleB}
                          xChannelSelector="R"
                          yChannelSelector="G"
                          result="dispB"
                        />
                        <feColorMatrix
                          in="dispB"
                          type="matrix"
                          values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                          result="b"
                        />
                        <feBlend in="r" in2="g" mode="screen" result="rg" />
                        <feBlend in="rg" in2="b" mode="screen" result="rgb" />
                      </>
                    ) : (
                      <feDisplacementMap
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
                      x="0"
                      y="0"
                      width={layers.w}
                      height={layers.h}
                      href={layers.darkenUrl}
                      preserveAspectRatio="none"
                      result="darkMap"
                    />
                    <feComposite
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

            {/* Standalone Plus-Darker Filter (used on CSS fast-blur path when native CSS plus-darker is unsupported) */}
            {needsStandaloneDarkenSvg && (
              <filter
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
            useSvg,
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
            useSvgDarken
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
              : useSvg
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
