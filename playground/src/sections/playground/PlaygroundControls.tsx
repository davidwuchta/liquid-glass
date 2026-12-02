"use client";

import {
  GLASS_TINT_PRESETS,
  type GlassTheme,
  type GlassTintColor,
  type GlassVariant,
} from "@davidwuchta/liquid-glass";
import { Segmented } from "@/components/Segmented";
import { Slider } from "@/components/Slider";
import {
  GRADIENT_BLEND_MODES,
  THEME_OPTIONS,
  TINT_PRESET_KEYS,
  VARIANT_OPTIONS,
  type GradientBlendMode,
  type PlaygroundState,
} from "./config";

interface PlaygroundControlsProps {
  state: PlaygroundState;
  onUpdate: <K extends keyof PlaygroundState>(
    key: K,
    value: PlaygroundState[K],
  ) => void;
  onVariantChange: (variant: GlassVariant) => void;
}

export function PlaygroundControls({
  state,
  onUpdate,
  onVariantChange,
}: PlaygroundControlsProps) {
  const maxRadius = Math.floor(Math.min(state.width, state.height) / 2);

  return (
    <aside className="flex flex-col gap-6 rounded-3xl border border-border bg-cell p-5 lg:col-span-4">
      {/* Preset Controls */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold tracking-wider text-text-muted uppercase">
          Presets
        </h3>
        <Segmented<GlassTheme>
          value={state.theme}
          onChange={(v) => onUpdate("theme", v)}
          options={THEME_OPTIONS}
        />
        <Segmented<GlassVariant>
          value={state.variant}
          onChange={onVariantChange}
          options={VARIANT_OPTIONS}
        />

        {state.variant !== "tinted" && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-neutral-300">Preset Fills</span>
            <button
              type="button"
              onClick={() => onUpdate("fillsEnabled", !state.fillsEnabled)}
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
              <span className="font-mono text-text-muted">{state.tint}</span>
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
                    onClick={() => onUpdate("tint", presetKey)}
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
                  onChange={(e) => onUpdate("tint", e.target.value)}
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
          onChange={(v) => onUpdate("width", v)}
        />
        <Slider
          label="Height"
          value={state.height}
          min={64}
          max={420}
          step={4}
          unit="px"
          onChange={(v) => onUpdate("height", v)}
        />
        <Slider
          label="Radius"
          value={Math.min(state.radius, maxRadius)}
          min={0}
          max={maxRadius}
          unit="px"
          onChange={(v) => onUpdate("radius", v)}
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
          onChange={(v) => onUpdate("refraction", v)}
        />
        <Slider
          label="Depth"
          value={state.depth}
          min={4}
          max={64}
          unit="px"
          onChange={(v) => onUpdate("depth", v)}
        />
        <Slider
          label="Dispersion"
          value={state.dispersion}
          min={0}
          max={100}
          onChange={(v) => onUpdate("dispersion", v)}
        />
        <Slider
          label="Frost"
          value={state.frost}
          min={0}
          max={90}
          onChange={(v) => onUpdate("frost", v)}
        />
        <Slider
          label="Splay"
          value={state.splay}
          min={0}
          max={100}
          onChange={(v) => onUpdate("splay", v)}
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
          onChange={(v) => onUpdate("lightAngle", v)}
        />
        <Slider
          label="Light Opacity"
          value={state.lightOpacity}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => onUpdate("lightOpacity", v)}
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
            onClick={() => onUpdate("gradientEnabled", !state.gradientEnabled)}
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
                    onUpdate("gradientColor", e.target.value.toUpperCase())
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
              onChange={(v) => onUpdate("gradientOpacity", v)}
            />
            <Slider
              label="Angle"
              value={state.gradientAngle}
              min={0}
              max={360}
              unit="°"
              onChange={(v) => onUpdate("gradientAngle", v)}
            />
            <Slider
              label="Fade End"
              value={state.gradientEnd}
              min={10}
              max={100}
              unit="%"
              onChange={(v) => onUpdate("gradientEnd", v)}
            />
            <label className="block">
              <span className="mb-1.5 block text-xs text-neutral-300">
                Blend Mode
              </span>
              <select
                value={state.gradientBlendMode}
                onChange={(e) =>
                  onUpdate(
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
  );
}
