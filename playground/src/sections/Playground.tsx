"use client";

import { useEffect, useMemo, useState } from "react";
import {
  GLASS_CONFIG,
  GLASS_PRESETS,
  type GlassVariant,
} from "@davidwuchta/liquid-glass";
import {
  buildJsxSnippet,
  INITIAL_STATE,
  SHAPES,
  type BackgroundId,
  type PlaygroundState,
  type ShapeId,
} from "./playground/config";
import { PlaygroundCanvas } from "./playground/PlaygroundCanvas";
import { JsxCodeBlock } from "@/components/JsxCodeBlock";
import { PlaygroundControls } from "./playground/PlaygroundControls";

export function Playground() {
  const [state, setState] = useState<PlaygroundState>(INITIAL_STATE);
  const [bg, setBg] = useState<BackgroundId>("photo01");
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);
  const [resetDragSignal, setResetDragSignal] = useState(0);
  const [copied, setCopied] = useState(false);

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
      fillsEnabled: nextVariant === "opaque",
      refraction:
        GLASS_PRESETS[prev.theme][nextVariant].refraction ??
        GLASS_CONFIG.defaults.refraction,
      dispersion:
        GLASS_PRESETS[prev.theme][nextVariant].dispersion ??
        GLASS_CONFIG.defaults.dispersion,
      frost:
        GLASS_PRESETS[prev.theme][nextVariant].frost ??
        GLASS_CONFIG.defaults.frost,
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

  const handleCustomImage = (file: File) => {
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

  const jsxSnippet = useMemo(() => buildJsxSnippet(state), [state]);

  const handleCopyJsx = async () => {
    try {
      await navigator.clipboard.writeText(jsxSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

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
        <div className="flex flex-col gap-4 lg:col-span-8">
          <PlaygroundCanvas
            state={state}
            bg={bg}
            customBgUrl={customBgUrl}
            resetDragSignal={resetDragSignal}
            onShapeChange={handleShapeChange}
            onBgChange={setBg}
            onCustomImage={handleCustomImage}
            onCenter={() => setResetDragSignal((n) => n + 1)}
          />

          <JsxCodeBlock code={jsxSnippet} />
        </div>

        <PlaygroundControls
          state={state}
          isImageBg={
            bg === "photo01" ||
            bg === "photo02" ||
            (bg === "custom" && Boolean(customBgUrl))
          }
          onUpdate={update}
          onVariantChange={handleVariantChange}
        />
      </div>
    </section>
  );
}
