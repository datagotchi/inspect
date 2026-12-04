"use client";

import { useCallback, useMemo, useState } from "react";

export type CanvasId = string | number;

export interface RectBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PositionedItem {
  id: CanvasId;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export function MultiSelect<TId extends CanvasId = CanvasId>(
  initialIds: TId[] = [],
) {
  const [selectedIds, setSelectedIds] = useState<TId[]>(initialIds);

  const selectedSet = useMemo(() => new Set<TId>(selectedIds), [selectedIds]);

  const activeId = useMemo<TId | null>(
    () => (selectedIds.length > 0 ? selectedIds[selectedIds.length - 1] : null),
    [selectedIds],
  );

  const isSelected = useCallback(
    (id: TId) => selectedSet.has(id),
    [selectedSet],
  );

  const clearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const selectSingle = useCallback((id: TId) => {
    setSelectedIds([id]);
  }, []);

  const toggleSelection = useCallback((id: TId) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  }, []);

  const selectFromMarquee = useCallback(
    <TItem extends PositionedItem>(
      items: TItem[],
      box: RectBounds | null,
      defaultWidth: number,
      defaultHeight: number,
      additive = false,
    ) => {
      if (!box) return;

      const right = box.left + box.width;
      const bottom = box.top + box.height;

      const matched = items
        .filter((item) => {
          const w = item.width ?? defaultWidth;
          const h = item.height ?? defaultHeight;
          const itemRight = item.x + w;
          const itemBottom = item.y + h;

          return (
            item.x < right &&
            itemRight > box.left &&
            item.y < bottom &&
            itemBottom > box.top
          );
        })
        .map((item) => item.id as TId);

      setSelectedIds((prev) => {
        if (!additive) return matched;
        const merged = new Set<TId>([...prev, ...matched]);
        return Array.from(merged);
      });
    },
    [],
  );

  return {
    selectedIds,
    setSelectedIds,
    selectedSet,
    activeId,
    isSelected,
    clearSelection,
    selectSingle,
    toggleSelection,
    selectFromMarquee,
  };
}
