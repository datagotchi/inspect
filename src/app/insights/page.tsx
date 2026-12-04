import React from "react";
import { NextRequest } from "next/server";
import { cookies, headers } from "next/headers";

import { getInsights } from "./functions";
import ClientSidePage from "./ClientSidePage";
import { GET as GETUserFromServer } from "@/app/api/users/[id]/route";
import { getAuthUser } from "../functions";

const InsightsPage = async (): Promise<React.JSX.Element> => {
  const origin = (await headers()).get("x-origin") || "";
  const tokenCookie = (await cookies()).get("token");
  const token = tokenCookie ? tokenCookie.value : undefined;

  const authUser = await getAuthUser(headers);
  if (authUser) {
    const response = await GETUserFromServer(
      new NextRequest("http://localhost:3000"),
      {
        params: Promise.resolve({ id: String(authUser.id!) }),
      },
    );
    if (response.ok) {
      const currentUser = await response.json();

      const insightSearchParams = new URLSearchParams(
        "offset=0&limit=20&parents=true&children=true&evidence=true",
      );
      insightSearchParams.sort();
      const insights = await getInsights(origin, token, insightSearchParams);

      return (
        <ClientSidePage
          insights={Array.isArray(insights) ? insights : []}
          currentUser={currentUser || null}
        />
      );
    }
  }
  return <div>No insights available</div>;
};

export default InsightsPage;
