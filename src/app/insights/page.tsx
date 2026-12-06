import React from "react";
import { NextRequest } from "next/server";
import { headers } from "next/headers";

import ClientSidePage from "./ClientSidePage";
import { GET as GETUserFromServer } from "@/api/users/[id]/route";
import { getAuthUser } from "../functions";
import { GET as GETInsights } from "@/api/insights/route";

const InsightsPage = async (): Promise<React.JSX.Element> => {
  const authUser = await getAuthUser(headers);
  if (!authUser?.id) {
    return <div>No insights available</div>;
  }

  const requestHeaders = new Headers(await headers());

  const userResponse = await GETUserFromServer(
    new NextRequest("http://localhost:3000", { headers: requestHeaders }),
    {
      params: Promise.resolve({ id: String(authUser.id) }),
    },
  );

  if (!userResponse.ok) {
    return <div>No insights available</div>;
  }

  const currentUser = await userResponse.json();

  const insightsResponse = await GETInsights(
    new NextRequest("http://localhost:3000/api/insights?offset=0&limit=20", {
      headers: requestHeaders,
    }),
  );

  if (!insightsResponse.ok) {
    return <div>No insights available</div>;
  }

  const insights = await insightsResponse.json();

  return (
    <ClientSidePage
      insights={Array.isArray(insights) ? insights : []}
      currentUser={currentUser || null}
    />
  );
};

export default InsightsPage;
