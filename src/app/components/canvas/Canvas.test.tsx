import React, { useContext } from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { Canvas } from "./Canvas";
import {
  CanvasContext,
  type CanvasContextValue,
} from "@/contexts/CanvasContext";

function ContextProbe({
  onContext,
}: {
  onContext: (ctx: CanvasContextValue) => void;
}) {
  const ctx = useContext(CanvasContext);
  onContext(ctx);
  return (
    <div data-testid="context-probe">
      {ctx.svg && ctx.zoomGroup ? "ready" : "pending"}:{ctx.viewport.x},
      {ctx.viewport.y},{ctx.viewport.k}
    </div>
  );
}

describe("Canvas", () => {
  let latestContext: CanvasContextValue | undefined;

  beforeEach(() => {
    latestContext = undefined;
  });

  it("renders default SVG dimensions, zoom group, and populates CanvasContext", () => {
    const onViewportChange = jest.fn();

    const { container } = render(
      <Canvas onViewportChange={onViewportChange}>
        <ContextProbe
          onContext={(ctx) => {
            latestContext = ctx;
          }}
        />
      </Canvas>,
    );

    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("viewBox", "0 0 1200 800");
    expect(svg).toHaveClass("w-full", "h-full", "cursor-grab");

    const zoomGroup = svg?.querySelector("g.zoom-container");
    expect(zoomGroup).not.toBeNull();
    expect(zoomGroup).toHaveAttribute(
      "transform",
      "translate(600,60) scale(1)",
    );

    expect(screen.getByTestId("context-probe")).toHaveTextContent(
      "ready:600,60,1",
    );
    expect(latestContext?.svg?.node()).toBe(svg);
    expect(latestContext?.zoomGroup?.node()).toBe(zoomGroup);
    expect(onViewportChange).toHaveBeenCalledWith({ x: 600, y: 60, k: 1 });
  });
});
