"use client";

import React, {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";

import { WorkflowNode, WorkflowNodeLink } from "@/types";
import { useWorkflowContext } from "@/contexts/WorkflowContext";
import { createWorkflowNode } from "@/workflows/WorkflowsAPI";
import useUser from "@/hooks/useUser";
import { useMultiSelect } from "@/hooks/useMultiSelect";

import { CanvasFrame } from "@/components/canvas/CanvasFrame";
import { CanvasReady } from "@/components/canvas/CanvasReady";
import { Canvas } from "@/components/canvas/Canvas";
import {
  CanvasMarquee,
  type CanvasId,
  type PositionedItem,
} from "@/components/canvas/MarqueeSelection";
import { useCanvas } from "@/contexts/CanvasContext";

import {
  CARD_WIDTH,
  CARD_HEIGHT,
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  getViewportCenterCoords,
  processWorkflowLayout,
  renderPrimaryLinks,
  renderSecondaryLinks,
  renderDragLine,
  renderNodes,
  renderConnectorHandles,
  createNodeDragBehavior,
  createConnectorHandleDragBehavior,
} from "../WorkflowHelpers";

interface WorkflowCanvasProps {
  nodes: WorkflowNode[];
  links: WorkflowNodeLink[];
  workflowCategory?: string;
  onNodeDragEnd?: (nodeId: number, x: number, y: number) => void;
  onDeleteNode?: (nodeId: number) => Promise<void>;
  onLinkNodes?: (parentId: number, childId: number) => Promise<void>;
  onEditNodeMetadata?: (node: WorkflowNode) => void;
  onEditLink?: (link: WorkflowNodeLink) => void;
  onDeleteLink?: (linkId: number) => Promise<void>;
  onNodeCreated?: (node: WorkflowNode) => void;
}

function WorkflowGraphLayer({
  nodes,
  links,
  workflowCategory,
  selectedIds,
  onNodeDragEnd,
  onDeleteNode,
  onLinkNodes,
  onEditNodeMetadata,
  onEditLink,
  onDeleteLink,
  onLayoutCountChange,
}: {
  nodes: WorkflowNode[];
  links: WorkflowNodeLink[];
  workflowCategory?: string;
  selectedIds: Set<CanvasId>;
  onNodeDragEnd?: (nodeId: number, x: number, y: number) => void;
  onDeleteNode?: (nodeId: number) => Promise<void>;
  onLinkNodes?: (parentId: number, childId: number) => Promise<void>;
  onEditNodeMetadata?: (node: WorkflowNode) => void;
  onEditLink?: (link: WorkflowNodeLink) => void;
  onDeleteLink?: (linkId: number) => Promise<void>;
  onLayoutCountChange: (count: number) => void;
}) {
  const { zoomGroup } = useCanvas();
  const { setWorkflow } = useWorkflowContext();
  const selectedIdsRef = useRef<Set<CanvasId>>(selectedIds);

  useEffect(() => {
    selectedIdsRef.current = selectedIds;
  }, [selectedIds]);

  const handleBatchNodeDragEnd = useCallback(
    (updates: Array<{ id: number; x: number; y: number }>) => {
      if (updates.length === 0) return;

      const coordMap = new Map(updates.map((u) => [u.id, { x: u.x, y: u.y }]));
      const nowIso = new Date().toISOString();

      setWorkflow((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          updated_at: nowIso,
          nodes: (prev.nodes ?? []).map((n) => {
            const next = n.id !== undefined ? coordMap.get(n.id) : undefined;
            return next ? { ...n, x: next.x, y: next.y } : n;
          }),
        };
      });
    },
    [setWorkflow],
  );

  useEffect(() => {
    if (!zoomGroup) return;

    zoomGroup.selectAll("*").remove();

    const layout = processWorkflowLayout({
      nodes,
      links,
      category: workflowCategory,
    });

    if (!layout) {
      onLayoutCountChange(0);
      return;
    }

    const { realNodes, primaryLinks, crossLinks, d3NodeMap } = layout;
    onLayoutCountChange(realNodes.length);

    const primarySelection = renderPrimaryLinks(
      zoomGroup,
      primaryLinks,
      d3NodeMap,
      onEditLink,
      onDeleteLink,
    );

    const secondarySelection = renderSecondaryLinks(
      zoomGroup,
      crossLinks,
      d3NodeMap,
      onEditLink,
      onDeleteLink,
    );

    const dragLine = renderDragLine(zoomGroup);

    const numericSelectedRef = {
      current: new Set<number>(
        Array.from(selectedIdsRef.current).filter(
          (id): id is number => typeof id === "number",
        ),
      ),
    };

    const nodeDragBehavior = createNodeDragBehavior(
      zoomGroup,
      realNodes,
      numericSelectedRef,
      primarySelection,
      secondarySelection,
      d3NodeMap,
      onNodeDragEnd,
      handleBatchNodeDragEnd,
    );

    const nodeSelection = renderNodes(
      zoomGroup,
      realNodes,
      nodeDragBehavior,
      onEditNodeMetadata,
      onDeleteNode,
    );

    nodeSelection.attr("data-selected", (d) =>
      d.data.id !== undefined && selectedIds.has(d.data.id) ? "true" : "false",
    );

    const connectorDragBehavior = createConnectorHandleDragBehavior(
      zoomGroup,
      dragLine,
      realNodes,
      onLinkNodes,
    );

    renderConnectorHandles(nodeSelection, connectorDragBehavior);
  }, [
    zoomGroup,
    nodes,
    links,
    workflowCategory,
    selectedIds,
    onDeleteNode,
    onLinkNodes,
    onEditNodeMetadata,
    onEditLink,
    onDeleteLink,
    onNodeDragEnd,
    handleBatchNodeDragEnd,
    onLayoutCountChange,
  ]);

  return null;
}

export function WorkflowCanvas({
  nodes = [],
  links = [],
  workflowCategory,
  onNodeDragEnd,
  onDeleteNode,
  onLinkNodes,
  onEditNodeMetadata,
  onEditLink,
  onDeleteLink,
  onNodeCreated,
}: WorkflowCanvasProps) {
  const { workflow, setWorkflow, viewport, setViewport, isHydrated } =
    useWorkflowContext();
  const { token } = useUser();

  const [totalNodeCount, setTotalNodeCount] = useState<number>(0);
  const [isCreatingNode, setIsCreatingNode] = useState<boolean>(false);
  const { selectedIds, selectedSet, setSelectedIds } = useMultiSelect<CanvasId>(
    [],
  );

  const marqueeItems = useMemo<PositionedItem[]>(
    () =>
      nodes
        .filter((n): n is WorkflowNode & { id: number } => n.id !== undefined)
        .map((n, idx) => ({
          id: n.id,
          x: typeof n.x === "number" ? n.x : idx * (CARD_WIDTH + 60),
          y: typeof n.y === "number" ? n.y : 0,
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
        })),
    [nodes],
  );

  const handleCreateNode = useCallback(
    async (label: string, type: string | number) => {
      if (!workflow) return null;
      setIsCreatingNode(true);
      try {
        const created = await createWorkflowNode(
          workflow.id,
          {
            label: label.trim(),
            type: String(type),
          },
          token,
        );

        if (!created) return null;

        const { x, y } = getViewportCenterCoords(viewport);
        const positionedNode: WorkflowNode = { ...created, x, y };

        setWorkflow((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            updated_at: new Date().toISOString(),
            nodes: [...(prev.nodes ?? []), positionedNode],
          };
        });

        onNodeCreated?.(positionedNode);
        return positionedNode;
      } finally {
        setIsCreatingNode(false);
      }
    },
    [workflow, viewport, token, setWorkflow, onNodeCreated],
  );

  return (
    <CanvasFrame>
      {({ isFullscreen, toggleFullscreen }) => (
        <>
          <div className="text-xs font-semibold text-slate-600 px-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span>Showing {totalNodeCount} nodes across workflow</span>
              {selectedIds.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">
                  {selectedIds.length} selected (drag any selected card to move
                  group)
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-slate-400 font-normal hidden md:inline">
                Drag blank space to pan • Shift+Drag to box-select • Wheel to
                zoom
              </span>
              <button
                type="button"
                disabled={isCreatingNode || !workflow}
                onClick={() => {
                  void handleCreateNode("New Node", "default");
                }}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-50 text-xs font-medium transition-colors"
                title="Create a new node at the center of the current viewport"
              >
                {isCreatingNode ? "Adding..." : "+ New Node"}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs font-medium transition-colors"
                title={
                  isFullscreen
                    ? "Exit Full Screen (Esc)"
                    : "Maximize Canvas to Full Screen"
                }
              >
                {isFullscreen ? "↙ Exit Full Screen" : "⛶ Full Screen"}
              </button>
            </div>
          </div>

          <CanvasReady
            ready={isHydrated}
            className={isFullscreen ? "flex-1 min-h-0" : "h-[800px]"}
          >
            <Canvas
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              viewport={viewport}
              onViewportChange={setViewport}
            >
              <CanvasMarquee
                items={marqueeItems}
                selectedIds={selectedSet}
                onSelectionChange={setSelectedIds}
                defaultWidth={CARD_WIDTH}
                defaultHeight={CARD_HEIGHT}
                ignoreSelector=".workflow-node-group, circle, button"
              />
              <WorkflowGraphLayer
                nodes={nodes}
                links={links}
                workflowCategory={workflowCategory}
                selectedIds={selectedSet}
                onNodeDragEnd={onNodeDragEnd}
                onDeleteNode={onDeleteNode}
                onLinkNodes={onLinkNodes}
                onEditNodeMetadata={onEditNodeMetadata}
                onEditLink={onEditLink}
                onDeleteLink={onDeleteLink}
                onLayoutCountChange={setTotalNodeCount}
              />
            </Canvas>
          </CanvasReady>
        </>
      )}
    </CanvasFrame>
  );
}
