/** @jest-environment node */

import React from "react";
import { headers } from "next/headers";

import WorkflowPage from "./page";
import { getWorkflow } from "../functions";
import { getAuthUser } from "@/app/functions";

jest.mock("next/headers", () => ({
  headers: jest.fn(),
}));

jest.mock("../functions", () => ({
  getWorkflow: jest.fn(),
}));

jest.mock("@/app/functions", () => ({
  getAuthUser: jest.fn(),
}));

jest.mock("./ClientSidePage", () => {
  return function MockClientSidePage() {
    return null;
  };
});

describe("WorkflowPage", () => {
  const mockHeaders = {
    get: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (headers as jest.Mock).mockResolvedValue(mockHeaders);
  });

  it("renders ClientSidePage when authenticated and workflow is found", async () => {
    const mockWorkflow = { id: 21, name: "Test Workflow" };

    (getAuthUser as jest.Mock).mockResolvedValueOnce({ id: "2" });
    (getWorkflow as jest.Mock).mockResolvedValueOnce(mockWorkflow);

    const ui = await WorkflowPage({
      params: Promise.resolve({ id: "21" }),
    });

    expect(getAuthUser).toHaveBeenCalledWith(headers);
    expect(getWorkflow).toHaveBeenCalledWith(21, "2");
    expect((ui as React.ReactElement<{ workflow: unknown }>).props).toEqual({
      workflow: mockWorkflow,
    });
  });

  it("renders anonymous message when user is not authenticated", async () => {
    (getAuthUser as jest.Mock).mockResolvedValueOnce(null);

    const ui = await WorkflowPage({
      params: Promise.resolve({ id: "21" }),
    });

    expect(getWorkflow).not.toHaveBeenCalled();
    expect((ui as React.ReactElement<{ children: string }>).props).toEqual({
      children:
        "No workflows available for anonymous users. Please Login or Register.",
    });
  });

  it("renders not found message when workflow does not exist", async () => {
    (getAuthUser as jest.Mock).mockResolvedValueOnce({ id: "2" });
    (getWorkflow as jest.Mock).mockResolvedValueOnce(null);

    const ui = await WorkflowPage({
      params: Promise.resolve({ id: "999" }),
    });

    expect(getWorkflow).toHaveBeenCalledWith(999, "2");
    expect((ui as React.ReactElement<{ children: string }>).props).toEqual({
      children: "Workflow not found.",
    });
  });
});
