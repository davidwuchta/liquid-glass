"use client";

import React, { useRef } from "react";
import Image from "next/image";
import { LiquidGlass } from "@davidwuchta/liquid-glass";
import { Draggable } from "@/components/Draggable";
import { Segmented } from "@/components/Segmented";
import {
  BACKGROUND_OPTIONS,
  PLAYGROUND_IMAGES,
  SHAPE_OPTIONS,
  type BackgroundId,
  type PlaygroundState,
  type ShapeId,
} from "./config";

interface PlaygroundCanvasProps {
  state: PlaygroundState;
  bg: BackgroundId;
  customBgUrl: string | null;
  resetDragSignal: number;
  onShapeChange: (shape: ShapeId) => void;
  onBgChange: (bg: BackgroundId) => void;
  onCustomImage: (file: File) => void;
  onCenter: () => void;
}

export function PlaygroundCanvas({
  state,
  bg,
  customBgUrl,
  resetDragSignal,
  onShapeChange,
  onBgChange,
  onCustomImage,
  onCenter,
}: PlaygroundCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    onCustomImage(file);
  };

  const bgImageSrc =
    bg === "photo01" || bg === "photo02"
      ? PLAYGROUND_IMAGES[bg].src
      : bg === "custom"
        ? customBgUrl
        : null;
  const useInternalBg =
    state.backgroundMode === "internal" && Boolean(bgImageSrc);

  return (
    <div
      ref={canvasRef}
      className="relative flex min-h-140 w-full items-center justify-center overflow-hidden rounded-3xl border border-border bg-background"
    >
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
          className="pointer-events-none absolute inset-0 bg-background select-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgb(128,128,128) 1px, transparent 1px), linear-gradient(to bottom, rgb(128,128,128) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
            backgroundPosition: "center",
          }}
        />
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
      <Draggable resetSignal={resetDragSignal} useTransform={useInternalBg}>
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
          background={
            useInternalBg && bgImageSrc
              ? {
                  src: bgImageSrc,
                  container: canvasRef,
                  fit: "cover",
                  offsetX: "var(--lg-drag-x, 0px)",
                  offsetY: "var(--lg-drag-y, 0px)",
                  preblur: state.backgroundPreblur,
                }
              : false
          }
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
        />
      </Draggable>

      {/* Top-left: Shape Selector */}
      <Segmented<ShapeId>
        layout="fit"
        value={state.shape}
        onChange={onShapeChange}
        options={SHAPE_OPTIONS}
        className="absolute top-2 left-2 z-20 backdrop-blur-md"
        inactiveClassName="text-neutral-300 hover:text-white"
      />

      {/* Top-right: Reset Position */}
      <button
        type="button"
        onClick={onCenter}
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
          onBgChange(nextBg);
        }}
        options={BACKGROUND_OPTIONS}
        className="absolute bottom-2 left-1/2 z-20 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 overflow-x-auto backdrop-blur-md"
        inactiveClassName="text-neutral-300 hover:text-white"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
