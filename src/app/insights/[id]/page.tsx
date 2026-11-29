import React from "react";
import { Metadata } from "next";
import { headers } from "next/headers";

import ClientSidePage from "./ClientSidePage";
import {
  getInsightFromServer,
  getUserFromServer,
} from "../../OJS-SSR-functions";
// import { Insight } from "../../types";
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
  const insight = await getInsightFromServer({ id });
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
  const insight = await getInsightFromServer({ id });
  if (insight) {
    const authUser = await getAuthUser(headers);
    const currentUser = authUser ? await getUserFromServer(authUser.id!) : null;

    return (
      <ClientSidePage insight={insight} currentUser={currentUser || null} />
    );
  } else {
    return <div>No insight with that ID found.</div>;
  }
};

export default InsightPage;
