import React from "react";
import { headers } from "next/headers";

import { getAuthUser } from "../functions";
import { getWorkflows } from "./functions";
import ClientSidePage from "./ClientSidePage";
import { GET as GETUserFromServer } from "@/app/api/users/[id]/route";
import { NextRequest } from "next/server";

const WorkflowsPage = async (): Promise<React.JSX.Element> => {
  // 1. Resolve auth user
  const authUser = await getAuthUser(headers);

  if (!authUser?.id) {
    return (
      <span>
        No workflows available for anonymous users. Please Login or Register.
      </span>
    );
  }

  // 2. Fetch full user & user workflows in parallel directly on the server
  const [getUserResponse, workflows] = await Promise.all([
    GETUserFromServer(new NextRequest("http://localhost:3000"), {
      params: Promise.resolve({ id: String(authUser.id) }),
    }),
    getWorkflows({ userId: authUser.id, offset: 0, limit: 20 }),
  ]);

  if (getUserResponse.ok) {
    const currentUser = await getUserResponse.json();

    return (
      <ClientSidePage workflows={workflows} currentUser={currentUser || null} />
    );
  }
  return <div>???</div>;
};

export default WorkflowsPage;
