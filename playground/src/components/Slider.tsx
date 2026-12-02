"use client";

import { useEffect, useState } from "react";

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
}: SliderProps) {
  const [isInteracting, setIsInteracting] = useState(false);

  useEffect(() => {
    if (!isInteracting) return;
    const endInteraction = () => setIsInteracting(false);
    window.addEventListener("pointerup", endInteraction);
    window.addEventListener("pointercancel", endInteraction);
    return () => {
      window.removeEventListener("pointerup", endInteraction);
      window.removeEventListener("pointercancel", endInteraction);
    };
  }, [isInteracting]);

  const ratio =
    max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;

  return (
    <label className="group block">
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-neutral-300">{label}</span>
        <span className="font-mono text-text-muted">
          {value}
          {unit}
        </span>
      </div>

      <div className="@container relative flex h-4 w-full items-center">
        {/* Track Background */}
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-dark-grey">
          {/* Active Fill */}
          <div
            aria-hidden="true"
            className={`absolute inset-0 bg-white will-change-[clip-path] ${
              isInteracting
                ? ""
                : "transition-[clip-path] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
            }`}
            style={{
              clipPath: `inset(0 calc((100% - 14px) * ${1 - ratio} + 7px) 0 0 round 9999px)`,
            }}
          />
        </div>

        {/* Native Input (invisible, handles pointer/touch/keyboard) */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onPointerDown={() => setIsInteracting(true)}
          onKeyDown={() => setIsInteracting(true)}
          onKeyUp={() => setIsInteracting(false)}
          onBlur={() => setIsInteracting(false)}
          onChange={(e) => onChange(Number(e.target.value))}
          className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
        />

        {/* Custom Thumb */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 left-0 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-white shadow-sm will-change-transform peer-focus-visible:ring-2 peer-focus-visible:ring-white/40 ${
            isInteracting
              ? ""
              : "transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          }`}
          style={{
            transform: `translate3d(calc((100cqi - 14px) * ${ratio}), 0, 0)`,
          }}
        />
      </div>
    </label>
  );
}
