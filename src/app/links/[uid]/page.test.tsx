/**
 * @jest-environment node
 */
import Linkpage, { generateMetadata } from "./page";
import { GET as GETUserFromServer } from "@/app/api/users/[id]/route";
import { GET as GETLinkFromServer } from "@/app/api/links/[uid]/route";

jest.mock("../../OJS-SSR-functions");
jest.mock("next/headers", () => ({
  headers: jest.fn(() => ({
    get: jest.fn((key) => {
      if (key == "x-origin") return "http://localhost";
      if (key == "x-url") return "http://localhost/test-url";
      if (key == "x-authUser") return JSON.stringify({ id: "123" });
    }),
  })),
  cookies: jest.fn(() => ({
    get: jest.fn(() => ({ value: "test-token" })),
  })),
}));

describe("Linkpage", () => {
  it("returns the ClientSidePage after getting link and user data", async () => {
    const mockGetLinkFromServer = GETLinkFromServer as jest.Mock;
    const mockLink = {
      id: "link-id",
      title: "Test Link",
    };
    mockGetLinkFromServer.mockResolvedValue(mockLink);
    const mockGetUserFromServer = GETUserFromServer as jest.Mock;
    const mockUser = {
      id: "user-id",
      name: "Test User",
    };
    mockGetUserFromServer.mockResolvedValue(mockUser);

    const props = { params: Promise.resolve({ id: 1 }) };
    const response = await Linkpage(props);

    expect(response.props).toEqual({
      linkInput: mockLink,
      currentUser: mockUser,
    });
    expect(mockGetLinkFromServer).toHaveBeenCalledWith(1);
    expect(mockGetUserFromServer).toHaveBeenCalledWith("123");
  });

  it("renders no summary message when link is not found", async () => {
    (GETLinkFromServer as jest.Mock).mockResolvedValue(null);

    const props = { params: Promise.resolve({ id: 1 }) };
    const response = await Linkpage(props);

    expect(response.props.children).toEqual("No link with this ID");
  });
});

describe("generateMetadata", () => {
  it("generates metadata for link", async () => {
    const link = { title: "Test Link", imageUrl: "http://test.com/image.jpg" };
    const mockGetLinkFromServer = GETLinkFromServer as jest.Mock;
    mockGetLinkFromServer.mockResolvedValue(link);

    const params = { id: 1 };
    const metadata = await generateMetadata({
      params: Promise.resolve(params),
    });

    expect(metadata).toEqual({
      openGraph: {
        url: "http://localhost/test-url",
        type: "article",
        title: "Test Link",
        description: "",
        images: "http://test.com/image.jpg",
        locale: "en_US",
      },
      twitter: {
        creator: "@bobstark",
      },
    });
    expect(mockGetLinkFromServer).toHaveBeenCalledWith(1);
  });

  it("returns undefined metadata when link is not found", async () => {
    const mockGetLinkFromServer = GETLinkFromServer as jest.Mock;
    mockGetLinkFromServer.mockResolvedValue(null);

    const params = { id: 1 };
    const metadata = await generateMetadata({
      params: Promise.resolve(params),
    });

    expect(metadata).toBeUndefined();
    expect(mockGetLinkFromServer).toHaveBeenCalledWith(1);
  });
});
