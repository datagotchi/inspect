import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { ref } from "objection";

import "@/api/postgres";
import { Insight, InsightEvidence } from "../../types";
import { getAuthUser } from "../../functions";
import { InsightModel } from "../models/insights";
import { EvidenceModel } from "../models/evidence";
import {
  buildGraphExpression,
  escapeLikePattern,
  parseBooleanParam,
  parseBoundedInt,
} from "@/api/insights/functions";

export type GetInsightsRouteResponse = NextResponse<
  Insight[] | { statusText: string }
>;

export type PostInsightsRouteRequestBody = {
  title?: string;
  description?: string | null;
  type?: number | null;
  is_public?: boolean;
  citations?: InsightEvidence[];
  evidence?: InsightEvidence[];
};

export type PostInsightsRouteResponse = NextResponse<
  Insight | { statusText: string }
>;

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export async function GET(req: NextRequest): Promise<GetInsightsRouteResponse> {
  try {
    const authUser = await getAuthUser(headers);
    if (!authUser?.id) {
      return NextResponse.json({ statusText: "Unauthorized" }, { status: 401 });
    }

    const searchParams = req.nextUrl.searchParams;
    const searchQuery = (searchParams.get("query") ?? "").trim();
    const offset = parseBoundedInt(
      searchParams.get("offset"),
      0,
      0,
      Number.MAX_SAFE_INTEGER,
    );
    const limit = parseBoundedInt(
      searchParams.get("limit"),
      DEFAULT_LIMIT,
      1,
      MAX_LIMIT,
    );
    // const includeParents = parseBooleanParam(searchParams.get("parents"));
    // const includeChildren = parseBooleanParam(searchParams.get("children"));
    // const includeEvidence = parseBooleanParam(searchParams.get("evidence"));
    // const includeNodeType = parseBooleanParam(searchParams.get("nodeType"));

    // 1. Fetch ONLY root-level insights (insights with no incoming to_id link in insight_links)
    const baseQuery = InsightModel.query()
      .where("insights.user_id", authUser.id)
      .whereNotExists((qb) => {
        qb.select("il.id")
          .from("insight_links as il")
          .where("il.to_id", ref("insights.id"));
      });

    if (searchQuery.length > 0) {
      const escaped = escapeLikePattern(searchQuery.toLowerCase());
      baseQuery.whereRaw("LOWER(insights.title) LIKE ? ESCAPE '\\'", [
        `%${escaped}%`,
      ]);
    }

    const paginatedInsightIdsSubquery = baseQuery
      .clone()
      .select("insights.id")
      .orderBy("insights.updated_at", "desc")
      .offset(offset)
      .limit(limit);

    // 2. Fetch full from/to graphs via withGraphFetched when re-enabled
    // const graphExpression = buildGraphExpression({
    //   // includeParents,
    //   // includeChildren,
    //   // includeEvidence,
    //   // includeNodeType,
    // });

    const queryBuilder = InsightModel.query()
      .whereIn("insights.id", paginatedInsightIdsSubquery)
      .orderBy("insights.updated_at", "desc");

    // if (graphExpression !== "[]") {
    //   queryBuilder.withGraphFetched(graphExpression);
    // }

    const insights = (await queryBuilder) as InsightModel[];

    // 3. Filter out empty graph join entries so null relations don't create blank nodes
    const cleanedInsights = insights.map((insight) => ({
      ...insight,
      children: (insight.children || []).filter(
        (c) => c && c.childInsight != null,
      ),
      parents: (insight.parents || []).filter(
        (p) => p && p.parentInsight != null,
      ),
    })) as unknown as Insight[];

    return NextResponse.json(cleanedInsights);
  } catch (error) {
    console.error("Error in GET /api/insights:", error);
    return NextResponse.json(
      { statusText: "Internal server error while fetching insights" },
      { status: 500 },
    );
  }
}

export async function POST(
  req: NextRequest,
): Promise<PostInsightsRouteResponse> {
  try {
    const authUser = await getAuthUser(headers);
    if (!authUser?.id) {
      return NextResponse.json({ statusText: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json()) as PostInsightsRouteRequestBody;
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      return NextResponse.json(
        { statusText: "Creating a new insight requires at least a title" },
        { status: 400 },
      );
    }

    const description = body.description || undefined;
    const type = body.type || undefined;
    const isPublic =
      typeof body.is_public === "boolean" ? body.is_public : false;
    const citations = Array.isArray(body.citations)
      ? body.citations
      : Array.isArray(body.evidence)
        ? body.evidence
        : [];

    const createdInsight = await InsightModel.transaction(async (trx) => {
      const insertData: Partial<InsightModel> = {
        user_id: authUser.id!,
        title,
        is_public: isPublic,
        ...(description !== undefined ? { description } : {}),
        ...(type !== undefined ? { type } : {}),
      };

      const inserted = await InsightModel.query(trx).insert(insertData);

      const evidenceRows = citations
        .filter((c) => c && c.summary_id != null)
        .map((c) => ({
          summary_id: c.summary_id,
          insight_id: inserted.id!,
        }));

      if (evidenceRows.length > 0 && inserted.id) {
        await EvidenceModel.query(trx).insert(evidenceRows);
      }

      const hydrated = await InsightModel.query(trx)
        .findById(inserted.id!)
        .withGraphFetched("[evidence, nodeType]");

      return hydrated ?? inserted;
    });

    return NextResponse.json(createdInsight as unknown as Insight, {
      status: 201,
    });
  } catch (error) {
    console.error("Error in POST /api/insights:", error);
    return NextResponse.json(
      { statusText: "Internal server error while creating insight" },
      { status: 500 },
    );
  }
}
