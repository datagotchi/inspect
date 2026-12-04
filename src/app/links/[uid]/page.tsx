import React from "react";
import { Metadata } from "next";
import { headers } from "next/headers";
import { NextRequest } from "next/server";

import ClientSidePage from "./ClientSidePage";
import { GET as getLinkFromServer } from "@/app/api/links/[uid]/route";
import { GET as getUserFromServer } from "@/app/api/insights/[id]/route";
import { Link } from "../../types";
import { getAuthUser } from "../../functions";

// import { LargeNumberLike } from "crypto";

interface PageProps {
  params: Promise<{ id: number }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata | undefined> {
  const currentUrl = (await headers()).get("x-url");
  const linkResponse = await getLinkFromServer(
    new NextRequest("http://localhost:3000"),
    {
      params: Promise.resolve({ id: String((await params).id) }),
    },
  );
  const link = linkResponse.ok ? await linkResponse.json() : null;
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
  const linkResponse = await getLinkFromServer(
    new NextRequest("http://localhost:3000"),
    {
      params: Promise.resolve({ id: String((await params).id) }),
    },
  );
  const link = linkResponse.ok ? await linkResponse.json() : null;
  const authUser = await getAuthUser(headers);
  if (authUser) {
    const currentUserResponse = await getUserFromServer(
      new NextRequest("http://localhost:3000"),
      {
        params: Promise.resolve({ id: String(authUser.id!) }),
      },
    );

    if (currentUserResponse.ok) {
      const currentUser = await currentUserResponse.json();

      if (link) {
        return (
          <ClientSidePage
            linkInput={link}
            currentUser={currentUser || undefined}
          />
        );
      }
    }
  }
  return <div>No link with this ID</div>;
};

export default Linkpage;
