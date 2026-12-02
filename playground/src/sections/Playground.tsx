"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import {
  GLASS_CONFIG,
  GLASS_TINT_PRESETS,
  LiquidGlass,
  type GlassTheme,
  type GlassTintColor,
  type GlassVariant,
} from "@davidwuchta/liquid-glass";
import { Draggable } from "@/components/Draggable";

import ImgBg01 from "@/assets/images/img-bg-01.webp";
import ImgBg02 from "@/assets/images/img-bg-08.webp";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const PLAYGROUND_IMAGES = {
  photo01: ImgBg01,
  photo02: ImgBg02,
};

type BackgroundId =
  | "photo01"
  | "photo02"
  | "grid"
  | "checkerboard"
  | "darkStrips"
  | "lightStrips"
  | "custom";
type ShapeId = "widget" | "pill";
type GradientBlendMode =
  | "normal"
  | "plus-lighter"
  | "screen"
  | "soft-light"
  | "overlay";

const SHAPES: Record<
  ShapeId,
  { label: string; width: number; height: number; defaultRadius: number }
> = {
  widget: { label: "Widget", width: 256, height: 256, defaultRadius: 64 },
  pill: { label: "Pill", width: 192, height: 96, defaultRadius: 1000 },
};

const TINT_PRESET_KEYS = Object.keys(GLASS_TINT_PRESETS) as GlassTintColor[];

const GRADIENT_BLEND_MODES: GradientBlendMode[] = [
  "normal",
  "plus-lighter",
  "screen",
  "soft-light",
  "overlay",
];

interface PlaygroundState {
  theme: GlassTheme;
  variant: GlassVariant;
  tint: string;
  fillsEnabled: boolean;
  shape: ShapeId;
  width: number;
  height: number;
  radius: number;
  refraction: number;
  depth: number;
  dispersion: number;
  frost: number;
  splay: number;
  lightAngle: number;
  lightOpacity: number;
  gradientEnabled: boolean;
  gradientColor: string;
  gradientOpacity: number;
  gradientAngle: number;
  gradientEnd: number;
  gradientBlendMode: GradientBlendMode;
}

const INITIAL_STATE: PlaygroundState = {
  theme: "dark",
  variant: "clear",
  tint: "blue",
  fillsEnabled: false,
  shape: "widget",
  width: SHAPES.widget.width,
  height: SHAPES.widget.height,
  radius: SHAPES.widget.defaultRadius,
  refraction: GLASS_CONFIG.defaults.refraction,
  depth: GLASS_CONFIG.defaults.depth,
  dispersion: GLASS_CONFIG.defaults.dispersion,
  frost: GLASS_CONFIG.defaults.frost,
  splay: GLASS_CONFIG.defaults.splay,
  lightAngle: GLASS_CONFIG.defaults.lightAngle,
  lightOpacity: GLASS_CONFIG.defaults.lightOpacity,
  gradientEnabled: false,
  gradientColor: "#FFFFFF",
  gradientOpacity: 0.1,
  gradientAngle: 0,
  gradientEnd: 75,
  gradientBlendMode: "plus-lighter",
};

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <div className="flex items-center justify-between text-xs mb-px">
        <span className="text-neutral-300">{label}</span>
        <span className="font-mono text-text-muted">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-dark-grey accent-white"
      />
    </label>
  );
}

interface PillRect {
  left: number;
  right: number;
  animate: boolean;
}

interface HoverPillRect extends PillRect {
  visible: boolean;
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  layout = "equal",
  className = "",
  inactiveClassName = "text-text-muted hover:text-white",
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  layout?: "equal" | "fit";
  className?: string;
  inactiveClassName?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef(new Map<T, HTMLButtonElement>());
  const [activePill, setActivePill] = useState<PillRect | null>(null);
  const [hoverPill, setHoverPill] = useState<HoverPillRect>({
    left: 0,
    right: 0,
    visible: false,
    animate: false,
  });

  const measureButton = useCallback((btn: HTMLButtonElement) => {
    const container = containerRef.current;
    if (!container) return null;
    const cRect = container.getBoundingClientRect();
    const bRect = btn.getBoundingClientRect();
    const left =
      bRect.left - (cRect.left + container.clientLeft) + container.scrollLeft;
    const right = Math.max(0, container.clientWidth - left - bRect.width);
    return { left, right };
  }, []);

  const measureActive = useCallback(
    (animate: boolean) => {
      const btn = buttonRefs.current.get(value);
      if (!btn) return;
      const rect = measureButton(btn);
      if (!rect) return;
      setActivePill((prev) => {
        if (
          prev &&
          Math.abs(prev.left - rect.left) < 0.25 &&
          Math.abs(prev.right - rect.right) < 0.25
        ) {
          return prev;
        }
        return { ...rect, animate: animate && prev !== null };
      });
    },
    [value, measureButton],
  );

  useIsomorphicLayoutEffect(() => {
    measureActive(true);
  }, [measureActive, options]);

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => measureActive(false));
    observer.observe(container);
    return () => observer.disconnect();
  }, [measureActive]);

  const handleOptionHover = (optValue: T) => {
    const btn = buttonRefs.current.get(optValue);
    if (!btn) return;
    const rect = measureButton(btn);
    if (!rect) return;
    setHoverPill((prev) => ({
      ...rect,
      visible: true,
      animate: prev.visible,
    }));
  };

  const handleMouseLeave = () => {
    setHoverPill((prev) =>
      prev.visible ? { ...prev, visible: false, animate: false } : prev,
    );
  };

  const layoutClass =
    layout === "equal"
      ? "grid grid-flow-col auto-cols-fr"
      : "flex flex-nowrap items-center";

  const positionClass = /\b(absolute|fixed|sticky)\b/.test(className)
    ? ""
    : "relative";

  return (
    <div
      ref={containerRef}
      onMouseLeave={handleMouseLeave}
      className={`${positionClass} gap-1 rounded-full border border-border bg-background/75 p-1 ${layoutClass} ${className}`}
    >
      {/* Hover Pill (grey, slides between options while hovering) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-1 inset-x-0 z-0 bg-dark-grey will-change-[clip-path,opacity] ${
          hoverPill.animate
            ? "transition-[clip-path,opacity] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
            : "transition-opacity duration-150"
        } ${hoverPill.visible ? "opacity-100" : "opacity-0"}`}
        style={{
          clipPath: `inset(0px ${hoverPill.right}px 0px ${hoverPill.left}px round 9999px)`,
        }}
      />

      {/* Active Pill (white, slides on selection) */}
      {activePill && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-1 inset-x-0 z-10 bg-white will-change-[clip-path] ${
            activePill.animate
              ? "transition-[clip-path] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              : ""
          }`}
          style={{
            clipPath: `inset(0px ${activePill.right}px 0px ${activePill.left}px round 9999px)`,
          }}
        />
      )}

      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) buttonRefs.current.set(opt.value, el);
              else buttonRefs.current.delete(opt.value);
            }}
            type="button"
            onMouseEnter={() => handleOptionHover(opt.value)}
            onFocus={() => handleOptionHover(opt.value)}
            onClick={() => onChange(opt.value)}
            className={`relative z-20 shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150 ${
              active ? "text-background" : inactiveClassName
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function Playground() {
  const [state, setState] = useState<PlaygroundState>(INITIAL_STATE);
  const [bg, setBg] = useState<BackgroundId>("photo01");
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);
  const [resetDragSignal, setResetDragSignal] = useState(0);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (customBgUrl) URL.revokeObjectURL(customBgUrl);
    };
  }, [customBgUrl]);

  const update = <K extends keyof PlaygroundState>(
    key: K,
    value: PlaygroundState[K],
  ) => {
    setState((prev) => ({ ...prev, [key]: value }));
  };

  const handleVariantChange = (nextVariant: GlassVariant) => {
    setState((prev) => ({
      ...prev,
      variant: nextVariant,
      frost: nextVariant === "opaque" ? 16 : 6,
    }));
  };

  const handleShapeChange = (nextShape: ShapeId) => {
    const preset = SHAPES[nextShape];
    setState((prev) => ({
      ...prev,
      shape: nextShape,
      width: preset.width,
      height: preset.height,
      radius: preset.defaultRadius,
    }));
  };

  const handleCustomImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const nextUrl = URL.createObjectURL(file);
    setCustomBgUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
    setBg("custom");
  };

  const handleReset = () => {
    setState(INITIAL_STATE);
    setResetDragSignal((n) => n + 1);
  };

  const jsxSnippet = useMemo(() => {
    const d = GLASS_CONFIG.defaults;
    const defaultFrost = state.variant === "opaque" ? 16 : d.frost;
    const lines: string[] = ["<LiquidGlass"];

    lines.push(`  style={{ width: ${state.width}, height: ${state.height} }}`);
    if (state.theme !== d.theme) lines.push(`  theme="${state.theme}"`);
    if (state.variant !== d.variant) lines.push(`  variant="${state.variant}"`);
    if (state.variant === "tinted" && state.tint !== d.tint) {
      lines.push(`  tint="${state.tint}"`);
    }
    lines.push(`  radius={${state.radius}}`);
    if (state.refraction !== d.refraction) {
      lines.push(`  refraction={${state.refraction}}`);
    }
    if (state.depth !== d.depth) lines.push(`  depth={${state.depth}}`);
    if (state.dispersion !== d.dispersion) {
      lines.push(`  dispersion={${state.dispersion}}`);
    }
    if (state.frost !== defaultFrost) lines.push(`  frost={${state.frost}}`);
    if (state.splay !== d.splay) lines.push(`  splay={${state.splay}}`);
    if (state.lightAngle !== d.lightAngle) {
      lines.push(`  lightAngle={${state.lightAngle}}`);
    }
    if (state.lightOpacity !== d.lightOpacity) {
      lines.push(`  lightOpacity={${state.lightOpacity}}`);
    }
    if (state.variant !== "tinted" && !state.fillsEnabled) {
      lines.push("  fills={false}");
    }
    if (state.gradientEnabled) {
      lines.push("  gradient={{");
      lines.push(`    color: "${state.gradientColor}",`);
      lines.push(`    opacity: ${state.gradientOpacity},`);
      if (state.gradientAngle !== 0) {
        lines.push(`    angle: ${state.gradientAngle},`);
      }
      lines.push(`    end: ${state.gradientEnd},`);
      lines.push(`    blendMode: "${state.gradientBlendMode}",`);
      lines.push("  }}");
    }
    lines.push("/>");
    return lines.join("\n");
  }, [state]);

  const handleCopyJsx = async () => {
    try {
      await navigator.clipboard.writeText(jsxSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const isLightContent = state.theme === "light" && state.variant !== "tinted";
  const maxRadius = Math.floor(Math.min(state.width, state.height) / 2);

  return (
    <section id="playground" className="w-full scroll-mt-10 pt-16 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-4 ">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Interactive Playground
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Tune optical props, lighting, and gradients in real time, then copy
            the generated JSX.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyJsx}
            className="cursor-pointer rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-background transition-colors hover:bg-neutral-200"
          >
            {copied ? "Copied JSX" : "Copy JSX"}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="cursor-pointer rounded-full border border-border bg-cell px-4 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:bg-dark-grey hover:text-white"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Live Interactive Canvas */}
        <div className="flex flex-col gap-4 lg:col-span-8">
          <div className="relative flex min-h-140 w-full items-center justify-center overflow-hidden rounded-3xl border border-border bg-background">
            {/* Background Layer (direct sibling of Draggable/LiquidGlass for un-isolated blending) */}
            {(bg === "photo01" || bg === "photo02") && (
              <Image
                src={PLAYGROUND_IMAGES[bg]}
                alt={
                  bg === "photo01"
                    ? "Playground background 01"
                    : "Playground background 02"
                }
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 66vw"
                className="pointer-events-none select-none object-cover"
              />
            )}

            {bg === "grid" && (
              <div
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-background select-none"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, rgb(128,128,128) 1px, transparent 1px), linear-gradient(to bottom, rgb(128,128,128) 1px, transparent 1px)",
                  backgroundSize: "36px 36px",
                  backgroundPosition: "center",
                }}
              ></div>
            )}

            {bg === "checkerboard" && (
              <div
                className="pointer-events-none absolute inset-0 select-none"
                style={{
                  backgroundColor: "#1a1a1a",
                  backgroundImage:
                    "repeating-conic-gradient(#e5e5e5 0% 25%, #1a1a1a 0% 50%)",
                  backgroundSize: "48px 48px",
                  backgroundPosition: "center",
                }}
              />
            )}

            {bg === "darkStrips" && (
              <div className="pointer-events-none absolute inset-0 flex bg-black select-none">
                <div className="flex-1 bg-white/60" />
                <div className="flex-1 bg-white/50" />
                <div className="flex-1 bg-white/40" />
                <div className="flex-1 bg-white/30" />
                <div className="flex-1 bg-white/20" />
                <div className="flex-1 bg-white/10" />
                <div className="flex-1 bg-black" />
              </div>
            )}

            {bg === "lightStrips" && (
              <div className="pointer-events-none absolute inset-0 flex bg-white select-none">
                <div className="flex-1 bg-black/60" />
                <div className="flex-1 bg-black/50" />
                <div className="flex-1 bg-black/40" />
                <div className="flex-1 bg-black/30" />
                <div className="flex-1 bg-black/20" />
                <div className="flex-1 bg-black/10" />
                <div className="flex-1 bg-white" />
              </div>
            )}

            {bg === "custom" && customBgUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={customBgUrl}
                alt="Custom uploaded background"
                className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
              />
            )}

            {/* Draggable LiquidGlass Specimen */}
            <Draggable resetSignal={resetDragSignal}>
              <LiquidGlass
                theme={state.theme}
                variant={state.variant}
                tint={state.variant === "tinted" ? state.tint : undefined}
                radius={state.radius}
                refraction={state.refraction}
                depth={state.depth}
                dispersion={state.dispersion}
                frost={state.frost}
                splay={state.splay}
                lightAngle={state.lightAngle}
                lightOpacity={state.lightOpacity}
                fills={state.fillsEnabled ? undefined : false}
                gradient={
                  state.gradientEnabled
                    ? {
                        color: state.gradientColor,
                        opacity: state.gradientOpacity,
                        angle: state.gradientAngle,
                        start: 0,
                        end: state.gradientEnd,
                        blendMode: state.gradientBlendMode,
                      }
                    : false
                }
                style={{ width: state.width, height: state.height }}
                contentClassName={`flex flex-col items-center justify-center px-6 text-center ${
                  isLightContent ? "text-black" : "text-white"
                }`}
              />
            </Draggable>

            {/* Top-left: Shape Selector */}
            <Segmented<ShapeId>
              layout="fit"
              value={state.shape}
              onChange={handleShapeChange}
              options={(Object.keys(SHAPES) as ShapeId[]).map((shapeKey) => ({
                value: shapeKey,
                label: SHAPES[shapeKey].label,
              }))}
              className="absolute top-2 left-2 z-20 backdrop-blur-md"
              inactiveClassName="text-neutral-300 hover:text-white"
            />

            {/* Top-right: Reset Position */}
            <button
              type="button"
              onClick={() => setResetDragSignal((n) => n + 1)}
              className="absolute top-2 right-2 z-20 cursor-pointer rounded-full border border-border bg-background/75 px-3 py-1.5 text-xs font-medium text-neutral-300 backdrop-blur-md transition-colors hover:bg-cell hover:text-white"
            >
              Center
            </button>

            {/* Bottom-center: Background Switcher */}
            <Segmented<BackgroundId>
              layout="fit"
              value={bg}
              onChange={(nextBg) => {
                if (nextBg === "custom") {
                  fileInputRef.current?.click();
                  return;
                }
                setBg(nextBg);
              }}
              options={[
                { value: "photo01", label: "Photo 01" },
                { value: "photo02", label: "Photo 02" },
                { value: "grid", label: "Grid" },
                { value: "checkerboard", label: "Checkerboard" },
                { value: "darkStrips", label: "Dark Strips" },
                { value: "lightStrips", label: "Light Strips" },
                { value: "custom", label: "Upload Image" },
              ]}
              className="absolute bottom-2 left-1/2 z-20 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 overflow-x-auto backdrop-blur-md"
              inactiveClassName="text-neutral-300 hover:text-white"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleCustomImage}
              className="hidden"
            />
          </div>

          {/* Generated JSX Preview */}
          <pre className="overflow-x-auto rounded-3xl border border-border bg-cell p-4 font-mono text-xs leading-relaxed text-neutral-300">
            <code>{jsxSnippet}</code>
          </pre>
        </div>

        {/* Right: Controls Panel */}
        <aside className="flex flex-col gap-6 rounded-3xl border border-border bg-cell p-5 lg:col-span-4">
          {/* Preset Controls */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-text-muted uppercase">
              Presets
            </h3>
            <Segmented<GlassTheme>
              value={state.theme}
              onChange={(v) => update("theme", v)}
              options={[
                { value: "dark", label: "Dark" },
                { value: "light", label: "Light" },
              ]}
            />
            <Segmented<GlassVariant>
              value={state.variant}
              onChange={handleVariantChange}
              options={[
                { value: "clear", label: "Clear" },
                { value: "opaque", label: "Opaque" },
                { value: "tinted", label: "Tinted" },
              ]}
            />

            {state.variant !== "tinted" && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-neutral-300">Preset Fills</span>
                <button
                  type="button"
                  onClick={() => update("fillsEnabled", !state.fillsEnabled)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    state.fillsEnabled
                      ? "bg-white text-background"
                      : "border border-border bg-dark-grey text-text-muted hover:text-white"
                  }`}
                >
                  {state.fillsEnabled ? "Enabled" : "Off"}
                </button>
              </div>
            )}

            {state.variant === "tinted" && (
              <div className="pt-1">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-neutral-300">Tint Color</span>
                  <span className="font-mono text-text-muted">
                    {state.tint}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {TINT_PRESET_KEYS.map((presetKey) => {
                    const hex = GLASS_TINT_PRESETS[presetKey];
                    const active = state.tint === presetKey;
                    return (
                      <button
                        key={presetKey}
                        type="button"
                        title={presetKey}
                        onClick={() => update("tint", presetKey)}
                        className={`h-7 w-7 cursor-pointer rounded-full border-2 transition-transform hover:scale-105 ${
                          active ? "scale-110 border-white" : "border-border"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                  <label
                    title="Custom tint color"
                    className="flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-dark-grey px-2.5 text-[11px] text-neutral-300 hover:text-white"
                  >
                    <input
                      type="color"
                      value={
                        state.tint.startsWith("#")
                          ? state.tint
                          : (GLASS_TINT_PRESETS[state.tint as GlassTintColor] ??
                            "#0088FF")
                      }
                      onChange={(e) => update("tint", e.target.value)}
                      className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                    />
                    Custom
                  </label>
                </div>
              </div>
            )}
          </div>

          <hr className="border-border" />

          {/* Size Controls */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-text-muted uppercase">
              Size
            </h3>
            <Slider
              label="Width"
              value={state.width}
              min={64}
              max={420}
              step={4}
              unit="px"
              onChange={(v) => update("width", v)}
            />
            <Slider
              label="Height"
              value={state.height}
              min={64}
              max={420}
              step={4}
              unit="px"
              onChange={(v) => update("height", v)}
            />
            <Slider
              label="Radius"
              value={Math.min(state.radius, maxRadius)}
              min={0}
              max={maxRadius}
              unit="px"
              onChange={(v) => update("radius", v)}
            />
          </div>

          <hr className="border-border" />

          {/* Optical Controls */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-text-muted uppercase">
              Optics
            </h3>
            <Slider
              label="Refraction"
              value={state.refraction}
              min={0}
              max={100}
              onChange={(v) => update("refraction", v)}
            />
            <Slider
              label="Depth"
              value={state.depth}
              min={4}
              max={64}
              unit="px"
              onChange={(v) => update("depth", v)}
            />
            <Slider
              label="Dispersion"
              value={state.dispersion}
              min={0}
              max={100}
              onChange={(v) => update("dispersion", v)}
            />
            <Slider
              label="Frost"
              value={state.frost}
              min={0}
              max={90}
              onChange={(v) => update("frost", v)}
            />
            <Slider
              label="Splay"
              value={state.splay}
              min={0}
              max={100}
              onChange={(v) => update("splay", v)}
            />
          </div>

          <hr className="border-border" />

          {/* Lighting Controls */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-text-muted uppercase">
              Lighting
            </h3>
            <Slider
              label="Light Angle"
              value={state.lightAngle}
              min={0}
              max={360}
              unit="°"
              onChange={(v) => update("lightAngle", v)}
            />
            <Slider
              label="Light Opacity"
              value={state.lightOpacity}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => update("lightOpacity", v)}
            />
          </div>

          <hr className="border-border" />

          {/* Container Gradient Controls */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wider text-text-muted uppercase">
                Container Gradient
              </h3>
              <button
                type="button"
                onClick={() =>
                  update("gradientEnabled", !state.gradientEnabled)
                }
                className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  state.gradientEnabled
                    ? "bg-white text-background"
                    : "border border-border bg-dark-grey text-text-muted hover:text-white"
                }`}
              >
                {state.gradientEnabled ? "Enabled" : "Off"}
              </button>
            </div>

            {state.gradientEnabled && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-300">Color</span>
                  <label className="flex cursor-pointer items-center gap-2 font-mono text-text-muted">
                    {state.gradientColor}
                    <input
                      type="color"
                      value={state.gradientColor}
                      onChange={(e) =>
                        update("gradientColor", e.target.value.toUpperCase())
                      }
                      className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>
                </div>
                <Slider
                  label="Opacity"
                  value={state.gradientOpacity}
                  min={0}
                  max={0.5}
                  step={0.01}
                  onChange={(v) => update("gradientOpacity", v)}
                />
                <Slider
                  label="Angle"
                  value={state.gradientAngle}
                  min={0}
                  max={360}
                  unit="°"
                  onChange={(v) => update("gradientAngle", v)}
                />
                <Slider
                  label="Fade End"
                  value={state.gradientEnd}
                  min={10}
                  max={100}
                  unit="%"
                  onChange={(v) => update("gradientEnd", v)}
                />
                <label className="block">
                  <span className="mb-1.5 block text-xs text-neutral-300">
                    Blend Mode
                  </span>
                  <select
                    value={state.gradientBlendMode}
                    onChange={(e) =>
                      update(
                        "gradientBlendMode",
                        e.target.value as GradientBlendMode,
                      )
                    }
                    className="w-full cursor-pointer rounded-xl border border-border bg-background px-3 py-2 text-xs text-white outline-none focus:border-text-muted"
                  >
                    {GRADIENT_BLEND_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
