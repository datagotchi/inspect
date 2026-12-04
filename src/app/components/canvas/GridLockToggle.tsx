"use client";

import React from "react";

interface GridLockToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  className?: string;
}

export function GridLockToggle({
  checked,
  onChange,
  label = "Snap to grid",
  className = "",
}: GridLockToggleProps) {
  return (
    <label
      className={`flex items-center gap-1.5 text-xs text-neutral-700 cursor-pointer select-none ${className}`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="rounded border-neutral-300"
      />
      {label}
    </label>
  );
}
