"use client";

import { useEffect, useRef, useState } from "react";

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectProps<T extends string> {
  label?: string;
  options: readonly SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  direction?: "up" | "down";
  align?: "left" | "right";
  className?: string;
}

export function Select<T extends string>({
  label,
  options,
  value,
  onChange,
  direction = "down",
  align = "right",
  className = "",
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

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

  const selectedLabel =
    options.find((opt) => opt.value === value)?.label ?? value;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {label && (
        <span className="mb-1.5 block text-xs text-neutral-300">{label}</span>
      )}

      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 whitespace-nowrap rounded-full border bg-background/75 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-dark-grey ${
          open ? "border-text-muted" : "border-border"
        }`}
      >
        <span>{selectedLabel}</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 text-text-muted transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
            open ? "rotate-180" : ""
          }`}
        >
          <path
            d="M3 4.5L6 7.5L9 4.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute z-40 w-max min-w-full space-y-0.5 rounded-2xl border border-border bg-background/75 backdrop-blur-md p-1 shadow-2xl ${
            align === "right" ? "right-0" : "left-0"
          } ${direction === "up" ? "bottom-full mb-1" : "top-full mt-1"}`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between whitespace-nowrap rounded-full px-3 py-1.5 text-left text-xs font-medium transition-colors duration-150 ${
                  active
                    ? "bg-white text-background"
                    : "text-text-muted hover:bg-dark-grey hover:text-white"
                }`}
              >
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
