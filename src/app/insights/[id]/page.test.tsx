/** @jest-environment node */

import { NextRequest } from "next/server";
import { headers } from "next/headers";

import InsightPage, { generateMetadata } from "./page";
import { GET as GETInsightFromServer } from "@/app/api/insights/[id]/route";
import { GET as GETUserFromServer } from "@/app/api/users/[id]/route";
import { getAuthUser } from "../../functions";

jest.mock("next/headers");
jest.mock("@/app/api/insights/[id]/route");
jest.mock("@/app/api/users/[id]/route");
jest.mock("../../functions");
jest.mock("./ClientSidePage");

describe("GET /insights/id SSR page", () => {
  const mockHeaders = {
    get: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (headers as jest.Mock).mockResolvedValue(mockHeaders);
  });

  it("should render the InsightPage with insight data", async () => {
    const mockInsight = {
      id: "1",
      title: "Test Insight",
      evidence: [],
      parent_ids: ["456"],
      children: [],
    };
    const mockUser = { id: "4" };

    mockHeaders.get.mockImplementation((key: string) => {
      if (key === "x-origin") return "origin";
      if (key === "x-authUser") return JSON.stringify({ id: "1" });
      return null;
    });

    (getAuthUser as jest.Mock).mockResolvedValueOnce({ id: "1" });
    (GETInsightFromServer as jest.Mock).mockResolvedValueOnce({
      json: jest.fn().mockResolvedValueOnce(mockInsight),
    });
    (GETUserFromServer as jest.Mock).mockResolvedValueOnce({
      json: jest.fn().mockResolvedValueOnce(mockUser),
    });

    const result = await InsightPage({
      params: Promise.resolve({ id: 123 }),
    });

    expect(
      (
        result as unknown as {
          props: { insight: unknown; currentUser: unknown };
        }
      ).props,
    ).toEqual({
      insight: mockInsight,
      currentUser: mockUser,
    });

    expect(GETInsightFromServer).toHaveBeenCalledTimes(1);
    expect(GETInsightFromServer).toHaveBeenCalledWith(expect.any(NextRequest), {
      params: expect.any(Promise),
    });
    await expect(
      (GETInsightFromServer as jest.Mock).mock.calls[0][1].params,
    ).resolves.toEqual({ id: "123" });

    expect(GETUserFromServer).toHaveBeenCalledTimes(1);
    expect(GETUserFromServer).toHaveBeenCalledWith(expect.any(NextRequest), {
      params: expect.any(Promise),
    });
    await expect(
      (GETUserFromServer as jest.Mock).mock.calls[0][1].params,
    ).resolves.toEqual({ id: "1" });
  });

  it("should return an error message when the insight is not found via ID", async () => {
    (GETInsightFromServer as jest.Mock).mockResolvedValueOnce({
      json: jest.fn().mockResolvedValueOnce(null),
    });

    const result = await InsightPage({
      params: Promise.resolve({ id: 123 }),
    });

    expect(
      (result as unknown as { props: { children: string } }).props,
    ).toEqual({
      children: "No insight with that ID found.",
    });

    expect(GETInsightFromServer).toHaveBeenCalledTimes(1);
    expect(GETInsightFromServer).toHaveBeenCalledWith(expect.any(NextRequest), {
      params: expect.any(Promise),
    });
    await expect(
      (GETInsightFromServer as jest.Mock).mock.calls[0][1].params,
    ).resolves.toEqual({ id: "123" });
  });
});

describe("generateMetadata", () => {
  const mockHeaders = {
    get: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (headers as jest.Mock).mockResolvedValue(mockHeaders);
  });

  it("should generate metadata for an insight", async () => {
    const mockInsight = {
      id: "123",
      title: "Test Insight",
      evidence: [{ summary_id: "1" }, { summary_id: "2" }, { summary_id: "3" }],
      children: [],
    };

    mockHeaders.get.mockReturnValueOnce("http://localhost/insight/123");
    (GETInsightFromServer as jest.Mock).mockResolvedValueOnce({
      json: jest.fn().mockResolvedValueOnce(mockInsight),
    });

    const metadata = await generateMetadata({
      origin: "http://localhost",
      params: Promise.resolve({ id: 123 }),
    });

    expect(metadata).toEqual({
      openGraph: {
        url: "http://localhost/insight/123",
        type: "article",
        title: "Test Insight",
        description: "📄 3",
        images: "http://localhost/images/share_image.png",
        locale: "en_US",
      },
      twitter: {
        creator: "@bobstark",
      },
    });
  });

  it("should handle case when insight is not found", async () => {
    mockHeaders.get.mockReturnValueOnce(null);
    (GETInsightFromServer as jest.Mock).mockResolvedValueOnce({
      json: jest.fn().mockResolvedValueOnce(null),
    });

    const metadata = await generateMetadata({
      origin: "http://localhost",
      params: Promise.resolve({ id: 123 }),
    });

    expect(metadata).toBeUndefined();
  });
});
