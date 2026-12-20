"use client";

import React from "react";

interface CanvasReadyProps {
  ready: boolean;
  fallback?: React.ReactNode;
  label?: string;
  className?: string;
  children: React.ReactNode;
}

export function CanvasReady({
  ready,
  fallback,
  label = "Restoring canvas layout...",
  className = "",
  children,
}: CanvasReadyProps) {
  const defaultFallback = (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-white/90 border border-slate-300 rounded-lg">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
      <span className="text-xs font-medium text-slate-500">{label}</span>
    </div>
  );

  return (
    <div className={`relative w-full ${className}`}>
      {!ready && (fallback ?? defaultFallback)}
      <div
        className={`w-full h-full transition-opacity duration-150 ${
          ready ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
