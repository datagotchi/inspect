import { NextResponse } from "next/server";
import { headers } from "next/headers";

import "@/api/postgres";
import { getAuthUser } from "@/functions";
import { NodeTypeOJSModel } from "../../models/node_types";

export type GetWorkflowNodeTypesRouteResponse = NextResponse<
  NodeTypeOJSModel[] | { statusText: string }
>;

export async function GET(): Promise<GetWorkflowNodeTypesRouteResponse> {
  const authUser = await getAuthUser(headers);

  if (!authUser) {
    return NextResponse.json({ statusText: "Unauthorized" }, { status: 401 });
  }

  const types = await NodeTypeOJSModel.query().orderBy("id", "asc");

  return NextResponse.json(types);
}
