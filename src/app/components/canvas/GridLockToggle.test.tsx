import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { GridLockToggle } from "./GridLockToggle";

describe("GridLockToggle", () => {
  it("renders default label and unchecked state, then calls onChange when toggled on", () => {
    const onChange = jest.fn();
    render(<GridLockToggle checked={false} onChange={onChange} />);

    const checkbox = screen.getByRole("checkbox", { name: "Snap to grid" });
    expect(checkbox).not.toBeChecked();

    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("renders custom label, custom className, and checked state, then toggles off", () => {
    const onChange = jest.fn();
    const { container } = render(
      <GridLockToggle
        checked={true}
        onChange={onChange}
        label="Lock to 24px grid"
        className="custom-toggle"
      />,
    );

    const labelEl = container.querySelector("label");
    expect(labelEl).toHaveClass("custom-toggle");

    const checkbox = screen.getByRole("checkbox", {
      name: "Lock to 24px grid",
    });
    expect(checkbox).toBeChecked();

    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(false);
  });
});
