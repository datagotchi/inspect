import React from "react";
import { Metadata } from "next";
import { NextRequest } from "next/server";
import { headers } from "next/headers";

import { GET as GETInsightFromServer } from "@/app/api/insights/[id]/route";
import { GET as GETUserFromServer } from "@/app/api/users/[id]/route";
import ClientSidePage from "./ClientSidePage";
import { getAuthUser } from "../../functions";

// const sortCitationCountDesc = (a: Insight, b: Insight) =>
//   (a.evidence?.length ?? 0) - (b.evidence?.length ?? 0);

export async function generateMetadata({
  origin,
  params,
}: {
  origin: string;
  params: Promise<{ id: number }>;
}): Promise<Metadata | undefined> {
  const currentUrl = (await headers()).get("x-url");
  const id = (await params).id;
  const response = await GETInsightFromServer(
    new NextRequest("http://localhost:3000"),
    {
      params: Promise.resolve({
        id: String(id),
      }),
    },
  );
  const insight = await response.json();
  if (insight) {
    return {
      openGraph: {
        url: currentUrl!,
        type: "article",
        title: insight.title,
        description: `📄 ${insight.evidence?.length ?? 0}`,
        // ${insight.children
        //   .map((cl) => cl.childInsight!)
        //   .sort(sortCitationCountDesc)
        //   .map(
        //     (childInsight) =>
        //       `${childInsight.title} 📄 ${childInsight.evidence?.length ?? 0}`,
        //   )
        //   .join(",\n")}`,
        // TODO: upload/generate an image for the insight?
        images: `${origin}/images/share_image.png`,
        locale: "en_US",
      },
      twitter: {
        // site: "@bobstark", // TODO: once I get a dg labs/inspect account
        creator: "@bobstark",
      },
    };
  }
}

const InsightPage = async ({
  params,
}: {
  params: Promise<{ id: number }>;
}): Promise<React.JSX.Element> => {
  const id = (await params).id;
  const response = await GETInsightFromServer(
    new NextRequest("http://localhost:3000"),
    {
      params: Promise.resolve({
        id: String(id),
      }),
    },
  );
  const insight = await response.json();
  if (insight) {
    const authUser = await getAuthUser(headers);
    if (authUser) {
      const response = await GETUserFromServer(
        new NextRequest("http://localhost:3000"),
        {
          params: Promise.resolve({ id: String(authUser.id!) }),
        },
      );
      const currentUser = await response.json();

      return (
        <ClientSidePage insight={insight} currentUser={currentUser || null} />
      );
    }
  }
  return <div>No insight with that ID found.</div>;
};

export default InsightPage;
