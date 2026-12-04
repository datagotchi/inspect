/** @jest-environment node */

import { NextRequest } from "next/server";
import { headers } from "next/headers";

import Linkpage, { generateMetadata } from "./page";
import { GET as getLinkFromServer } from "@/app/api/links/[uid]/route";
import { GET as getUserFromServer } from "@/app/api/users/[id]/route";
import { getAuthUser } from "../../functions";

jest.mock("next/headers");
jest.mock("@/app/api/links/[uid]/route");
jest.mock("@/app/api/users/[id]/route");
jest.mock("../../functions");
jest.mock("./ClientSidePage");

describe("Linkpage", () => {
  const mockHeaders = {
    get: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (headers as jest.Mock).mockResolvedValue(mockHeaders);
  });

  it("returns the ClientSidePage after getting link and user data", async () => {
    const mockLink = {
      id: "link-id",
      title: "Test Link",
      imageUrl: "http://test.com/image.jpg",
    };
    const mockUser = {
      id: "1",
      name: "Test User",
    };

    (getAuthUser as jest.Mock).mockResolvedValueOnce({ id: "1" });
    (getLinkFromServer as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValueOnce(mockLink),
    });
    (getUserFromServer as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValueOnce(mockUser),
    });

    const response = await Linkpage({
      params: Promise.resolve({ id: 123 }),
    });

    expect(
      (
        response as unknown as {
          props: { linkInput: unknown; currentUser: unknown };
        }
      ).props,
    ).toEqual({
      linkInput: mockLink,
      currentUser: mockUser,
    });

    expect(getLinkFromServer).toHaveBeenCalledTimes(1);
    expect(getLinkFromServer).toHaveBeenCalledWith(expect.any(NextRequest), {
      params: expect.any(Promise),
    });
    await expect(
      (getLinkFromServer as jest.Mock).mock.calls[0][1].params,
    ).resolves.toEqual({ id: "123" });

    expect(getUserFromServer).toHaveBeenCalledTimes(1);
    expect(getUserFromServer).toHaveBeenCalledWith(expect.any(NextRequest), {
      params: expect.any(Promise),
    });
    await expect(
      (getUserFromServer as jest.Mock).mock.calls[0][1].params,
    ).resolves.toEqual({ id: "1" });
  });

  it("renders no summary message when link is not found", async () => {
    (getLinkFromServer as jest.Mock).mockResolvedValueOnce({
      ok: false,
      json: jest.fn().mockResolvedValueOnce(null),
    });
    (getAuthUser as jest.Mock).mockResolvedValueOnce(null);

    const response = await Linkpage({
      params: Promise.resolve({ id: 123 }),
    });

    expect(
      (response as unknown as { props: { children: string } }).props,
    ).toEqual({
      children: "No link with this ID",
    });

    expect(getLinkFromServer).toHaveBeenCalledWith(expect.any(NextRequest), {
      params: expect.any(Promise),
    });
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

  it("generates metadata for link", async () => {
    const mockLink = {
      id: "link-id",
      title: "Test Link",
      imageUrl: "http://test.com/image.jpg",
    };

    mockHeaders.get.mockReturnValueOnce("http://localhost/test-url");
    (getLinkFromServer as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValueOnce(mockLink),
    });

    const metadata = await generateMetadata({
      params: Promise.resolve({ id: 123 }),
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
  });

  it("returns undefined metadata when link is not found", async () => {
    mockHeaders.get.mockReturnValueOnce(null);
    (getLinkFromServer as jest.Mock).mockResolvedValueOnce({
      ok: false,
      json: jest.fn().mockResolvedValueOnce(null),
    });

    const metadata = await generateMetadata({
      params: Promise.resolve({ id: 123 }),
    });

    expect(metadata).toBeUndefined();
  });
});
