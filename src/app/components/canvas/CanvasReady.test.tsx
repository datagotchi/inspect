import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { CanvasReady } from "./CanvasReady";

describe("CanvasReady", () => {
  it("renders default loading overlay with custom label and hides pointer events when not ready", () => {
    const { container } = render(
      <CanvasReady
        ready={false}
        label="Loading graph nodes..."
        className="h-96"
      >
        <div data-testid="canvas-content">Graph Body</div>
      </CanvasReady>,
    );

    const outer = container.firstElementChild as HTMLDivElement;
    expect(outer).toHaveClass("relative", "w-full", "h-96");

    expect(screen.getByText("Loading graph nodes...")).toBeInTheDocument();

    const content = screen.getByTestId("canvas-content");
    expect(content).toBeInTheDocument();
    expect(content.parentElement).toHaveClass(
      "opacity-0",
      "pointer-events-none",
    );
  });

  it("renders custom fallback when provided and ready is false", () => {
    render(
      <CanvasReady
        ready={false}
        fallback={<div data-testid="custom-fallback">Custom Spinner</div>}
      >
        <div>Graph Body</div>
      </CanvasReady>,
    );

    expect(screen.getByTestId("custom-fallback")).toHaveTextContent(
      "Custom Spinner",
    );
    expect(screen.queryByText("Restoring canvas layout...")).toBeNull();
  });

  it("hides overlay and enables pointer events with full opacity when ready is true", () => {
    render(
      <CanvasReady ready={true}>
        <div data-testid="canvas-content">Interactive Graph</div>
      </CanvasReady>,
    );

    expect(screen.queryByText("Restoring canvas layout...")).toBeNull();
    const content = screen.getByTestId("canvas-content");
    expect(content.parentElement).toHaveClass("opacity-100");
    expect(content.parentElement).not.toHaveClass("pointer-events-none");
  });
});
