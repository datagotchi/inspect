import { headers } from "next/headers";
import {
  getDisabledInsightIds,
  getUnreadSummariesForCurrentUser,
  submitComment,
  deleteComment,
  submitReaction,
  debounce,
  getAuthUser,
  getColumnName,
  getSortFunction,
  serializeWorkflowToJsonLd,
  deserializeJsonLdToWorkflow,
  hasValidAuth,
} from "./functions";
import { Insight, InsightEvidence, User, Workflow } from "./types";
import { NODE_TYPE_REGISTRY, WORKFLOW_JSONLD_SCHEMA } from "./constants";

jest.mock("next/headers");

describe("functions", () => {
  const mockFetch = jest.fn();
  global.fetch = mockFetch;

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("getUnreadSummariesForCurrentUser", () => {
    it("should fetch unread summaries", async () => {
      const mockResponse = [{ id: 1, title: "Summary 1" }];
      mockFetch.mockResolvedValueOnce({
        json: jest.fn().mockResolvedValueOnce(mockResponse),
      });

      const result = await getUnreadSummariesForCurrentUser(
        "http://example.com",
        0,
        "token",
      );
      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith(
        "http://example.com/api/unread_summaries?offset=0&limit=20",
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "x-access-token": "token",
          },
        },
      );
    });
  });

  describe("submitComment", () => {
    const now = new Date().toLocaleDateString();
    const mockResponse = {
      id: 1,
      comment: "Nice post!",
      created_at: now,
      user_id: 1,
    };

    it("should submit a comment for an insight", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: "OK",
        text: jest.fn().mockResolvedValueOnce(JSON.stringify(mockResponse)),
      });

      const result = await submitComment(
        { comment: "Nice post!", insight_id: 1 },
        "token",
      );
      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith("/api/comments", {
        method: "POST",
        body: JSON.stringify({
          comment: "Nice post!",
          insight_id: 1,
          summary_id: undefined,
        }),
        headers: {
          "Content-Type": "application/json",
          "x-access-token": "token",
        },
      });
    });

    it("should submit a comment for a summary", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: "OK",
        text: jest.fn().mockResolvedValueOnce(JSON.stringify(mockResponse)),
      });

      const result = await submitComment(
        { comment: "Nice post!", summary_id: 1 },
        "token",
      );
      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith("/api/comments", {
        method: "POST",
        body: JSON.stringify({
          comment: "Nice post!",
          insight_id: undefined,
          summary_id: 1,
        }),
        headers: {
          "Content-Type": "application/json",
          "x-access-token": "token",
        },
      });
    });

    it("throws error message from JSON body when submitComment fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: "Bad Request",
        text: jest
          .fn()
          .mockResolvedValueOnce(JSON.stringify({ message: "Comment empty" })),
      });

      await expect(
        submitComment({ comment: "", insight_id: 1 }, "token"),
      ).rejects.toThrow("Comment empty");
    });

    it("throws fallback error when submitComment returns non-JSON error", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: "",
        text: jest.fn().mockResolvedValueOnce("not-valid-json"),
      });

      await expect(
        submitComment({ comment: "Hi", insight_id: 1 }, "token"),
      ).rejects.toThrow("Unable to save comment.");
    });
  });

  describe("deleteComment", () => {
    it("should delete a comment", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: jest.fn().mockResolvedValueOnce(""),
      });

      const result = await deleteComment({ id: "1" }, "token");
      expect(mockFetch).toHaveBeenCalledWith("/api/comments/1", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-access-token": "token",
        },
      });
      expect(result).toBe(true);
    });

    it("throws error message from body or fallback when deleteComment fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 403,
        statusText: "Forbidden",
        text: jest
          .fn()
          .mockResolvedValueOnce(JSON.stringify({ statusText: "Not owner" })),
      });

      await expect(deleteComment({ id: "1" }, "token")).rejects.toThrow(
        "Not owner",
      );

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: "",
        text: jest.fn().mockResolvedValueOnce(""),
      });

      await expect(deleteComment({ id: "1" }, "token")).rejects.toThrow(
        "Unable to delete comment.",
      );
    });
  });

  describe("submitReaction", () => {
    it("should submit a reaction", async () => {
      const mockResponse = { reaction: "😬" };
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: "OK",
        text: jest.fn().mockResolvedValueOnce(JSON.stringify(mockResponse)),
      });

      const result = await submitReaction(
        { reaction: "😬", insight_id: 1, summary_id: 2 },
        "token",
      );
      expect(result).toEqual({ reaction: "😬" });
      expect(mockFetch).toHaveBeenCalledWith("/api/reactions", {
        method: "POST",
        body: JSON.stringify({ reaction: "😬", insight_id: 1, summary_id: 2 }),
        headers: {
          "Content-Type": "application/json",
          "x-access-token": "token",
        },
      });
    });

    it("throws error when submitReaction fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        statusText: "",
        text: jest.fn().mockResolvedValueOnce(""),
      });

      await expect(
        submitReaction({ reaction: "😬", insight_id: 1 }, "token"),
      ).rejects.toThrow("Unable to save reaction.");
    });
  });

  describe("debounce", () => {
    jest.useFakeTimers();

    it("should debounce a function and reset timer on repeated calls", () => {
      const func1 = jest.fn();
      const func2 = jest.fn();

      debounce({ func: func1, key: "search", wait: 300 });
      jest.advanceTimersByTime(150);
      debounce({ func: func2, key: "search", wait: 300 });

      jest.advanceTimersByTime(200);
      expect(func1).not.toHaveBeenCalled();
      expect(func2).not.toHaveBeenCalled();

      jest.advanceTimersByTime(100);
      expect(func1).not.toHaveBeenCalled();
      expect(func2).toHaveBeenCalledTimes(1);
    });
  });

  describe("getDisabledInsightIds", () => {
    it("should fetch disabled insight ids", () => {
      const mockPotentialInsights = [
        {
          id: 1,
          title: "Insight 1",
          evidence: [{ summary_id: 1 }],
        },
        {
          id: 2,
          title: "Insight 2",
          evidence: [{ summary_id: 1 }, { summary_id: 2 }],
        },
        {
          id: 3,
          title: "Insight without evidence",
        },
      ];
      const mockSelectedCitations = [{ id: 1, title: "Link 1", summary_id: 2 }];

      const result = getDisabledInsightIds(
        mockPotentialInsights as Insight[],
        mockSelectedCitations as unknown as InsightEvidence[],
      );
      expect(result).toEqual([2]);
    });

    it("returns empty array when no citations are selected", () => {
      const result = getDisabledInsightIds(
        [{ id: 1, title: "Insight 1" }] as Insight[],
        [],
      );
      expect(result).toEqual([]);
    });
  });

  describe("getAuthUser", () => {
    it("should return the auth user when they are logged in", async () => {
      (headers as jest.Mock).mockResolvedValueOnce({
        get: () =>
          JSON.stringify({
            id: 2,
          }),
      });
      const result = await getAuthUser(headers);
      expect(result).toBeTruthy();
      expect(result!.id).toBe(2);
    });

    it("should return undefined when they are NOT logged in", async () => {
      (headers as jest.Mock).mockResolvedValueOnce({
        get: () => undefined,
      });
      const result = await getAuthUser(headers);
      expect(result).toBe(undefined);
    });
  });

  describe("getColumnName", () => {
    const data = [{ a: 1, b: 2 }];

    it("returns the first found column name", () => {
      const columnName = getColumnName(data, "b", "c");
      expect(columnName).toBe("b");
    });

    it("returns undefined if no column name was found", () => {
      const columnName = getColumnName(data, "d", "e", "f");
      expect(columnName).toBe(undefined);
    });
  });

  describe("getSortFunction", () => {
    const sortNumbersAsc = (a: number, b: number) => a - b;
    const sortCharsAsc = (a: string, b: string) =>
      a.charCodeAt(0) - b.charCodeAt(0);
    const sortDatesAsc = (a: string, b: string) =>
      new Date(a).getTime() - new Date(b).getTime();
    const sortArraysAsc = (a: number[], b: number[]) => a.length - b.length;
    const sortBooleansAsc = (a: boolean, b: boolean) => Number(a) - Number(b);

    const sortNumbersDesc = (a: number, b: number) => b - a;
    const sortCharsDesc = (a: string, b: string) =>
      b.charCodeAt(0) - a.charCodeAt(0);
    const sortDatesDesc = (a: string, b: string) =>
      new Date(b).getTime() - new Date(a).getTime();
    const sortArraysDesc = (a: number[], b: number[]) => b.length - a.length;
    const sortBooleansDesc = (a: boolean, b: boolean) => Number(b) - Number(a);

    const toChar = (n: number) => String.fromCharCode(n + 96);
    const toDate = (n: number) => new Date(n).toDateString();
    const toArray = (n: number) => Array.from({ length: n }, (_, i) => 1 + i);
    const toBoolean = (n: number) => n % 2 == 0;

    const numbers = Array.from({ length: 10 }, (_, i) => 1 + i);
    const characters = numbers.map((n) => toChar(n));
    const dates = numbers.map((n) => toDate(n));
    const arrays = numbers.map((n) => toArray(n));
    const booleans = numbers.map((n) => toBoolean(n));
    const objects = numbers.map((n) => ({
      n,
      c: toChar(n),
      d: toDate(n),
      a: toArray(n),
      b: toBoolean(n),
    }));

    it("sorts numbers ascending", () => {
      const sortFunction = getSortFunction({ column: "n", dir: "asc" });
      const sortedNumbers = objects.sort(sortFunction).map((o) => o.n);
      expect(JSON.stringify(sortedNumbers)).toEqual(
        JSON.stringify(numbers.sort(sortNumbersAsc)),
      );
    });

    it("sorts numbers descending", () => {
      const sortFunction = getSortFunction({ column: "n", dir: "desc" });
      const sortedNumbers = objects.sort(sortFunction).map((o) => o.n);
      expect(JSON.stringify(sortedNumbers)).toEqual(
        JSON.stringify(numbers.sort(sortNumbersDesc)),
      );
    });

    it("sorts characters ascending", () => {
      const sortFunction = getSortFunction({ column: "c", dir: "asc" });
      const sortedCharacters = objects.sort(sortFunction).map((o) => o.c);
      expect(JSON.stringify(sortedCharacters)).toEqual(
        JSON.stringify(characters.sort(sortCharsAsc)),
      );
    });

    it("sorts characters descending", () => {
      const sortFunction = getSortFunction({ column: "c", dir: "desc" });
      const sortedCharacters = objects.sort(sortFunction).map((o) => o.c);
      expect(JSON.stringify(sortedCharacters)).toEqual(
        JSON.stringify(characters.sort(sortCharsDesc)),
      );
    });

    it("sorts string dates ascending", () => {
      const sortFunction = getSortFunction({ column: "d", dir: "asc" });
      const sortedDates = objects.sort(sortFunction).map((o) => o.d);
      expect(JSON.stringify(sortedDates)).toEqual(
        JSON.stringify(dates.sort(sortDatesAsc)),
      );
    });

    it("sorts string dates descending", () => {
      const sortFunction = getSortFunction({ column: "d", dir: "desc" });
      const sortedDates = objects.sort(sortFunction).map((o) => o.d);
      expect(JSON.stringify(sortedDates)).toEqual(
        JSON.stringify(dates.sort(sortDatesDesc)),
      );
    });

    it("sorts array lengths ascending", () => {
      const sortFunction = getSortFunction({ column: "a", dir: "asc" });
      const sortedArrayLengths = objects
        .sort(sortFunction)
        .map((o) => o.a)
        .map((a) => a.length);
      expect(JSON.stringify(sortedArrayLengths)).toEqual(
        JSON.stringify(arrays.sort(sortArraysAsc).map((a) => a.length)),
      );
    });

    it("sorts array lengths descending", () => {
      const sortFunction = getSortFunction({ column: "a", dir: "desc" });
      const sortedArrayLengths = objects
        .sort(sortFunction)
        .map((o) => o.a)
        .map((a) => a.length);
      expect(JSON.stringify(sortedArrayLengths)).toEqual(
        JSON.stringify(arrays.sort(sortArraysDesc).map((a) => a.length)),
      );
    });

    it("sorts booleans ascending", () => {
      const sortFunction = getSortFunction({ column: "b", dir: "asc" });
      const sortedBooleans = objects.sort(sortFunction).map((o) => o.b);
      expect(JSON.stringify(sortedBooleans)).toEqual(
        JSON.stringify(booleans.sort(sortBooleansAsc)),
      );
    });

    it("sorts booleans descending", () => {
      const sortFunction = getSortFunction({ column: "b", dir: "desc" });
      const sortedBooleans = objects.sort(sortFunction).map((o) => o.b);
      expect(JSON.stringify(sortedBooleans)).toEqual(
        JSON.stringify(booleans.sort(sortBooleansDesc)),
      );
    });

    it("sorts nested dot-path properties and handles missing paths", () => {
      const nested = [
        { meta: { rank: 3 } },
        { meta: { rank: 1 } },
        { meta: {} },
      ];
      const sortFn = getSortFunction<{ meta?: { rank?: number } }>({
        column: "meta.rank",
        dir: "asc",
      });
      const sorted = [...nested].sort(sortFn);
      expect(sorted[0].meta?.rank).toBe(1);
      expect(sorted[1].meta?.rank).toBe(3);
      expect(getSortFunction()({ a: 1 }, { a: 2 })).toBe(0);
    });
  });

  describe("JSON-LD workflow serialization and deserialization", () => {
    const firstNodeTypeId = Number(Object.keys(NODE_TYPE_REGISTRY)[0]);
    const firstNodeTypeInfo = NODE_TYPE_REGISTRY[firstNodeTypeId];

    const sampleWorkflow: Workflow = {
      id: 42,
      name: "Sensemaking Pipeline",
      category: "research",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-02T00:00:00.000Z",
      user: { id: 7, username: "bob", email: "bob@example.com" } as User,
      nodes: [
        {
          id: 10,
          workflow_id: 42,
          node_type_id: firstNodeTypeId,
          label: "Initial Claim",
          x: 120,
          y: 240,
          metadata: [
            { node_id: 10, fieldname: "Affect Spikes", value: "High" },
            { node_id: 10, fieldname: "---", value: "fallback-key" },
            { node_id: 10, fieldname: "", value: "ignored" },
          ],
        },
        {
          id: 11,
          workflow_id: 42,
          label: "Follow-up Evidence",
        },
      ],
      links: [
        {
          id: 99,
          workflow_id: 42,
          from_id: 10,
          to_id: 11,
          metadata: [
            {
              link_id: 99,
              fieldname: "conditionalProbability",
              value: "0.85",
            },
            { link_id: 99, fieldname: "x", value: "single-char-ignored" },
          ],
        },
        {
          workflow_id: 42,
          from_id: 11,
          to_id: 10,
        },
      ],
    };

    it("serializes a workflow with inline context and deserializes back", () => {
      const jsonLd = serializeWorkflowToJsonLd(sampleWorkflow, true);

      expect(jsonLd["@context"]).toBe(WORKFLOW_JSONLD_SCHEMA);
      expect(jsonLd.id).toBe("urn:inspect:workflow:42");
      expect(jsonLd.type).toBe("WorkflowGraph");
      expect(jsonLd.creator).toBe("bob");
      expect(jsonLd.graph).toHaveLength(4);

      const firstNode = jsonLd.graph[0] as Record<string, unknown>;
      expect(firstNode.type).toBe(firstNodeTypeInfo.term);
      expect(firstNode.canvasPosition).toEqual({ x: 120, y: 240 });
      expect(firstNode.AffectSpikes).toBe("High");
      expect(firstNode["inspect:---"]).toBe("fallback-key");

      const firstLink = jsonLd.graph[2] as Record<string, unknown>;
      expect(firstLink.conditionalProbability).toBe(0.85);
      expect(firstLink.x).toBeUndefined();

      const { nodes, links } = deserializeJsonLdToWorkflow(jsonLd, 77);
      expect(nodes).toHaveLength(2);
      expect(nodes[0]).toMatchObject({
        id: 10,
        workflow_id: 77,
        node_type_id: firstNodeTypeId,
        label: "Initial Claim",
        x: 120,
        y: 240,
      });
      expect(nodes[0].metadata).toEqual(
        expect.arrayContaining([
          { node_id: 10, fieldname: "Affect Spikes", value: "High" },
        ]),
      );

      expect(links).toHaveLength(2);
      expect(links[0]).toMatchObject({
        id: 99,
        workflow_id: 77,
        from_id: 10,
        to_id: 11,
      });
    });

    it("supports external context URI and email fallback for creator", () => {
      const jsonLd = serializeWorkflowToJsonLd(
        {
          id: 5,
          name: "Minimal WF",
          user: { id: 1, email: "only@example.com" } as User,
          nodes: [],
          links: [],
        },
        false,
      );

      expect(jsonLd["@context"]).toBe("/api/contexts/workflow-v1.jsonld");
      expect(jsonLd.creator).toBe("only@example.com");
      expect(jsonLd.graph).toEqual([]);
    });

    it("throws on invalid JSON-LD document or invalid entity URIs", () => {
      expect(() => deserializeJsonLdToWorkflow(null, 1)).toThrow(
        /Invalid JSON-LD workflow/,
      );

      expect(() =>
        deserializeJsonLdToWorkflow(
          {
            type: "WorkflowGraph",
            graph: [{ id: "urn:bad-uri", type: "prov:Entity", title: "Bad" }],
          },
          1,
        ),
      ).toThrow(/Invalid JSON-LD node\/link URI/);
    });
  });

  describe("hasValidAuth", () => {
    it("validates user presence, id, and optional token requirement", () => {
      expect(hasValidAuth(undefined)).toBe(false);
      expect(hasValidAuth({} as User)).toBe(false);
      expect(hasValidAuth({ id: 1 } as User, false)).toBe(true);
      expect(hasValidAuth({ id: 1 } as User, true)).toBe(false);
      expect(hasValidAuth({ id: 1, token: "abc" } as User, true)).toBe(true);
    });
  });
});
