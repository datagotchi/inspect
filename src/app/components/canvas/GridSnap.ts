"use client";

import { useCallback, useMemo, useState } from "react";

export const DEFAULT_GRID_SIZE = 24;

export interface UseGridSnapOptions {
  gridSize?: number;
  initialSnapEnabled?: boolean;
  pan?: { x: number; y: number };
  zoom?: number;
}

export function snapCoordinate(
  value: number,
  enabled: boolean,
  gridSize: number = DEFAULT_GRID_SIZE,
): number {
  if (!enabled) return value;
  return Math.round(value / gridSize) * gridSize;
}

export function GridSnap({
  gridSize = DEFAULT_GRID_SIZE,
  initialSnapEnabled = true,
  pan = { x: 0, y: 0 },
  zoom = 1,
}: UseGridSnapOptions = {}) {
  const [snapEnabled, setSnapEnabled] = useState<boolean>(initialSnapEnabled);

  const snap = useCallback(
    (value: number) => snapCoordinate(value, snapEnabled, gridSize),
    [snapEnabled, gridSize],
  );

  const snapPoint = useCallback(
    (x: number, y: number) => ({
      x: snapCoordinate(x, snapEnabled, gridSize),
      y: snapCoordinate(y, snapEnabled, gridSize),
    }),
    [snapEnabled, gridSize],
  );

  const gridStyle = useMemo(() => {
    const scaledSize = gridSize * zoom;
    return {
      backgroundImage:
        "radial-gradient(circle, rgba(115, 115, 115, 0.25) 1px, transparent 1px)",
      backgroundSize: `${scaledSize}px ${scaledSize}px`,
      backgroundPosition: `${pan.x}px ${pan.y}px`,
    };
  }, [gridSize, zoom, pan.x, pan.y]);

  return {
    gridSize,
    snapEnabled,
    setSnapEnabled,
    snap,
    snapPoint,
    gridStyle,
  };
}
