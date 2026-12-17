"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const POSITION_RE = /\b(absolute|fixed|sticky)\b/;

interface PillRect {
  left: number;
  right: number;
  animate: boolean;
}

interface HoverPillRect extends PillRect {
  visible: boolean;
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layout?: "equal" | "fit";
  className?: string;
  inactiveClassName?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  layout = "equal",
  className = "",
  inactiveClassName = "text-text-muted hover:text-white",
}: SegmentedProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef(new Map<T, HTMLButtonElement>());
  const [activePill, setActivePill] = useState<PillRect | null>(null);
  const [hoverPill, setHoverPill] = useState<HoverPillRect>({
    left: 0,
    right: 0,
    visible: false,
    animate: false,
  });

  const measureButton = useCallback((btn: HTMLButtonElement) => {
    const container = containerRef.current;
    if (!container) return null;
    const cRect = container.getBoundingClientRect();
    const bRect = btn.getBoundingClientRect();
    const left =
      bRect.left - (cRect.left + container.clientLeft) + container.scrollLeft;
    const right = Math.max(0, container.clientWidth - left - bRect.width);
    return { left, right };
  }, []);

  const measureActive = useCallback(
    (animate: boolean) => {
      const btn = buttonRefs.current.get(value);
      if (!btn) return;
      const rect = measureButton(btn);
      if (!rect) return;
      setActivePill((prev) => {
        if (
          prev &&
          Math.abs(prev.left - rect.left) < 0.25 &&
          Math.abs(prev.right - rect.right) < 0.25
        ) {
          return prev;
        }
        return { ...rect, animate: animate && prev !== null };
      });
    },
    [value, measureButton],
  );

  useIsomorphicLayoutEffect(() => {
    measureActive(true);
  }, [measureActive, options]);

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => measureActive(false));
    observer.observe(container);
    return () => observer.disconnect();
  }, [measureActive]);

  const handleOptionHover = (optValue: T) => {
    const btn = buttonRefs.current.get(optValue);
    if (!btn) return;
    const rect = measureButton(btn);
    if (!rect) return;
    setHoverPill((prev) => ({
      ...rect,
      visible: true,
      animate: prev.visible,
    }));
  };

  const handleMouseLeave = () => {
    setHoverPill((prev) =>
      prev.visible ? { ...prev, visible: false, animate: false } : prev,
    );
  };

  const layoutClass =
    layout === "equal"
      ? "grid grid-flow-col auto-cols-fr"
      : "flex flex-nowrap items-center";

  const positionClass = POSITION_RE.test(className) ? "" : "relative";

  return (
    <div
      ref={containerRef}
      onMouseLeave={handleMouseLeave}
      className={`${positionClass} gap-1 rounded-full border border-border bg-background/75 p-1 ${layoutClass} ${className}`}
    >
      {/* Hover Pill */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 inset-y-1 z-0 bg-dark-grey will-change-[clip-path,opacity] ${
          hoverPill.animate
            ? "transition-[clip-path,opacity] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
            : "transition-opacity duration-150"
        } ${hoverPill.visible ? "opacity-100" : "opacity-0"}`}
        style={{
          clipPath: `inset(0px ${hoverPill.right}px 0px ${hoverPill.left}px round 9999px)`,
        }}
      />

      {/* Active Pill */}
      {activePill && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 inset-y-1 z-10 bg-white will-change-[clip-path] ${
            activePill.animate
              ? "transition-[clip-path] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              : ""
          }`}
          style={{
            clipPath: `inset(0px ${activePill.right}px 0px ${activePill.left}px round 9999px)`,
          }}
        />
      )}

      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) buttonRefs.current.set(opt.value, el);
              else buttonRefs.current.delete(opt.value);
            }}
            type="button"
            onMouseEnter={() => handleOptionHover(opt.value)}
            onFocus={() => handleOptionHover(opt.value)}
            onClick={() => onChange(opt.value)}
            className={`relative z-20 shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150 ${
              active ? "text-background" : inactiveClassName
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
