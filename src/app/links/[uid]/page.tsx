import React from "react";
import { Metadata } from "next";
import { headers } from "next/headers";

import ClientSidePage from "./ClientSidePage";
import { getLinkFromServer, getUserFromServer } from "../../OJS-SSR-functions";
import { Link } from "../../types";
import { getAuthUser } from "../../functions";
import { LargeNumberLike } from "crypto";

interface PageProps {
  params: Promise<{ id: number }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata | undefined> {
  const currentUrl = (await headers()).get("x-url");
  const link = await getLinkFromServer((await params).id);
  if (link) {
    return {
      openGraph: {
        url: currentUrl!,
        type: "article",
        title: link.title!,
        description: "",
        images: (link as Link).imageUrl,
        locale: "en_US",
      },
      twitter: {
        // site: "@bobstark", // TODO: once I get a dg labs/inspect account
        creator: "@bobstark",
      },
    };
  }
}

const Linkpage = async ({ params }: PageProps): Promise<React.JSX.Element> => {
  const link = await getLinkFromServer((await params).id);
  const authUser = await getAuthUser(headers);
  const currentUser = authUser ? await getUserFromServer(authUser.id!) : null;

  if (link) {
    return (
      <ClientSidePage linkInput={link} currentUser={currentUser || undefined} />
    );
  }
  return <div>No link with this ID</div>;
};

export default Linkpage;
