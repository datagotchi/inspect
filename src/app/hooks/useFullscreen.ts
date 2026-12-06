"use client";

import { useEffect, useState, useCallback, type RefObject } from "react";

export function useFullscreen<T extends HTMLElement = HTMLDivElement>(
  targetRef: RefObject<T | null>,
) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(document.fullscreenElement === targetRef.current);
    };
    document.addEventListener("fullscreenchange", handleChange);
    return () => document.removeEventListener("fullscreenchange", handleChange);
  }, [targetRef]);

  const toggleFullscreen = useCallback(async () => {
    const el = targetRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  }, [targetRef]);

  return { isFullscreen, toggleFullscreen };
}
