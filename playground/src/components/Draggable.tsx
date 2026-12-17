"use client";

import React, { useEffect, useRef, useState } from "react";

interface DraggableProps {
  children: React.ReactNode;
  className?: string;
  resetSignal?: number;
}

export function Draggable({
  children,
  className = "",
  resetSignal = 0,
}: DraggableProps) {
  const ref = useRef<HTMLDivElement>(null);
  const offset = useRef({ x: 0, y: 0 });
  const rafId = useRef<number | null>(null);
  const dragStart = useRef<{
    pointerX: number;
    pointerY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Use `left`/`top` instead of `transform` so we don't create an isolated
  // stacking context that breaks `mix-blend-mode` inside LiquidGlass.
  const applyOffset = () => {
    rafId.current = null;
    if (!ref.current) return;
    ref.current.style.left = `${offset.current.x}px`;
    ref.current.style.top = `${offset.current.y}px`;
  };

  useEffect(() => {
    if (rafId.current !== null) {
      window.cancelAnimationFrame(rafId.current);
      rafId.current = null;
    }
    offset.current = { x: 0, y: 0 };
    if (ref.current) {
      ref.current.style.left = "0px";
      ref.current.style.top = "0px";
    }
  }, [resetSignal]);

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
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative touch-none select-none ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      } ${className}`}
    >
      {children}
    </div>
  );
}
