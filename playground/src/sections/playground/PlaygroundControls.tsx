"use client";

import type React from "react";
import {
  GLASS_TINT_PRESETS,
  type GlassTheme,
  type GlassTintColor,
  type GlassVariant,
} from "@davidwuchta/liquid-glass";
import { ColorPicker } from "@/components/ColorPicker";
import { Segmented } from "@/components/Segmented";
import { Select } from "@/components/Select";
import { Slider } from "@/components/Slider";
import {
  BACKGROUND_MODE_OPTIONS,
  GRADIENT_BLEND_MODE_OPTIONS,
  THEME_OPTIONS,
  TINT_PRESET_KEYS,
  TOGGLE_OPTIONS,
  VARIANT_OPTIONS,
  type BackgroundMode,
  type GradientBlendMode,
  type PlaygroundState,
} from "./config";

interface PlaygroundControlsProps {
  state: PlaygroundState;
  isImageBg: boolean;
  onUpdate: <K extends keyof PlaygroundState>(
    key: K,
    value: PlaygroundState[K],
  ) => void;
  onVariantChange: (variant: GlassVariant) => void;
}

function ControlSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <h3 className="border-b border-border pb-1 text-xs font-bold tracking-wider text-text-muted uppercase">
        {title}
      </h3>
      {children}
    </div>
  );
}

export function PlaygroundControls({
  state,
  isImageBg,
  onUpdate,
  onVariantChange,
}: PlaygroundControlsProps) {
  const maxRadius = Math.floor(Math.min(state.width, state.height) / 2);
  const isCustomTint = !(state.tint in GLASS_TINT_PRESETS);
  const resolvedTintHex = isCustomTint
    ? state.tint
    : GLASS_TINT_PRESETS[state.tint as GlassTintColor];

  return (
    <aside className="flex flex-col gap-6 rounded-3xl border border-border bg-cell p-5 lg:col-span-4">
      <ControlSection title="Presets">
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

        {state.variant === "tinted" && (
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
              value={resolvedTintHex}
              active={isCustomTint}
              conicWhenInactive
              title="Custom tint color"
              onChange={(hex) => onUpdate("tint", hex)}
            />
          </div>
        )}
      </ControlSection>

      <ControlSection title="Pipeline">
        <Segmented<BackgroundMode>
          value={state.backgroundMode}
          onChange={(v) => onUpdate("backgroundMode", v)}
          options={BACKGROUND_MODE_OPTIONS}
        />

        {state.backgroundMode === "internal" && (
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-neutral-300">Pre-blur Cache</span>
              <Segmented<"off" | "on">
                layout="fit"
                value={state.backgroundPreblur ? "on" : "off"}
                onChange={(v) => onUpdate("backgroundPreblur", v === "on")}
                options={TOGGLE_OPTIONS}
              />
            </div>

            {!isImageBg && (
              <p className="text-[11px] leading-relaxed text-amber-400/90">
                Select Photo 01, Photo 02, or Upload Image to activate internal
                background mode (currently falling back to Backdrop).
              </p>
            )}
          </div>
        )}
      </ControlSection>

      {state.variant !== "tinted" && (
        <ControlSection title="Fills">
          <Segmented<"off" | "on">
            value={state.fillsEnabled ? "on" : "off"}
            onChange={(v) => onUpdate("fillsEnabled", v === "on")}
            options={TOGGLE_OPTIONS}
          />
        </ControlSection>
      )}

      <ControlSection title="Size">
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
      </ControlSection>

      <ControlSection title="Optics">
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
      </ControlSection>

      <ControlSection title="Lighting">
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
      </ControlSection>

      <ControlSection title="Gradient">
        <Segmented<"off" | "on">
          value={state.gradientEnabled ? "on" : "off"}
          onChange={(v) => onUpdate("gradientEnabled", v === "on")}
          options={TOGGLE_OPTIONS}
        />

        {state.gradientEnabled && (
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-neutral-300">Color</span>
              <ColorPicker
                variant="pill"
                value={state.gradientColor}
                title="Gradient color"
                onChange={(hex) => onUpdate("gradientColor", hex)}
              />
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-neutral-300">Blend Mode</span>
              <Select<GradientBlendMode>
                value={state.gradientBlendMode}
                options={GRADIENT_BLEND_MODE_OPTIONS}
                direction="up"
                onChange={(mode) => onUpdate("gradientBlendMode", mode)}
              />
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
          </div>
        )}
      </ControlSection>
    </aside>
  );
}
