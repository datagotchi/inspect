"use client";

import styles from "@/styles/components/insight-detail-page.module.css";
import React, { useMemo } from "react";
import Link from "next/link";

import { Insight, User } from "../../types";
import RadialNetwork from "../../components/RadialNetwork";
import CurrentUserContext from "../../contexts/CurrentUserContext";
import { GridSnap } from "../../components/canvas/GridSnap";
import { GridLockToggle } from "../../components/canvas/GridLockToggle";
import { MultiSelect } from "../../components/canvas/MultiSelect";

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

  const { selectedIds, activeId, isSelected, clearSelection, toggleSelection } =
    MultiSelect<number>();

  // Scoped neighborhood graph: center node + direct parents + direct children
  const localGraphData = useMemo(() => {
    if (!insight) return [];

    const map = new Map<number, Insight>();

    if (insight.id) {
      map.set(insight.id, insight);
    }

    if (insight.children && insight.children.length > 0) {
      for (const link of insight.children) {
        const child = link.childInsight;
        if (child && child.id && !map.has(child.id)) {
          map.set(child.id, child);
        }
      }
    }

    if (insight.parents && insight.parents.length > 0) {
      for (const link of insight.parents) {
        const parent = link.parentInsight;
        if (parent && parent.id && !map.has(parent.id)) {
          map.set(parent.id, parent);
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
  const childCount = insight.children?.length ?? 0;
  const parentCount = insight.parents?.length ?? 0;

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
              <span>{`${parentCount} parent${parentCount === 1 ? "" : "s"}`}</span>
              <span>·</span>
              <span>{`${childCount} child${childCount === 1 ? "" : "ren"}`}</span>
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
                  Direct parent and child mind-map connections for this insight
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

          {/* Relational Lists & Evidence */}
          <div className={styles.detailsGrid}>
            <section className={styles.detailSection}>
              <h3 className={styles.subSectionTitle}>
                Parents ({parentCount})
              </h3>
              {!insight.parents || insight.parents.length === 0 ? (
                <p className={styles.emptyText}>
                  No parent insights connected.
                </p>
              ) : (
                <ul className={styles.linkList}>
                  {insight.parents.map((link) => {
                    const parent = link.parentInsight;
                    if (!parent) return null;
                    const checked = isSelected(parent.id!);
                    return (
                      <li
                        key={link.id || parent.id}
                        className={styles.linkItem}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelection(parent.id!)}
                          aria-label={`Select ${parent.title || "Untitled Parent"}`}
                        />
                        <Link
                          href={`/insights/${parent.id}`}
                          className={styles.nodeLink}
                        >
                          {parent.title || "Untitled Parent"}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className={styles.detailSection}>
              <h3 className={styles.subSectionTitle}>
                Children ({childCount})
              </h3>
              {!insight.children || insight.children.length === 0 ? (
                <p className={styles.emptyText}>No child insights connected.</p>
              ) : (
                <ul className={styles.linkList}>
                  {insight.children.map((link) => {
                    const child = link.childInsight;
                    if (!child) return null;
                    const checked = isSelected(child.id!);
                    return (
                      <li key={link.id || child.id} className={styles.linkItem}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelection(child.id!)}
                          aria-label={`Select ${child.title || "Untitled Child"}`}
                        />
                        <Link
                          href={`/insights/${child.id}`}
                          className={styles.nodeLink}
                        >
                          {child.title || "Untitled Child"}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className={styles.detailSection}>
              <h3 className={styles.subSectionTitle}>
                Citations ({citationCount})
              </h3>
              {!insight.evidence || insight.evidence.length === 0 ? (
                <p className={styles.emptyText}>No citations added yet.</p>
              ) : (
                <ul className={styles.evidenceList}>
                  {insight.evidence.map((item, idx) => {
                    const evidenceId =
                      typeof item.id === "number" ? item.id : idx;
                    const checked = isSelected(evidenceId);
                    return (
                      <li key={item.id || idx} className={styles.evidenceItem}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelection(evidenceId)}
                          aria-label={`Select citation ${item.summary?.title || evidenceId}`}
                        />
                        {item.summary?.url ? (
                          <a
                            href={item.summary.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.externalLink}
                          >
                            {item.summary.title || item.summary.url}
                          </a>
                        ) : (
                          <span>Citation #{item.id || idx + 1}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </CurrentUserContext.Provider>
  );
};

export default ClientSidePage;
