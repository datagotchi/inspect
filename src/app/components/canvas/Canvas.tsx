"use client";

import React, { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import {
  CanvasContext,
  type ViewportTransform,
} from "@/contexts/CanvasContext";

interface CanvasProps {
  width?: number;
  height?: number;
  scaleExtent?: [number, number];
  viewport?: ViewportTransform;
  defaultTransform?: ViewportTransform;
  onViewportChange?: (vp: ViewportTransform) => void;
  className?: string;
  children?: React.ReactNode;
}

export function Canvas({
  width = 1200,
  height = 800,
  scaleExtent = [0.2, 3],
  viewport,
  defaultTransform = { x: width / 2, y: 60, k: 1 },
  onViewportChange,
  className = "w-full h-full cursor-grab bg-white border border-slate-300 rounded-lg",
  children,
}: CanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomGroupRef = useRef<SVGGElement | null>(null);
  const initializedRef = useRef(false);
  const [selections, setSelections] = useState<{
    svg: d3.Selection<SVGSVGElement, unknown, null, undefined> | null;
    zoomGroup: d3.Selection<SVGGElement, unknown, null, undefined> | null;
  }>({ svg: null, zoomGroup: null });

  const activeViewport: ViewportTransform = viewport ?? defaultTransform;

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || (selections && selections.svg && selections.zoomGroup))
      return;

    const svg = d3.select(svgEl).attr("viewBox", `0 0 ${width} ${height}`);

    let zoomGroup = svg.select<SVGGElement>("g.zoom-container");
    if (zoomGroup.empty()) {
      zoomGroup = svg.append("g").attr("class", "zoom-container");
    }
    zoomGroupRef.current = zoomGroup.node();

    const zoomBehavior = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent(scaleExtent)
      .filter((event) => {
        if (event.type === "wheel") return true;
        if (event.shiftKey) return false;
        return !event.ctrlKey && event.button === 0;
      })
      .on("zoom", (e) => {
        zoomGroup.attr("transform", e.transform);
      })
      .on("end", (e) => {
        onViewportChange?.({
          x: e.transform.x,
          y: e.transform.y,
          k: e.transform.k,
        });
      });

    svg.call(zoomBehavior);

    if (!initializedRef.current) {
      initializedRef.current = true;
      const initial = d3.zoomIdentity
        .translate(activeViewport.x, activeViewport.y)
        .scale(activeViewport.k);
      svg.call(zoomBehavior.transform, initial);
    }

    setSelections({ svg, zoomGroup });
  }, [
    width,
    height,
    scaleExtent,
    activeViewport.x,
    activeViewport.y,
    activeViewport.k,
    onViewportChange,
    selections,
  ]);

  return (
    <CanvasContext.Provider
      value={{
        svg: selections.svg,
        zoomGroup: selections.zoomGroup,
        viewport: activeViewport,
      }}
    >
      <div className="relative w-full h-full">
        <svg ref={svgRef} className={className} />
        {children}
      </div>
    </CanvasContext.Provider>
  );
}
