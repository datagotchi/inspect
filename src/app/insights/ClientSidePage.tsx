"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import { Insight, User } from "@/types";
import InfiniteScrollLoader from "@/components/InfiniteScrollLoader";

const DEFAULT_PAGE_SIZE = 20;

interface ClientSidePageProps {
  insights: Insight[];
  currentUser: User | null;
}

const ClientSidePage = ({
  insights: initialInsights,
  currentUser,
}: ClientSidePageProps): React.JSX.Element => {
  const [insights, setInsights] = useState<Insight[] | undefined>(
    initialInsights,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // Keep local list in sync if server props refresh
  useEffect(() => {
    setInsights(initialInsights);
  }, [initialInsights]);

  const fetchMoreInsights = useCallback(
    async (offset: number): Promise<Insight[] | undefined> => {
      const params = new URLSearchParams({
        offset: String(offset),
        limit: String(DEFAULT_PAGE_SIZE),
      });

      const trimmedQuery = searchQuery.trim();
      if (trimmedQuery.length > 0) {
        params.set("query", trimmedQuery);
      }

      const baseUrl = origin || "";
      const response = await fetch(
        `${baseUrl}/api/insights?${params.toString()}`,
        {
          method: "GET",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) {
        return undefined;
      }

      const payload = await response.json();
      return Array.isArray(payload) ? (payload as Insight[]) : undefined;
    },
    [origin, searchQuery],
  );

  // Notice: InfiniteScrollLoader's prop types are currently typed for Fact[] /
  // Dispatch<SetStateAction<Fact[] | undefined>>—cast or generalize InfiniteScrollLoader
  // if strict TypeScript flags Insight[] vs Fact[].
  const loaderData = (insights ?? []) as unknown as Parameters<
    typeof InfiniteScrollLoader
  >[0]["data"];
  const loaderSetData = setInsights as unknown as Parameters<
    typeof InfiniteScrollLoader
  >[0]["setData"];
  const loaderGetData = fetchMoreInsights as unknown as NonNullable<
    Parameters<typeof InfiniteScrollLoader>[0]["getDataFunction"]
  >;

  return (
    <main>
      <header>
        <div>
          <h1>Variable Mind Maps</h1>
          {currentUser && (
            <span>Signed in as {currentUser.email || currentUser.id}</span>
          )}
        </div>

        <div>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search variable or concept..."
            aria-label="Search variable or concept"
          />
        </div>
      </header>

      <InfiniteScrollLoader
        data={loaderData}
        setData={loaderSetData}
        getDataFunction={loaderGetData}
        limit={DEFAULT_PAGE_SIZE}
      >
        <section>
          {insights && insights.length > 0 ? (
            <ul>
              {insights.map((item) => (
                <li key={item.id}>
                  <Link href={`/insights/${item.id}`}>
                    <h2>{item.title || `Insight #${item.id}`}</h2>
                  </Link>
                  {item.description && <p>{item.description}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p>No variable mind maps found.</p>
          )}
        </section>
      </InfiniteScrollLoader>
    </main>
  );
};

export default ClientSidePage;
