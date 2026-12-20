/** @jest-environment node */

import { getWorkflows, getWorkflow } from "./functions";
import { WorkflowOJSModel } from "../api/models/workflows";

jest.mock("@/api/postgres", () => ({}));

jest.mock("../api/models/workflows", () => ({
  WorkflowOJSModel: {
    query: jest.fn(),
  },
}));

describe("workflows/functions", () => {
  const mockQueryBuilder = {
    where: jest.fn().mockReturnThis(),
    withGraphFetched: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    offset: jest.fn().mockReturnThis(),
    limit: jest.fn(),
    findOne: jest.fn().mockReturnThis(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockQueryBuilder.where.mockReturnThis();
    mockQueryBuilder.withGraphFetched.mockReturnThis();
    mockQueryBuilder.orderBy.mockReturnThis();
    mockQueryBuilder.offset.mockReturnThis();
    mockQueryBuilder.findOne.mockReturnThis();
    (WorkflowOJSModel.query as jest.Mock).mockReturnValue(mockQueryBuilder);
  });

  describe("getWorkflows", () => {
    it("fetches and serializes workflows with default pagination", async () => {
      const mockWorkflows = [
        { id: 1, name: "Workflow A", user_id: 7 },
        { id: 2, name: "Workflow B", user_id: 7 },
      ];
      mockQueryBuilder.limit.mockResolvedValueOnce(mockWorkflows);

      const result = await getWorkflows({ userId: 7 });

      expect(WorkflowOJSModel.query).toHaveBeenCalledTimes(1);
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        "workflows.user_id",
        7,
      );
      expect(mockQueryBuilder.withGraphFetched).toHaveBeenCalledWith("user");
      expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith(
        "created_at",
        "desc",
      );
      expect(mockQueryBuilder.offset).toHaveBeenCalledWith(0);
      expect(mockQueryBuilder.limit).toHaveBeenCalledWith(20);
      expect(result).toEqual(mockWorkflows);
    });

    it("applies custom offset and limit parameters", async () => {
      mockQueryBuilder.limit.mockResolvedValueOnce([]);

      await getWorkflows({ userId: 7, offset: 40, limit: 10 });

      expect(mockQueryBuilder.offset).toHaveBeenCalledWith(40);
      expect(mockQueryBuilder.limit).toHaveBeenCalledWith(10);
    });

    it("returns an empty array when the query throws", async () => {
      const consoleSpy = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockQueryBuilder.limit.mockRejectedValueOnce(new Error("DB offline"));

      const result = await getWorkflows({ userId: 7 });

      expect(result).toEqual([]);
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error fetching workflows in SSR:",
        expect.any(Error),
      );
      consoleSpy.mockRestore();
    });
  });

  describe("getWorkflow", () => {
    it("fetches and serializes a single workflow with graph relations", async () => {
      const mockWorkflow = {
        id: 21,
        name: "Sensemaking Flow",
        user_id: 7,
        nodes: [],
        links: [],
      };
      mockQueryBuilder.withGraphFetched.mockResolvedValueOnce(mockWorkflow);

      const result = await getWorkflow(21, 7);

      expect(WorkflowOJSModel.query).toHaveBeenCalledTimes(1);
      expect(mockQueryBuilder.findOne).toHaveBeenCalledWith({
        id: 21,
        user_id: 7,
      });
      expect(mockQueryBuilder.withGraphFetched).toHaveBeenCalledWith(
        "[nodes.[nodeType, metadata], links]",
      );
      expect(result).toEqual(mockWorkflow);
    });

    it("returns null when no matching workflow exists", async () => {
      mockQueryBuilder.withGraphFetched.mockResolvedValueOnce(undefined);

      const result = await getWorkflow(999, 7);

      expect(result).toBeNull();
    });

    it("returns null when the query throws", async () => {
      const consoleSpy = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockQueryBuilder.withGraphFetched.mockRejectedValueOnce(
        new Error("Query failed"),
      );

      const result = await getWorkflow(21, 7);

      expect(result).toBeNull();
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error fetching workflow 21 in SSR:",
        expect.any(Error),
      );
      consoleSpy.mockRestore();
    });
  });
});
