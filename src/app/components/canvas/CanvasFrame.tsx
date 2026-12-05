// components/canvas/CanvasFrame.tsx
"use client";

import React, { useRef } from "react";
import { useFullscreen } from "@/hooks/useFullscreen";

interface CanvasFrameProps {
  children: (api: {
    isFullscreen: boolean;
    toggleFullscreen: () => Promise<void>;
  }) => React.ReactNode;
  className?: string;
  fullscreenClassName?: string;
}

export function CanvasFrame({
  children,
  className = "w-full flex flex-col gap-2",
  fullscreenClassName = "w-screen h-screen bg-slate-50 p-4 flex flex-col gap-2",
}: CanvasFrameProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen(frameRef);

  return (
    <div
      ref={frameRef}
      className={isFullscreen ? fullscreenClassName : className}
    >
      {children({ isFullscreen, toggleFullscreen })}
    </div>
  );
}
