import {
  GLASS_CONFIG,
  GLASS_PRESETS,
  GLASS_TINT_PRESETS,
  type GlassTheme,
  type GlassTintColor,
  type GlassVariant,
} from "@davidwuchta/liquid-glass";
import type { SegmentedOption } from "@/components/Segmented";

import ImgBg01 from "@/assets/images/img-bg-01.webp";
import ImgBg02 from "@/assets/images/img-bg-08.webp";

export const PLAYGROUND_IMAGES = {
  photo01: ImgBg01,
  photo02: ImgBg02,
};

export type BackgroundId =
  | "photo01"
  | "photo02"
  | "grid"
  | "checkerboard"
  | "darkStrips"
  | "lightStrips"
  | "custom";

export type BackgroundMode = "backdrop" | "internal";

export type ShapeId = "widget" | "pill" | "circle" | "container";

export const SHAPES: Record<
  ShapeId,
  { label: string; width: number; height: number; defaultRadius: number }
> = {
  widget: { label: "Widget", width: 256, height: 256, defaultRadius: 64 },
  circle: { label: "Circle", width: 128, height: 128, defaultRadius: 1000 },
  pill: { label: "Pill", width: 192, height: 96, defaultRadius: 1000 },
  container: { label: "Container", width: 420, height: 256, defaultRadius: 64 },
};

export const SHAPE_OPTIONS: readonly SegmentedOption<ShapeId>[] = (
  Object.keys(SHAPES) as ShapeId[]
).map((shapeKey) => ({
  value: shapeKey,
  label: SHAPES[shapeKey].label,
}));

export const BACKGROUND_OPTIONS: readonly SegmentedOption<BackgroundId>[] = [
  { value: "photo01", label: "Photo 01" },
  { value: "photo02", label: "Photo 02" },
  { value: "grid", label: "Grid" },
  { value: "checkerboard", label: "Checkerboard" },
  { value: "darkStrips", label: "Dark Strips" },
  { value: "lightStrips", label: "Light Strips" },
  { value: "custom", label: "Upload Image" },
];

export const BACKGROUND_MODE_OPTIONS: readonly SegmentedOption<BackgroundMode>[] =
  [
    { value: "backdrop", label: "Backdrop" },
    { value: "internal", label: "Internal (GPU)" },
  ];

export const THEME_OPTIONS: readonly SegmentedOption<GlassTheme>[] = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
];

export const VARIANT_OPTIONS: readonly SegmentedOption<GlassVariant>[] = [
  { value: "clear", label: "Clear" },
  { value: "opaque", label: "Opaque" },
  { value: "tinted", label: "Tinted" },
];

export const TINT_PRESET_KEYS = Object.keys(
  GLASS_TINT_PRESETS,
) as GlassTintColor[];

export const GRADIENT_BLEND_MODES = [
  "normal",
  "plus-lighter",
  "plus-darker",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
] as const;

export type GradientBlendMode = (typeof GRADIENT_BLEND_MODES)[number];

export const GRADIENT_BLEND_MODE_OPTIONS = GRADIENT_BLEND_MODES.map((mode) => ({
  value: mode,
  label: mode,
}));

export const TOGGLE_OPTIONS = [
  { value: "off", label: "Off" },
  { value: "on", label: "Enabled" },
] as const;

export interface PlaygroundState {
  theme: GlassTheme;
  variant: GlassVariant;
  tint: string;
  fillsEnabled: boolean;
  backgroundMode: BackgroundMode;
  backgroundPreblur: boolean;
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

export const INITIAL_STATE: PlaygroundState = {
  theme: "dark",
  variant: "clear",
  tint: "blue",
  fillsEnabled: false,
  backgroundMode: "backdrop",
  backgroundPreblur: true,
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

export function buildJsxSnippet(state: PlaygroundState): string {
  const d = GLASS_CONFIG.defaults;
  const defaultRefraction =
    GLASS_PRESETS[state.theme][state.variant].refraction ?? d.refraction;
  const defaultDispersion =
    GLASS_PRESETS[state.theme][state.variant].dispersion ?? d.dispersion;
  const defaultFrost =
    GLASS_PRESETS[state.theme][state.variant].frost ?? d.frost;
  const maxRadius = Math.floor(Math.min(state.width, state.height) / 2);
  const clampedRadius = Math.min(state.radius, maxRadius);
  const lines: string[] = ["<LiquidGlass"];

  lines.push(`  style={{ width: ${state.width}, height: ${state.height} }}`);
  if (state.theme !== d.theme) lines.push(`  theme="${state.theme}"`);
  if (state.variant !== d.variant) lines.push(`  variant="${state.variant}"`);
  if (state.variant === "tinted" && state.tint !== d.tint) {
    lines.push(`  tint="${state.tint}"`);
  }
  lines.push(`  radius={${clampedRadius}}`);
  if (state.refraction !== defaultRefraction) {
    lines.push(`  refraction={${state.refraction}}`);
  }
  if (state.depth !== d.depth) lines.push(`  depth={${state.depth}}`);
  if (state.dispersion !== defaultDispersion) {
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
  if (state.backgroundMode === "internal") {
    if (state.backgroundPreblur) {
      lines.push('  background="/wallpaper.webp"');
    } else {
      lines.push("  background={{");
      lines.push('    src: "/wallpaper.webp",');
      lines.push("    preblur: false,");
      lines.push("  }}");
    }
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
}
