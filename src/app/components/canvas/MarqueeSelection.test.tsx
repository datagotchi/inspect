import React from "react";
import { fireEvent, render } from "@testing-library/react";
import * as d3 from "d3";

import {
  CanvasMarquee,
  PositionedItem,
  selectItemsInRect,
} from "./MarqueeSelection";
import {
  CanvasContext,
  type CanvasContextValue,
} from "@/contexts/CanvasContext";

describe("selectItemsInRect", () => {
  const items: PositionedItem[] = [
    { id: 1, x: 10, y: 10 }, // default 180x80 -> x:[10,190], y:[10,90]
    { id: "n2", x: 250, y: 200, width: 50, height: 40 },
    { id: 3, x: 500, y: 500, width: 100, height: 100 },
  ];

  it("returns items overlapping the selection rectangle", () => {
    expect(
      selectItemsInRect(items, { x: 0, y: 0, width: 100, height: 100 }),
    ).toEqual([1]);

    expect(
      selectItemsInRect(items, { x: 150, y: 50, width: 150, height: 200 }),
    ).toEqual([1, "n2"]);
  });

  it("returns an empty array when no items intersect the rectangle", () => {
    expect(
      selectItemsInRect(items, { x: 900, y: 900, width: 50, height: 50 }),
    ).toEqual([]);
  });
});

describe("CanvasMarquee", () => {
  function renderWithCanvas(ui: React.ReactElement, value: CanvasContextValue) {
    return render(
      <CanvasContext.Provider value={value}>{ui}</CanvasContext.Provider>,
    );
  }

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("renders null when canvas context has no svg or zoomGroup", () => {
    const onSelectionChange = jest.fn();
    const { container } = renderWithCanvas(
      <CanvasMarquee
        items={[{ id: 1, x: 10, y: 10 }]}
        selectedIds={new Set()}
        onSelectionChange={onSelectionChange}
      />,
      {
        svg: null,
        zoomGroup: null,
        viewport: { x: 0, y: 0, k: 1 },
      },
    );

    expect(container.firstChild).toBeNull();
  });

  it("selects overlapping items on shift-drag and merges with existing selectedIds", () => {
    const svgEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const gEl = document.createElementNS("http://www.w3.org/2000/svg", "g");
    svgEl.appendChild(gEl);

    const onSelectionChange = jest.fn();
    const items: PositionedItem[] = [
      { id: 1, x: 20, y: 20, width: 60, height: 40 },
      { id: 2, x: 300, y: 300, width: 60, height: 40 },
    ];

    jest.spyOn(d3, "zoomTransform").mockReturnValue(d3.zoomIdentity);
    jest
      .spyOn(d3, "pointer")
      .mockReturnValueOnce([10, 10])
      .mockReturnValueOnce([100, 80])
      .mockReturnValueOnce([100, 80]);

    renderWithCanvas(
      <CanvasMarquee
        items={items}
        selectedIds={new Set([99])}
        onSelectionChange={onSelectionChange}
      />,
      {
        svg: d3.select(svgEl) as unknown as CanvasContextValue["svg"],
        zoomGroup: d3.select(gEl) as unknown as CanvasContextValue["zoomGroup"],
        viewport: { x: 0, y: 0, k: 1 },
      },
    );

    fireEvent.mouseDown(svgEl, { button: 0, shiftKey: true });
    fireEvent(
      window,
      new MouseEvent("mousemove", { clientX: 100, clientY: 80 }),
    );
    fireEvent(
      window,
      new MouseEvent("mouseup", {
        clientX: 100,
        clientY: 80,
        shiftKey: true,
      }),
    );

    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    expect(onSelectionChange).toHaveBeenCalledWith([99, 1]);
  });

  it("ignores non-left clicks, missing shift when required, and ignored selectors", () => {
    const svgEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const ignoredChild = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "circle",
    );
    ignoredChild.setAttribute("class", "workflow-node-group");
    svgEl.appendChild(ignoredChild);

    const gEl = document.createElementNS("http://www.w3.org/2000/svg", "g");
    svgEl.appendChild(gEl);

    const onSelectionChange = jest.fn();

    renderWithCanvas(
      <CanvasMarquee
        items={[{ id: 1, x: 0, y: 0 }]}
        selectedIds={new Set()}
        onSelectionChange={onSelectionChange}
        requireShift={true}
      />,
      {
        svg: d3.select(svgEl) as unknown as CanvasContextValue["svg"],
        zoomGroup: d3.select(gEl) as unknown as CanvasContextValue["zoomGroup"],
        viewport: { x: 0, y: 0, k: 1 },
      },
    );

    // Non-left button
    fireEvent.mouseDown(svgEl, { button: 2, shiftKey: true });
    // Missing shiftKey when requireShift=true
    fireEvent.mouseDown(svgEl, { button: 0, shiftKey: false });
    // Clicking ignored element with shiftKey
    fireEvent.mouseDown(ignoredChild, { button: 0, shiftKey: true });

    fireEvent(window, new MouseEvent("mouseup", { clientX: 50, clientY: 50 }));
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  it("replaces selection when requireShift is false and mouseup has no shiftKey", () => {
    const svgEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const gEl = document.createElementNS("http://www.w3.org/2000/svg", "g");
    svgEl.appendChild(gEl);

    const onSelectionChange = jest.fn();
    jest.spyOn(d3, "zoomTransform").mockReturnValue(d3.zoomIdentity);
    jest
      .spyOn(d3, "pointer")
      .mockReturnValueOnce([0, 0])
      .mockReturnValueOnce([120, 120]);

    renderWithCanvas(
      <CanvasMarquee
        items={[{ id: 7, x: 10, y: 10, width: 50, height: 50 }]}
        selectedIds={new Set([99])}
        onSelectionChange={onSelectionChange}
        requireShift={false}
      />,
      {
        svg: d3.select(svgEl) as unknown as CanvasContextValue["svg"],
        zoomGroup: d3.select(gEl) as unknown as CanvasContextValue["zoomGroup"],
        viewport: { x: 0, y: 0, k: 1 },
      },
    );

    fireEvent.mouseDown(svgEl, { button: 0, shiftKey: false });
    fireEvent(
      window,
      new MouseEvent("mouseup", {
        clientX: 120,
        clientY: 120,
        shiftKey: false,
      }),
    );

    expect(onSelectionChange).toHaveBeenCalledWith([7]);
  });
});
