import { act, renderHook } from "@testing-library/react";

import { DEFAULT_GRID_SIZE, GridSnap, snapCoordinate } from "./GridSnap";

describe("snapCoordinate", () => {
  it("returns the original value when snapping is disabled", () => {
    expect(snapCoordinate(37, false)).toBe(37);
    expect(snapCoordinate(37, false, 16)).toBe(37);
  });

  it("rounds to the nearest multiple of DEFAULT_GRID_SIZE or custom gridSize when enabled", () => {
    expect(DEFAULT_GRID_SIZE).toBe(24);
    expect(snapCoordinate(35, true)).toBe(24);
    expect(snapCoordinate(36, true)).toBe(48);
    expect(snapCoordinate(-13, true)).toBe(-24);
    expect(snapCoordinate(15, true, 10)).toBe(20);
  });
});

describe("GridSnap hook", () => {
  it("initializes defaults, snaps coordinates and points, and computes gridStyle", () => {
    const { result } = renderHook(() => GridSnap());

    expect(result.current.gridSize).toBe(24);
    expect(result.current.snapEnabled).toBe(true);
    expect(result.current.snap(36)).toBe(48);
    expect(result.current.snapPoint(36, 10)).toEqual({ x: 48, y: 0 });
    expect(result.current.gridStyle).toEqual({
      backgroundImage:
        "radial-gradient(circle, rgba(115, 115, 115, 0.25) 1px, transparent 1px)",
      backgroundSize: "24px 24px",
      backgroundPosition: "0px 0px",
    });
  });

  it("respects custom options and toggles snapping via setSnapEnabled", () => {
    const { result } = renderHook(() =>
      GridSnap({
        gridSize: 20,
        initialSnapEnabled: false,
        pan: { x: 12, y: -8 },
        zoom: 1.5,
      }),
    );

    expect(result.current.snapEnabled).toBe(false);
    expect(result.current.snap(27)).toBe(27);
    expect(result.current.snapPoint(27, 33)).toEqual({ x: 27, y: 33 });
    expect(result.current.gridStyle).toEqual({
      backgroundImage:
        "radial-gradient(circle, rgba(115, 115, 115, 0.25) 1px, transparent 1px)",
      backgroundSize: "30px 30px",
      backgroundPosition: "12px -8px",
    });

    act(() => {
      result.current.setSnapEnabled(true);
    });

    expect(result.current.snapEnabled).toBe(true);
    expect(result.current.snap(27)).toBe(20);
    expect(result.current.snapPoint(27, 33)).toEqual({ x: 20, y: 40 });
  });
});
