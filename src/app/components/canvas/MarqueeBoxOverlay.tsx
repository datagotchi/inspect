"use client";

import React from "react";
import { RectBounds } from "./MultiSelect";

export interface MarqueeDraft {
  startX: number;
  startY: number;
  currX: number;
  currY: number;
}

export function normalizeMarqueeBox(
  marquee: MarqueeDraft | null,
): RectBounds | null {
  if (!marquee) return null;
  return {
    left: Math.min(marquee.startX, marquee.currX),
    top: Math.min(marquee.startY, marquee.currY),
    width: Math.abs(marquee.currX - marquee.startX),
    height: Math.abs(marquee.currY - marquee.startY),
  };
}

interface MarqueeBoxOverlayProps {
  marquee: MarqueeDraft | null;
  className?: string;
}

export function MarqueeBoxOverlay({
  marquee,
  className = "",
}: MarqueeBoxOverlayProps) {
  const box = normalizeMarqueeBox(marquee);
  if (!box) return null;

  return (
    <div
      style={{
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
      }}
      className={`pointer-events-none absolute border border-blue-600 bg-blue-500/10 ${className}`}
    />
  );
}
