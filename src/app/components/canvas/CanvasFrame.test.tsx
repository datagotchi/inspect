import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { CanvasFrame } from "./CanvasFrame";
import { useFullscreen } from "@/hooks/useFullscreen";

jest.mock("@/hooks/useFullscreen", () => ({
  useFullscreen: jest.fn(),
}));

describe("CanvasFrame", () => {
  const mockToggleFullscreen = jest.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders windowed state by default, passes ref to useFullscreen, and triggers toggleFullscreen", () => {
    (useFullscreen as jest.Mock).mockReturnValue({
      isFullscreen: false,
      toggleFullscreen: mockToggleFullscreen,
    });

    const { container } = render(
      <CanvasFrame>
        {({ isFullscreen, toggleFullscreen }) => (
          <button type="button" onClick={() => void toggleFullscreen()}>
            {isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
          </button>
        )}
      </CanvasFrame>,
    );

    const frameDiv = container.firstElementChild as HTMLDivElement;
    expect(frameDiv).toHaveClass("w-full", "flex", "flex-col", "gap-2");
    expect(useFullscreen).toHaveBeenCalledWith(
      expect.objectContaining({ current: frameDiv }),
    );

    const button = screen.getByRole("button", { name: "Enter Fullscreen" });
    fireEvent.click(button);
    expect(mockToggleFullscreen).toHaveBeenCalledTimes(1);
  });

  it("applies fullscreenClassName and custom className when isFullscreen is true", () => {
    (useFullscreen as jest.Mock).mockReturnValue({
      isFullscreen: true,
      toggleFullscreen: mockToggleFullscreen,
    });

    const { container } = render(
      <CanvasFrame
        className="custom-windowed"
        fullscreenClassName="custom-fullscreen"
      >
        {({ isFullscreen }) => (
          <span>{isFullscreen ? "Fullscreen Active" : "Windowed"}</span>
        )}
      </CanvasFrame>,
    );

    const frameDiv = container.firstElementChild as HTMLDivElement;
    expect(frameDiv).toHaveClass("custom-fullscreen");
    expect(frameDiv).not.toHaveClass("custom-windowed");
    expect(screen.getByText("Fullscreen Active")).toBeInTheDocument();
  });
});
