"use client";

import { useCallback, useMemo, useState } from "react";

export type SelectionId = string | number;

export function useMultiSelect<T extends SelectionId = SelectionId>(
  initialIds: Iterable<T> = [],
) {
  const [selectedIds, setSelectedIdsState] = useState<T[]>(() =>
    Array.from(initialIds),
  );
  const [activeId, setActiveId] = useState<T | null>(null);

  const selectedSet = useMemo(() => new Set<T>(selectedIds), [selectedIds]);

  const setSelectedIds = useCallback((next: Iterable<T>) => {
    setSelectedIdsState(Array.from(next));
  }, []);

  const isSelected = useCallback((id: T) => selectedSet.has(id), [selectedSet]);

  const toggleSelection = useCallback((id: T) => {
    setSelectedIdsState((prev) => {
      const exists = prev.includes(id);
      if (exists) {
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
    setActiveId(id);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIdsState([]);
    setActiveId(null);
  }, []);

  return {
    selectedIds,
    selectedSet,
    activeId,
    setActiveId,
    setSelectedIds,
    isSelected,
    toggleSelection,
    clearSelection,
  };
}
