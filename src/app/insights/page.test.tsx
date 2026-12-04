/** @jest-environment node */

import React from "react";
import { NextRequest } from "next/server";
import { cookies, headers } from "next/headers";

import InsightPage from "./page";
import { getInsights } from "./functions";
import { GET as GETUserFromServer } from "@/app/api/users/[id]/route";
import { getAuthUser } from "../functions";

jest.mock("next/headers", () => ({
  cookies: jest.fn(),
  headers: jest.fn(),
}));

jest.mock("./functions", () => ({
  getInsights: jest.fn(),
}));

jest.mock("@/app/api/users/[id]/route", () => ({
  GET: jest.fn(),
}));

jest.mock("../functions", () => ({
  getAuthUser: jest.fn(),
}));

jest.mock("./ClientSidePage", () => {
  return function MockClientSidePage() {
    return null;
  };
});

describe("InsightsPage", () => {
  const mockUser = { id: "1", name: "Test User" };
  const mockInsights = [{ id: "1", title: "First Insight" }];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("fetches the data before returning a client-side component", async () => {
    (headers as jest.Mock).mockResolvedValueOnce({
      get: jest.fn((key: string) =>
        key === "x-origin" ? "test-origin" : null,
      ),
    });

    (cookies as jest.Mock).mockResolvedValueOnce({
      get: jest.fn((name: string) =>
        name === "token" ? { value: "test-token" } : undefined,
      ),
    });

    (getAuthUser as jest.Mock).mockResolvedValueOnce({ id: mockUser.id });

    (GETUserFromServer as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValueOnce(mockUser),
    });

    (getInsights as jest.Mock).mockResolvedValueOnce(mockInsights);

    const ui = await InsightPage();

    expect(GETUserFromServer).toHaveBeenCalledWith(
      new NextRequest("http://localhost:3000"),
      { params: expect.any(Promise) },
    );

    const expectedSearchParams = new URLSearchParams(
      "offset=0&limit=20&parents=true&children=true&evidence=true",
    );
    expectedSearchParams.sort();

    expect(getInsights).toHaveBeenCalledWith(
      "test-origin",
      "test-token",
      expectedSearchParams,
    );

    expect(
      (ui as React.ReactElement<{ currentUser: unknown; insights: unknown }>)
        .props,
    ).toEqual({
      currentUser: mockUser,
      insights: mockInsights,
    });
  });
});
