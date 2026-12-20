"use client";

import styles from "../../../styles/components/insight-detail-page.module.css";
import React, { useMemo } from "react";
import Link from "next/link";

import { Insight, User } from "@/types";
import RadialNetwork from "@/components/RadialNetwork";
import CurrentUserContext from "@/contexts/CurrentUserContext";
import { GridSnap } from "@/components/canvas/GridSnap";
import { GridLockToggle } from "@/components/canvas/GridLockToggle";
import * as useMultiSelect from "@/hooks/useMultiSelect";

interface InsightDetailPageProps {
  insight: Insight | undefined | null;
  currentUser: User | null;
}

export const ADD_CITATIONS_TO_OTHER_INSIGHTS_DIALOG_ID =
  "add-citations-to-other-insights-dialog";
export const ADD_LINKS_AS_EVIDENCE_DIALOG_ID = "add-links-as-evidence-dialog";
export const ADD_PARENT_INSIGHTS_DIALOG_ID = "add-parent-insights-dialog";

const ClientSidePage = ({
  insight,
  currentUser,
}: InsightDetailPageProps): React.JSX.Element => {
  const { gridSize, snapEnabled, setSnapEnabled, snap, gridStyle } = GridSnap({
    initialSnapEnabled: true,
  });

  const { selectedIds, activeId, clearSelection, toggleSelection } =
    useMultiSelect.useMultiSelect<number>();

  // Scoped neighborhood graph: center node + direct connected insights
  const localGraphData = useMemo(() => {
    if (!insight) return [];

    const map = new Map<number, Insight>();

    if (insight.id) {
      map.set(insight.id, insight);
    }

    if (insight.children && insight.children.length > 0) {
      for (const link of insight.children) {
        const target = link.childInsight;
        if (target && target.id && !map.has(target.id)) {
          map.set(target.id, target);
        }
      }
    }

    if (insight.parents && insight.parents.length > 0) {
      for (const link of insight.parents) {
        const source = link.parentInsight;
        if (source && source.id && !map.has(source.id)) {
          map.set(source.id, source);
        }
      }
    }

    return Array.from(map.values());
  }, [insight]);

  if (!insight) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.mainContent}>
          <nav className={styles.navHeader}>
            <Link href="/insights" className={styles.backButton}>
              ← Back to Insights
            </Link>
          </nav>
          <div className={styles.emptyState}>
            <h2 className={styles.emptyTitle}>Insight Not Found</h2>
            <p className={styles.emptyCopy}>
              The insight you are looking for does not exist or could not be
              loaded.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const citationCount = insight.evidence?.length ?? 0;
  const connectionCount =
    (insight.children?.length ?? 0) + (insight.parents?.length ?? 0);

  return (
    <CurrentUserContext.Provider value={currentUser}>
      <div className={styles.pageContainer}>
        <div className={styles.mainContent}>
          <nav className={styles.navHeader}>
            <Link href="/insights" className={styles.backButton}>
              ← Back to Insights
            </Link>
            {selectedIds.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span>
                  {selectedIds.length} selected
                  {activeId !== null ? ` (active: #${activeId})` : ""}
                </span>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="rounded border px-2 py-0.5 text-xs"
                >
                  Clear
                </button>
              </div>
            )}
          </nav>

          <header className={styles.insightHeader}>
            <p className={styles.pageEyebrow}>Insight Details</p>
            <h1 className={styles.insightTitle}>
              {insight.title || "Untitled insight"}
            </h1>
            {insight.description && (
              <p className={styles.insightDescription}>{insight.description}</p>
            )}
            <div className={styles.insightMeta}>
              <span>{`${citationCount} citation${citationCount === 1 ? "" : "s"}`}</span>
              <span>·</span>
              <span>{`${connectionCount} connection${connectionCount === 1 ? "" : "s"}`}</span>
            </div>
          </header>

          {/* Focused Node Mind Map */}
          <section
            className={styles.networkSection}
            aria-label="Insight Mind Map"
          >
            <div className={styles.sectionHeader}>
              <div>
                <h2 className={styles.sectionTitle}>Relational Topology</h2>
                <p className={styles.sectionSubtitle}>
                  Connected mind-map links for this insight
                </p>
              </div>
              <GridLockToggle checked={snapEnabled} onChange={setSnapEnabled} />
            </div>
            <div
              style={snapEnabled ? gridStyle : undefined}
              className={styles.canvasWrapper}
            >
              <RadialNetwork
                data={localGraphData}
                crossLinks={[]}
                snapEnabled={snapEnabled}
                gridSize={gridSize}
                snapCoordinate={snap}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelection}
              />
            </div>
          </section>
        </div>
      </div>
    </CurrentUserContext.Provider>
  );
};

export default ClientSidePage;
