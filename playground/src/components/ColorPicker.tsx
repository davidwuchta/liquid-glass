"use client";

import React, { useEffect, useRef, useState } from "react";

interface Hsv {
  h: number; // 0-360
  s: number; // 0-100
  v: number; // 0-100
}

function normalizeHex(input: string): string | null {
  const clean = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean
      .split("")
      .map((c) => c + c)
      .join("")
      .toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toUpperCase()}`;
  }
  return null;
}

function hexToHsv(hex: string): Hsv {
  const norm = normalizeHex(hex) ?? "#0088FF";
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;

  return {
    h,
    s: max === 0 ? 0 : (d / max) * 100,
    v: max * 100,
  };
}

function hsvToHex(h: number, s: number, v: number): string {
  const sNorm = s / 100;
  const vNorm = v / 100;
  const c = vNorm * sNorm;
  const hPrime = ((h % 360) + 360) % 360;
  const x = c * (1 - Math.abs(((hPrime / 60) % 2) - 1));
  const m = vNorm - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hPrime < 60) [r1, g1, b1] = [c, x, 0];
  else if (hPrime < 120) [r1, g1, b1] = [x, c, 0];
  else if (hPrime < 180) [r1, g1, b1] = [0, c, x];
  else if (hPrime < 240) [r1, g1, b1] = [0, x, c];
  else if (hPrime < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  const toHex = (n: number) =>
    Math.round(Math.min(255, Math.max(0, (n + m) * 255)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();

  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  variant?: "swatch" | "pill";
  active?: boolean;
  conicWhenInactive?: boolean;
  align?: "left" | "right";
  title?: string;
}

export function ColorPicker({
  value,
  onChange,
  variant = "swatch",
  active = false,
  conicWhenInactive = false,
  align = "right",
  title = "Custom color",
}: ColorPickerProps) {
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const [hexInput, setHexInput] = useState(() => value.toUpperCase());
  const [prevValue, setPrevValue] = useState(value);

  const rootRef = useRef<HTMLDivElement>(null);
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);

  const [isEditingHex, setIsEditingHex] = useState(false);

  if (value !== prevValue) {
    setPrevValue(value);
    const next = hexToHsv(value);
    setHsv((curr) => ({
      h: next.s === 0 || next.v === 0 ? curr.h : next.h,
      s: next.s,
      v: next.v,
    }));
    if (!isEditingHex) {
      setHexInput(value.toUpperCase());
    }
  }

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const commitHsv = (next: Hsv) => {
    setHsv(next);
    const hex = hsvToHex(next.h, next.s, next.v);
    setHexInput(hex);
    onChange(hex);
  };

  const updateSvFromPointer = (clientX: number, clientY: number) => {
    const el = svRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s =
      Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * 100;
    const v =
      (1 - Math.min(1, Math.max(0, (clientY - rect.top) / rect.height))) * 100;
    commitHsv({ h: hsv.h, s, v });
  };

  const updateHueFromPointer = (clientX: number) => {
    const el = hueRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const h =
      Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * 360;
    commitHsv({ h, s: hsv.s, v: hsv.v });
  };

  const handleSvPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSvFromPointer(e.clientX, e.clientY);
  };

  const handleSvPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateSvFromPointer(e.clientX, e.clientY);
  };

  const handleHuePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateHueFromPointer(e.clientX);
  };

  const handleHuePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateHueFromPointer(e.clientX);
  };

  const handleHexChange = (raw: string) => {
    const next = raw.toUpperCase();
    setHexInput(next);

    const clean = next.trim().replace(/^#/, "");
    if (/^[0-9A-F]{6}$/.test(clean)) {
      const valid = `#${clean}`;
      setHsv(hexToHsv(valid));
      onChange(valid);
    }
  };

  const commitHexInput = () => {
    const valid = normalizeHex(hexInput);
    if (valid) {
      setHsv(hexToHsv(valid));
      setHexInput(valid);
      onChange(valid);
    } else {
      setHexInput(value.toUpperCase());
    }
  };

  const showConic = conicWhenInactive && !active;
  const currentHex = hsvToHex(hsv.h, hsv.s, hsv.v);

  return (
    <div ref={rootRef} className="relative flex items-center">
      {variant === "pill" ? (
        <button
          type="button"
          title={title}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`flex cursor-pointer items-center gap-2 rounded-full border bg-background/75 py-1 pr-1.5 pl-3 font-mono text-xs text-white outline-none transition-colors hover:bg-dark-grey ${
            open ? "border-text-muted" : "border-border"
          }`}
        >
          <span>{value.toUpperCase()}</span>
          <span
            aria-hidden="true"
            className="h-4 w-4 shrink-0 rounded-full border border-white/15"
            style={{ backgroundColor: value }}
          />
        </button>
      ) : (
        <button
          type="button"
          title={title}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`h-6 w-6 cursor-pointer rounded-full outline-none transition-all duration-150 ${
            active
              ? "scale-105 ring-2 ring-white ring-offset-2 ring-offset-background"
              : open
                ? "scale-105 opacity-100"
                : "opacity-90 hover:scale-105 hover:opacity-100"
          }`}
          style={{
            background: showConic
              ? "conic-gradient(#ff383c, #ffcc00, #34c759, #0088ff, #cb30e0, #ff383c)"
              : value,
          }}
        />
      )}

      {open && (
        <div
          className={`absolute top-full z-40 w-56 space-y-3 rounded-2xl border border-border bg-background/75 backdrop-blur-md p-3 shadow-2xl ${
            variant === "pill" ? "mt-1" : "mt-2.5"
          } ${align === "right" ? "right-0" : "left-0"}`}
        >
          {/* 2D Saturation / Brightness Pad */}
          <div
            ref={svRef}
            onPointerDown={handleSvPointerDown}
            onPointerMove={handleSvPointerMove}
            className="relative h-32 w-full cursor-crosshair touch-none overflow-hidden rounded-xl border border-border select-none"
            style={{
              backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
              backgroundImage:
                "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)",
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md ring-1 ring-black/40"
              style={{
                left: `${hsv.s}%`,
                top: `${100 - hsv.v}%`,
                backgroundColor: currentHex,
              }}
            />
          </div>

          {/* Hue Slider */}
          <div
            ref={hueRef}
            onPointerDown={handleHuePointerDown}
            onPointerMove={handleHuePointerMove}
            className="relative flex h-3.5 w-full cursor-pointer touch-none items-center select-none"
          >
            <div
              className="h-2 w-full rounded-full border border-border"
              style={{
                background:
                  "linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)",
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-sm ring-1 ring-black/30"
              style={{ left: `${(hsv.h / 360) * 100}%` }}
            />
          </div>

          {/* Hex Input Row */}
          <div className="flex items-center gap-2">
            <span
              className="h-6 w-6 shrink-0 rounded-full border border-border"
              style={{ backgroundColor: currentHex }}
            />
            <input
              type="text"
              value={hexInput}
              onFocus={() => setIsEditingHex(true)}
              onChange={(e) => handleHexChange(e.target.value)}
              onBlur={() => {
                setIsEditingHex(false);
                commitHexInput();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  commitHexInput();
                  e.currentTarget.blur();
                }
              }}
              maxLength={7}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-label="Hex color"
              className="w-full rounded-full border border-border bg-background px-3 py-1 font-mono text-xs text-white outline-none transition-colors focus:border-text-muted"
            />
          </div>
        </div>
      )}
    </div>
  );
}
