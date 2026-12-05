"use client";

import React, { createContext, useContext } from "react";
import * as d3 from "d3";

export interface ViewportTransform {
  x: number;
  y: number;
  k: number;
}

export interface CanvasContextValue {
  svg: d3.Selection<SVGSVGElement, unknown, null, undefined> | null;
  zoomGroup: d3.Selection<SVGGElement, unknown, null, undefined> | null;
  viewport: ViewportTransform;
}

export const CanvasContext = createContext<CanvasContextValue>({
  svg: null,
  zoomGroup: null,
  viewport: { x: 0, y: 0, k: 1 },
});

export function useCanvas() {
  return useContext(CanvasContext);
}
