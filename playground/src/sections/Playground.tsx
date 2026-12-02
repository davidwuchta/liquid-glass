"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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

import ImgHomeBg from "@/assets/images/img-home-bg-06.jpg";

type BackgroundId = "photo" | "grid" | "darkStrips" | "lightStrips" | "custom";
type ShapeId = "card" | "pill" | "circle" | "widget";
type GradientBlendMode =
  | "normal"
  | "plus-lighter"
  | "screen"
  | "soft-light"
  | "overlay";

const SHAPES: Record<
  ShapeId,
  { label: string; className: string; defaultRadius: number }
> = {
  card: { label: "Card", className: "w-72 h-44", defaultRadius: 32 },
  pill: { label: "Pill", className: "w-56 h-16", defaultRadius: 999 },
  circle: { label: "Circle", className: "w-44 h-44", defaultRadius: 999 },
  widget: { label: "Widget", className: "w-96 h-52", defaultRadius: 36 },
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
  shape: ShapeId;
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
  shape: "card",
  radius: 32,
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
      <div className="mb-1.5 flex items-center justify-between text-xs">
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

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="grid grid-flow-col auto-cols-fr gap-1 rounded-full border border-border bg-background p-1">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`cursor-pointer rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors ${
              active
                ? "bg-white text-background"
                : "text-text-muted hover:text-white"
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
  const [bg, setBg] = useState<BackgroundId>("photo");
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
    setState((prev) => ({
      ...prev,
      shape: nextShape,
      radius: SHAPES[nextShape].defaultRadius,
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

    lines.push(`  className="${SHAPES[state.shape].className}"`);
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

  const activeShape = SHAPES[state.shape];
  const isLightContent = state.theme === "light" && state.variant !== "tinted";

  return (
    <section id="playground" className="w-full scroll-mt-20 pt-16 pb-16">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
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
            {bg === "photo" && (
              <Image
                src={ImgHomeBg}
                alt="Playground background"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 66vw"
                className="pointer-events-none select-none object-cover"
              />
            )}

            {bg === "custom" && customBgUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={customBgUrl}
                alt="Custom uploaded background"
                className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
              />
            )}

            {bg === "grid" && (
              <div
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-background select-none"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, rgba(255,255,255,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.14) 1px, transparent 1px)",
                  backgroundSize: "32px 32px",
                }}
              >
                <p className="text-center text-7xl font-black tracking-tighter text-white/90">
                  LIQUID
                  <br />
                  GLASS
                </p>
              </div>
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
                fills={false}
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
                className={activeShape.className}
                contentClassName={`flex flex-col items-center justify-center px-6 text-center ${
                  isLightContent ? "text-black" : "text-white"
                }`}
              >
                <span className="text-lg font-semibold tracking-tight">
                  Liquid Glass
                </span>
                {state.shape !== "pill" && (
                  <span
                    className={`mt-1 text-xs ${
                      isLightContent ? "text-black/65" : "text-white/70"
                    }`}
                  >
                    Drag to inspect refraction
                  </span>
                )}
              </LiquidGlass>
            </Draggable>

            {/* Top-left: Shape Selector */}
            <div className="absolute top-4 left-4 z-20 flex items-center gap-1 rounded-full border border-border bg-background/75 p-1 backdrop-blur-md">
              {(Object.keys(SHAPES) as ShapeId[]).map((shapeKey) => (
                <button
                  key={shapeKey}
                  type="button"
                  onClick={() => handleShapeChange(shapeKey)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    state.shape === shapeKey
                      ? "bg-white text-background"
                      : "text-neutral-300 hover:text-white"
                  }`}
                >
                  {SHAPES[shapeKey].label}
                </button>
              ))}
            </div>

            {/* Top-right: Reset Position */}
            <button
              type="button"
              onClick={() => setResetDragSignal((n) => n + 1)}
              className="absolute top-4 right-4 z-20 cursor-pointer rounded-full border border-border bg-background/75 px-3 py-1.5 text-xs font-medium text-neutral-300 backdrop-blur-md transition-colors hover:bg-cell hover:text-white"
            >
              Center
            </button>

            {/* Bottom-center: Background Switcher */}
            <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-full border border-border bg-background/75 p-1 backdrop-blur-md">
              {(
                [
                  { id: "photo", label: "Photo" },
                  { id: "grid", label: "Refraction Grid" },
                  { id: "darkStrips", label: "Dark Strips" },
                  { id: "lightStrips", label: "Light Strips" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setBg(item.id)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    bg === item.id
                      ? "bg-white text-background"
                      : "text-neutral-300 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  bg === "custom"
                    ? "bg-white text-background"
                    : "text-neutral-300 hover:text-white"
                }`}
              >
                Upload Image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleCustomImage}
                className="hidden"
              />
            </div>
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
              Preset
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

          {/* Optical Controls */}
          <div className="space-y-3.5">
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
            <Slider
              label="Radius"
              value={Math.min(state.radius, 120)}
              min={0}
              max={120}
              unit="px"
              onChange={(v) => update("radius", v)}
            />
          </div>

          <hr className="border-border" />

          {/* Lighting Controls */}
          <div className="space-y-3.5">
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
          <div className="space-y-3.5">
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
              <div className="space-y-3.5 pt-1">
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
