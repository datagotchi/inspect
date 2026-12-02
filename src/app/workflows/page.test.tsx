/**
 * @jest-environment node
 */
import WorkflowsPage from "./page";
import { getWorkflows } from "./functions";
import { GET as GETUserFromServer } from "@/app/api/users/[id]/route";

jest.mock("./functions", () => ({
  getWorkflows: jest.fn(),
}));

jest.mock("../OJS-SSR-functions", () => ({
  getUserFromServer: jest.fn(),
}));

jest.mock("next/headers", () => ({
  cookies: jest.fn(),
  headers: jest.fn(),
}));

describe("WorkfowsPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("fetches the data before returning a client-side component", async () => {
    const mockUser = { id: 1, name: "Test User" };
    const mockWorkflows = [{ id: 1, title: "Test Workflows" }];

    (GETUserFromServer as jest.Mock).mockResolvedValue(mockUser);
    (getWorkflows as jest.Mock).mockResolvedValue(mockWorkflows);

    const mockHeaders = {
      get: jest.fn().mockImplementation((header) => {
        if (header == "x-origin") return "test-origin";
        if (header == "x-authUser") return JSON.stringify({ id: mockUser.id });
      }),
    };

    const mockCookies = {
      get: jest.fn().mockImplementation((cookie) => {
        if (cookie == "token") return { value: "test-token" };
      }),
    };

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("next/headers").headers.mockReturnValue(mockHeaders);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("next/headers").cookies.mockReturnValue(mockCookies);

    await WorkflowsPage();

    expect(GETUserFromServer).toHaveBeenCalledWith(mockUser.id);
    expect(getWorkflows).toHaveBeenCalledWith(
      "test-origin",
      "test-token",
      expect.any(URLSearchParams),
    );
  });
});
