"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface DraggableProps {
  children: React.ReactNode;
  className?: string;
  resetSignal?: number;
  /** Use GPU `transform: translate3d` + `--lg-drag-x`/`--lg-drag-y` CSS vars instead of `left`/`top`. */
  useTransform?: boolean;
}

function writeOffset(
  el: HTMLDivElement,
  x: number,
  y: number,
  useTransform: boolean,
) {
  if (useTransform) {
    el.style.left = "0px";
    el.style.top = "0px";
    el.style.setProperty("--lg-drag-x", `${x}px`);
    el.style.setProperty("--lg-drag-y", `${y}px`);
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  } else {
    el.style.transform = "";
    el.style.removeProperty("--lg-drag-x");
    el.style.removeProperty("--lg-drag-y");
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }
}

export function Draggable({
  children,
  className = "",
  resetSignal = 0,
  useTransform = false,
}: DraggableProps) {
  const ref = useRef<HTMLDivElement>(null);
  const offset = useRef({ x: 0, y: 0 });
  const rafId = useRef<number | null>(null);
  const lastResetRef = useRef(resetSignal);
  const dragStart = useRef<{
    pointerX: number;
    pointerY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const applyOffset = () => {
    rafId.current = null;
    if (!ref.current) return;
    writeOffset(ref.current, offset.current.x, offset.current.y, useTransform);
  };

  useIsomorphicLayoutEffect(() => {
    if (lastResetRef.current !== resetSignal) {
      lastResetRef.current = resetSignal;
      if (rafId.current !== null) {
        window.cancelAnimationFrame(rafId.current);
        rafId.current = null;
      }
      offset.current = { x: 0, y: 0 };
    }
    if (ref.current) {
      writeOffset(
        ref.current,
        offset.current.x,
        offset.current.y,
        useTransform,
      );
    }
  }, [resetSignal, useTransform]);

  useEffect(() => {
    return () => {
      if (rafId.current !== null) {
        window.cancelAnimationFrame(rafId.current);
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStart.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      originX: offset.current.x,
      originY: offset.current.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    offset.current = {
      x: dragStart.current.originX + (e.clientX - dragStart.current.pointerX),
      y: dragStart.current.originY + (e.clientY - dragStart.current.pointerY),
    };
    if (rafId.current === null) {
      rafId.current = window.requestAnimationFrame(applyOffset);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStart.current = null;
    if (rafId.current !== null) {
      window.cancelAnimationFrame(rafId.current);
      applyOffset();
    }
    setIsDragging(false);
  };

  return (
    <div
      ref={ref}
      style={useTransform ? { left: 0, top: 0 } : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative touch-none select-none ${
        useTransform ? "will-change-transform" : ""
      } ${isDragging ? "cursor-grabbing" : "cursor-grab"} ${className}`}
    >
      {children}
    </div>
  );
}
