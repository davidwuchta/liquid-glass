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
import { ColorPicker } from "@/components/ColorPicker";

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
        <h3 className="text-xs font-bold tracking-wider text-text-muted uppercase border-b border-border pb-1">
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

        {/* Fills */}
        {state.variant !== "tinted" && (
          <div className="space-y-3">
            <div className="flex flex-col gap-3">
              <h3 className="text-xs font-bold tracking-wider text-text-muted uppercase border-b border-border pb-1">
                Fills
              </h3>
              <button
                type="button"
                onClick={() => onUpdate("fillsEnabled", !state.fillsEnabled)}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  state.fillsEnabled
                    ? "border border-white bg-white text-background"
                    : "border border-border bg-background/75 text-text-muted hover:text-white hover:bg-dark-grey"
                }`}
              >
                {state.fillsEnabled ? "Enabled" : "Off"}
              </button>
            </div>
          </div>
        )}

        {state.variant === "tinted" &&
          (() => {
            const isCustomTint = !(state.tint in GLASS_TINT_PRESETS);
            const resolvedHex = isCustomTint
              ? state.tint
              : GLASS_TINT_PRESETS[state.tint as GlassTintColor];

            return (
              <div className="flex items-center justify-between gap-1 rounded-full border border-border bg-background/75 p-1.5">
                {TINT_PRESET_KEYS.map((presetKey) => {
                  const hex = GLASS_TINT_PRESETS[presetKey];
                  const active = state.tint === presetKey;
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      title={presetKey}
                      onClick={() => onUpdate("tint", presetKey)}
                      className={`h-6 w-6 cursor-pointer rounded-full transition-all duration-150 ${
                        active
                          ? "scale-105 ring-2 ring-white ring-offset-2 ring-offset-background"
                          : "opacity-85 hover:scale-105 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}

                <ColorPicker
                  value={resolvedHex}
                  active={isCustomTint}
                  conicWhenInactive
                  title="Custom tint color"
                  onChange={(hex) => onUpdate("tint", hex)}
                />
              </div>
            );
          })()}
      </div>

      {/* Size Controls */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold tracking-wider text-text-muted uppercase border-b border-border pb-1">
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

      {/* Optical Controls */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold tracking-wider text-text-muted uppercase border-b border-border pb-1">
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

      {/* Lighting Controls */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold tracking-wider text-text-muted uppercase border-b border-border pb-1">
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
        <div className="flex flex-col gap-3">
          <h3 className="text-xs font-bold tracking-wider text-text-muted uppercase border-b border-border pb-1">
            Gradient
          </h3>
          <button
            type="button"
            onClick={() => onUpdate("gradientEnabled", !state.gradientEnabled)}
            className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
              state.gradientEnabled
                ? "bg-white text-background"
                : "border border-border bg-background/75 text-text-muted hover:text-white hover:bg-dark-grey"
            }`}
          >
            {state.gradientEnabled ? "Enabled" : "Off"}
          </button>
        </div>

        {state.gradientEnabled && (
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-neutral-300">Color</span>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-text-muted">
                  {state.gradientColor}
                </span>
                <ColorPicker
                  value={state.gradientColor}
                  active
                  title="Gradient color"
                  onChange={(hex) => onUpdate("gradientColor", hex)}
                />
              </div>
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
