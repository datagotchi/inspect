/** @jest-environment node */

import React from "react";
import { NextRequest } from "next/server";
import { headers } from "next/headers";

import WorkflowsPage from "./page";
import { getWorkflows } from "./functions";
import { GET as GETUserFromServer } from "@/app/api/users/[id]/route";
import { getAuthUser } from "../functions";

jest.mock("./functions", () => ({
  getWorkflows: jest.fn(),
}));

jest.mock("@/app/api/users/[id]/route", () => ({
  GET: jest.fn(),
}));

jest.mock("../functions", () => ({
  getAuthUser: jest.fn(),
}));

jest.mock("next/headers", () => ({
  headers: jest.fn(),
}));

jest.mock("./ClientSidePage", () => {
  return function MockClientSidePage() {
    return null;
  };
});

describe("WorkflowsPage", () => {
  const mockHeaders = {
    get: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (headers as jest.Mock).mockResolvedValue(mockHeaders);
  });

  it("fetches the data before returning a client-side component", async () => {
    const mockUser = { id: "1", name: "Test User" };
    const mockWorkflows = [{ id: "wf_1", title: "Test Workflows" }];

    (getAuthUser as jest.Mock).mockResolvedValueOnce({ id: "1" });
    (GETUserFromServer as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValueOnce(mockUser),
    });
    (getWorkflows as jest.Mock).mockResolvedValueOnce(mockWorkflows);

    const ui = await WorkflowsPage();

    expect(GETUserFromServer).toHaveBeenCalledTimes(1);
    expect(GETUserFromServer).toHaveBeenCalledWith(expect.any(NextRequest), {
      params: expect.any(Promise),
    });
    await expect(
      (GETUserFromServer as jest.Mock).mock.calls[0][1].params,
    ).resolves.toEqual({ id: "1" });

    expect(getWorkflows).toHaveBeenCalledWith({
      userId: "1",
      offset: 0,
      limit: 20,
    });

    expect(
      (ui as React.ReactElement<{ workflows: unknown; currentUser: unknown }>)
        .props,
    ).toEqual({
      workflows: mockWorkflows,
      currentUser: mockUser,
    });
  });
});
