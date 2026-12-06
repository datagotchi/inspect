"use client";

import React, { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { useCanvas } from "@/contexts/CanvasContext";

export type CanvasId = string | number;

export interface PositionedItem {
  id: CanvasId;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export interface MarqueeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CanvasMarqueeProps {
  items: PositionedItem[];
  selectedIds: Set<CanvasId>;
  onSelectionChange: (ids: CanvasId[]) => void;
  defaultWidth?: number;
  defaultHeight?: number;
  ignoreSelector?: string;
  requireShift?: boolean;
}

export function selectItemsInRect(
  items: PositionedItem[],
  rect: MarqueeRect,
  defaultWidth = 180,
  defaultHeight = 80,
): CanvasId[] {
  const rx1 = rect.x;
  const ry1 = rect.y;
  const rx2 = rect.x + rect.width;
  const ry2 = rect.y + rect.height;

  const matched: CanvasId[] = [];

  for (const item of items) {
    const w = item.width ?? defaultWidth;
    const h = item.height ?? defaultHeight;
    const ix1 = item.x;
    const iy1 = item.y;
    const ix2 = item.x + w;
    const iy2 = item.y + h;

    const overlaps = ix1 < rx2 && ix2 > rx1 && iy1 < ry2 && iy2 > ry1;
    if (overlaps) {
      matched.push(item.id);
    }
  }

  return matched;
}

export function CanvasMarquee({
  items,
  selectedIds,
  onSelectionChange,
  defaultWidth = 180,
  defaultHeight = 80,
  ignoreSelector = ".workflow-node-group, circle, button",
  requireShift = true,
}: CanvasMarqueeProps): React.JSX.Element | null {
  const { svg, zoomGroup } = useCanvas();
  const [box, setBox] = useState<MarqueeRect | null>(null);

  const itemsRef = useRef(items);
  const selectedIdsRef = useRef(selectedIds);
  const onSelectionChangeRef = useRef(onSelectionChange);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    selectedIdsRef.current = selectedIds;
  }, [selectedIds]);

  useEffect(() => {
    onSelectionChangeRef.current = onSelectionChange;
  }, [onSelectionChange]);

  useEffect(() => {
    if (!svg || !zoomGroup) return;

    const svgNode = svg.node();
    if (!svgNode) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;
      if (requireShift && !event.shiftKey) return;

      const target = event.target as Element | null;
      if (ignoreSelector && target?.closest(ignoreSelector)) {
        return;
      }

      const transform = d3.zoomTransform(svgNode);
      const [sx, sy] = d3.pointer(event, svgNode);
      const [gx, gy] = transform.invert([sx, sy]);

      startPointRef.current = { x: gx, y: gy };
      setBox({ x: gx, y: gy, width: 0, height: 0 });

      event.stopPropagation();
    };

    const handleMouseMove = (event: MouseEvent) => {
      const start = startPointRef.current;
      if (!start) return;

      const transform = d3.zoomTransform(svgNode);
      const [sx, sy] = d3.pointer(event, svgNode);
      const [gx, gy] = transform.invert([sx, sy]);

      setBox({
        x: Math.min(start.x, gx),
        y: Math.min(start.y, gy),
        width: Math.abs(gx - start.x),
        height: Math.abs(gy - start.y),
      });
    };

    const handleMouseUp = (event: MouseEvent) => {
      const start = startPointRef.current;
      if (!start) return;

      const transform = d3.zoomTransform(svgNode);
      const [sx, sy] = d3.pointer(event, svgNode);
      const [gx, gy] = transform.invert([sx, sy]);

      const finalRect: MarqueeRect = {
        x: Math.min(start.x, gx),
        y: Math.min(start.y, gy),
        width: Math.abs(gx - start.x),
        height: Math.abs(gy - start.y),
      };

      startPointRef.current = null;
      setBox(null);

      const hitIds = selectItemsInRect(
        itemsRef.current,
        finalRect,
        defaultWidth,
        defaultHeight,
      );

      if (event.shiftKey) {
        const merged = new Set<CanvasId>(selectedIdsRef.current);
        for (const id of hitIds) {
          merged.add(id);
        }
        onSelectionChangeRef.current(Array.from(merged));
      } else {
        onSelectionChangeRef.current(hitIds);
      }
    };

    svgNode.addEventListener("mousedown", handleMouseDown, true);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      svgNode.removeEventListener("mousedown", handleMouseDown, true);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [
    svg,
    zoomGroup,
    defaultWidth,
    defaultHeight,
    ignoreSelector,
    requireShift,
  ]);

  if (!box || (box.width < 2 && box.height < 2)) {
    return null;
  }

  return null;
}
