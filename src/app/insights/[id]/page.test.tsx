/**
 * @jest-environment node
 */
import { cookies, headers } from "next/headers";

import InsightPage, { generateMetadata } from "./page";
import { GET as GETInsightFromServer } from "@/app/api/insights/[id]/route";
import { GET as GETUserFromServer } from "@/app/api/insights/[id]/route";

jest.mock("next/headers");
jest.mock("@/app/api/insights/[id]/route");
jest.mock("@/app/api/users/[id]/route");
jest.mock("../functions");
jest.mock("./ClientSidePage");

describe("GET /insights/id SSR page", () => {
  const mockHeaders = {
    get: jest.fn().mockImplementation((key) => {
      if (key == "x-origin") {
        return "origin";
      } else if (key == "x-authUser") {
        return JSON.stringify({ id: 1 });
      }
    }),
  };
  const mockCookies = {
    get: jest.fn().mockReturnValue({ value: "token" }),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (headers as jest.Mock).mockReturnValue(mockHeaders);
    (cookies as jest.Mock).mockReturnValue(mockCookies);
  });

  it("should render the InsightPage with insight data", async () => {
    const mockInsight = {
      id: 1,
      title: "Test Insight",
      evidence: [],
      parent_uids: ["456"],
      children: [],
    };
    const mockUser = { id: 4 };

    (GETInsightFromServer as jest.Mock).mockResolvedValueOnce(mockInsight);
    (GETUserFromServer as jest.Mock).mockResolvedValue(mockUser);

    const result = await InsightPage({
      params: Promise.resolve({ id: 123 }),
    });
    expect(result.props).toEqual({
      insight: mockInsight,
      currentUser: mockUser,
    });

    expect(GETInsightFromServer).toHaveBeenCalledTimes(1);
    expect(GETInsightFromServer).toHaveBeenCalledWith({ id: 123 });
    expect(GETUserFromServer).toHaveBeenCalledWith(1);
  });

  it("should return an error message when the insight is not found via ID", async () => {
    (GETInsightFromServer as jest.Mock).mockResolvedValue(null);

    const result = await InsightPage({
      params: Promise.resolve({ id: 123 }),
    });

    expect(result.props).toEqual({
      children: "No insight with that ID found.",
    });

    expect(GETInsightFromServer).toHaveBeenCalledWith({ id: 123 });
  });
});

describe("generateMetadata", () => {
  const mockHeaders = {
    get: jest.fn().mockImplementation((key) => {
      if (key == "x-origin") {
        return "origin";
      } else if (key == "x-url") {
        return "http://localhost/insight/123";
      }
    }),
  };
  const mockCookies = {
    get: jest.fn().mockReturnValue({ value: "token" }),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (headers as jest.Mock).mockReturnValue(mockHeaders);
    (cookies as jest.Mock).mockReturnValue(mockCookies);
  });

  it("should generate metadata for an insight", async () => {
    const mockInsight = {
      id: 123,
      title: "Test Insight",
      evidence: [{ summary_id: 1 }, { summary_id: 2 }, { summary_id: 3 }],
      children: [],
    };

    (GETInsightFromServer as jest.Mock).mockResolvedValue(mockInsight);
    mockHeaders.get
      .mockReturnValueOnce("http://localhost")
      .mockReturnValueOnce("http://localhost/insight/123");

    const metadata = await generateMetadata({
      origin: "http://localhost",
      params: Promise.resolve({ id: 123 }),
    });

    expect(metadata).toEqual({
      openGraph: {
        url: "http://localhost",
        type: "article",
        title: "Test Insight",
        description: `📄 3`,
        images: "http://localhost/images/share_image.png",
        locale: "en_US",
      },
      twitter: {
        creator: "@bobstark",
      },
    });
  });

  it("should handle case when insight is not found", async () => {
    (GETInsightFromServer as jest.Mock).mockResolvedValue(null);

    const metadata = await generateMetadata({
      origin: "http://localhost",
      params: Promise.resolve({ id: 123 }),
    });

    expect(metadata).toBeUndefined();
  });
});
