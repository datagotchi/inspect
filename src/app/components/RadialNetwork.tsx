"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import * as d3 from "d3";
import { Fact, Insight, InsightLink, NodeType } from "../types";
import styles from "../../styles/components/network.module.css";

interface CrossLink {
  sourceId: number;
  targetId: number;
  label: string;
}

interface RadialNetworkProps {
  data: Fact[];
  crossLinks: CrossLink[];
  nodeTypes?: NodeType[];
  onNodeClick?: (insight: Insight) => void;
  onEditInsight?: (insight: Insight) => void;
  snapEnabled?: boolean;
  gridSize?: number;
  snapCoordinate?: (value: number) => number;
  selectedIds?: number[];
  onToggleSelect?: (id: number) => void;
}

type SimNode = d3.SimulationNodeDatum & {
  id: number;
  insight: Insight;
  depth: number;
  hasChildren: boolean;
  cardWidth: number;
  cardHeight: number;
};

type SimLink = d3.SimulationLinkDatum<SimNode> & {
  kind: "hierarchy" | "cross";
};

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const defaultSnap = (value: number, gridSize = 24) =>
  Math.round(value / gridSize) * gridSize;

const RadialNetwork: React.FC<RadialNetworkProps> = ({
  data,
  crossLinks,
  nodeTypes = [],
  onNodeClick,
  onEditInsight,
  snapEnabled = false,
  gridSize = 24,
  snapCoordinate,
  selectedIds = [],
  onToggleSelect,
}) => {
  const router = useRouter();
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomApiRef = useRef<{
    zoomBy: (factor: number) => void;
    fit: () => void;
  } | null>(null);
  const syncSelectionRef = useRef<((ids: Set<number>) => void) | null>(null);

  const [totalNodeCount, setTotalNodeCount] = useState(0);
  const [size, setSize] = useState({ width: 640, height: 360 });
  const [canZoom, setCanZoom] = useState(false);
  const [internalSelectedIds, setInternalSelectedIds] = useState<number[]>([]);
  const [editingInsight, setEditingInsight] = useState<Insight | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTypeId, setEditTypeId] = useState<number | undefined>(undefined);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const effectiveSelectedIds = useMemo(
    () => (onToggleSelect ? selectedIds : internalSelectedIds),
    [onToggleSelect, selectedIds, internalSelectedIds],
  );

  const selectedSet = useMemo(
    () => new Set<number>(effectiveSelectedIds),
    [effectiveSelectedIds],
  );

  const selectedSetRef = useRef<Set<number>>(selectedSet);
  selectedSetRef.current = selectedSet;

  useEffect(() => {
    syncSelectionRef.current?.(selectedSet);
  }, [selectedSet]);

  const nodeTypeMap = useMemo(() => {
    const map = new Map<number, NodeType>();
    for (const nt of nodeTypes) {
      if (typeof nt.id === "number") {
        map.set(nt.id, nt);
      }
    }
    return map;
  }, [nodeTypes]);

  const openEditModal = useCallback(
    (insight: Insight) => {
      if (onEditInsight) {
        onEditInsight(insight);
        return;
      }
      setEditingInsight(insight);
      setEditTitle(insight.title || "");
      setEditTypeId(insight.type);
      setEditError(null);
    },
    [onEditInsight],
  );

  const openEditModalRef = useRef(openEditModal);
  openEditModalRef.current = openEditModal;

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInsight?.id) return;

    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setEditError("Title cannot be empty");
      return;
    }

    setSavingEdit(true);
    setEditError(null);

    try {
      const res = await fetch(`/api/insights/${editingInsight.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: trimmedTitle,
          type: editTypeId ?? null,
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => null)) as {
          statusText?: string;
        } | null;
        throw new Error(errData?.statusText || "Failed to save insight");
      }

      setEditingInsight(null);
      router.refresh();
    } catch (err) {
      console.error("Failed to update insight from RadialNetwork:", err);
      setEditError(
        err instanceof Error ? err.message : "Could not save changes",
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const applySnap = useMemo(
    () => (value: number) => {
      if (!snapEnabled) return value;
      return snapCoordinate
        ? snapCoordinate(value)
        : defaultSnap(value, gridSize);
    },
    [snapEnabled, snapCoordinate, gridSize],
  );

  const handleNodeSelect = useCallback(
    (insight: Insight) => {
      if (typeof insight.id === "number") {
        const nextSet = new Set<number>(selectedSetRef.current);
        if (nextSet.has(insight.id)) {
          nextSet.delete(insight.id);
        } else {
          nextSet.add(insight.id);
        }
        syncSelectionRef.current?.(nextSet);

        if (onToggleSelect) {
          onToggleSelect(insight.id);
        } else {
          setInternalSelectedIds(Array.from(nextSet));
        }
      }
      if (onNodeClick) {
        onNodeClick(insight);
      }
    },
    [onToggleSelect, onNodeClick],
  );

  const handleNodeSelectRef = useRef(handleNodeSelect);
  handleNodeSelectRef.current = handleNodeSelect;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      const width = Math.max(240, Math.floor(rect.width));
      const height = Math.max(220, Math.floor(rect.height));
      setSize((prev) =>
        prev.width === width && prev.height === height
          ? prev
          : { width, height },
      );
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!svgRef.current) return;

    const svgEl = svgRef.current;
    const width = size.width;
    const height = size.height;

    if (!data || data.length === 0) {
      setTotalNodeCount(0);
      setCanZoom(false);
      syncSelectionRef.current = null;
      zoomApiRef.current = null;
      d3.select(svgEl).selectAll("*").remove();
      return;
    }

    const insightsData = data as Insight[];
    const insightMap = new Map<number, Insight>();

    const populateMap = (input: Insight[] | Insight) => {
      const items = Array.isArray(input) ? input : [input];
      for (const item of items) {
        if (item.id && !insightMap.has(item.id)) {
          insightMap.set(item.id, item);
        }

        if (item.children && item.children.length > 0) {
          const childNodes = item.children
            .map(
              (link: InsightLink) =>
                link.childInsight || (link as unknown as Insight),
            )
            .filter((c: unknown): c is Insight => !!c && typeof c === "object");
          populateMap(childNodes);
        }
      }
    };

    populateMap(insightsData);

    const resolveChild = (link: InsightLink): Insight | undefined => {
      const fallbackUid = (link as unknown as Partial<Insight>).id;
      const childObj = link.childInsight
        ? insightMap.get(link.childInsight.id!) || link.childInsight
        : fallbackUid
          ? insightMap.get(fallbackUid) || (link as unknown as Insight)
          : undefined;
      return childObj && childObj.title ? childObj : undefined;
    };

    const roots = insightsData.filter(
      (i) =>
        !!i.id &&
        (!i.parents ||
          i.parents.length === 0 ||
          !i.parents.some(
            (p: InsightLink) =>
              p.parentInsight && insightMap.has(p.parentInsight.id!),
          )),
    );

    const area = width * height;
    const density = Math.sqrt(area / Math.max(insightsData.length, 1));
    const baseCardWidth = clamp(
      Math.max(210, density * 0.72),
      210,
      Math.min(320, width - 32),
    );
    const fontSize = 13.5;
    const lineHeight = fontSize * 1.35;
    const charsPerLine = Math.max(16, Math.floor((baseCardWidth - 28) / 7.2));

    const computeCardDimensions = (rawTitle: string | undefined) => {
      const text = (rawTitle || "Untitled").trim() || "Untitled";
      const words = text.split(/\s+/);
      let lines = 1;
      let currentLen = 0;

      for (const word of words) {
        const wordLen = Math.min(word.length, charsPerLine);
        if (currentLen === 0) {
          currentLen = wordLen;
        } else if (currentLen + 1 + wordLen <= charsPerLine) {
          currentLen += 1 + wordLen;
        } else {
          lines += 1;
          currentLen = wordLen;
        }
        if (word.length > charsPerLine) {
          lines += Math.floor((word.length - 1) / charsPerLine);
          currentLen = ((word.length - 1) % charsPerLine) + 1;
        }
      }

      const cardHeight = Math.max(54, Math.ceil(lines * lineHeight + 24));
      return { text, cardWidth: baseCardWidth, cardHeight, fontSize };
    };

    const nodes: SimNode[] = [];
    const nodeById = new Map<number, SimNode>();
    const links: SimLink[] = [];
    const linkKeys = new Set<string>();

    const addNode = (insight: Insight, depth: number) => {
      if (!insight.id || nodeById.has(insight.id)) {
        return nodeById.get(insight.id!);
      }
      const hasChildren = !!(
        insight.children &&
        insight.children.some((link) => !!resolveChild(link))
      );
      const nodeType =
        insight.type !== undefined ? nodeTypeMap.get(insight.type) : undefined;
      const displayTitle = nodeType?.icon
        ? `${nodeType.icon} ${insight.title || "Untitled"}`
        : insight.title;
      const dims = computeCardDimensions(displayTitle);

      const node: SimNode = {
        id: insight.id,
        insight,
        depth,
        hasChildren,
        cardWidth: dims.cardWidth,
        cardHeight: dims.cardHeight,
      };
      nodes.push(node);
      nodeById.set(insight.id, node);
      return node;
    };

    const addLink = (
      sourceId: number,
      targetId: number,
      kind: SimLink["kind"],
    ) => {
      const key = `${kind}:${sourceId}->${targetId}`;
      if (linkKeys.has(key) || sourceId === targetId) return;
      if (!nodeById.has(sourceId) || !nodeById.has(targetId)) return;
      linkKeys.add(key);
      links.push({ source: sourceId, target: targetId, kind });
    };

    const walk = (insight: Insight, depth: number) => {
      addNode(insight, depth);
      if (!insight.children?.length || !insight.id) return;
      for (const link of insight.children) {
        const child = resolveChild(link);
        if (!child?.id) continue;
        const existed = nodeById.has(child.id);
        addNode(child, existed ? nodeById.get(child.id)!.depth : depth + 1);
        addLink(insight.id, child.id, "hierarchy");
        if (!existed) walk(child, depth + 1);
      }
    };

    for (const root of roots) {
      walk(root, 0);
    }

    for (const insight of insightsData) {
      if (insight.id && !nodeById.has(insight.id)) {
        walk(insight, 0);
      }
    }

    for (const cross of crossLinks) {
      addLink(cross.sourceId, cross.targetId, "cross");
    }

    setTotalNodeCount(nodes.length);

    if (nodes.length === 0) {
      d3.select(svgEl).selectAll("*").remove();
      return;
    }

    const avgCardWidth =
      nodes.reduce((sum, n) => sum + n.cardWidth, 0) / nodes.length;
    const avgCardHeight =
      nodes.reduce((sum, n) => sum + n.cardHeight, 0) / nodes.length;
    const avgRadius = Math.hypot(avgCardWidth, avgCardHeight) / 2 + 14;
    const linkDistance = Math.max(
      avgRadius * 1.65,
      clamp(density * 0.6, 110, 190),
    );
    const chargeStrength = -clamp(area / (nodes.length * 6.5), 110, 420);

    const aspect = width / Math.max(height, 1);
    const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length * aspect)));
    const rows = Math.max(1, Math.ceil(nodes.length / cols));
    const marginX = avgCardWidth * 0.5 + 16;
    const marginY = avgCardHeight * 0.5 + 16;
    const usableW = Math.max(width - marginX * 2, avgCardWidth);
    const usableH = Math.max(height - marginY * 2, avgCardHeight);
    const stepX = cols === 1 ? 0 : usableW / (cols - 1 || 1);
    const stepY = rows === 1 ? 0 : usableH / (rows - 1 || 1);

    nodes.forEach((node, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const jitterX = snapEnabled ? 0 : ((index * 37) % 7) - 3;
      const jitterY = snapEnabled ? 0 : ((index * 53) % 7) - 3;
      const rawX = cols === 1 ? width / 2 : marginX + stepX * col + jitterX;
      const rawY = rows === 1 ? height / 2 : marginY + stepY * row + jitterY;
      node.x = applySnap(rawX);
      node.y = applySnap(rawY);
    });

    const svg = d3
      .select(svgEl)
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("preserveAspectRatio", "xMidYMid meet");

    svg.selectAll("*").remove();

    const zoomGroup = svg.append("g").attr("class", "zoom-container");

    const isNodeEventTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest(`.${styles.networkNode}`) ||
          target.closest(`.${styles.nodeHit}`) ||
          target.closest(`.${styles.nodeCard}`) ||
          target.closest("foreignObject"),
      );
    };

    const zoomBehavior = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.35, 3.5])
      .filter((event) => {
        if (event.type === "wheel") return true;
        if (isNodeEventTarget(event.target)) return false;
        return !event.ctrlKey && event.button === 0;
      })
      .on("zoom", (event) => {
        zoomGroup.attr("transform", event.transform);
      });

    svg.call(zoomBehavior);
    svg.on("dblclick.zoom", null);

    const hierarchyLinks = links.filter((l) => l.kind === "hierarchy");
    const crossLinkData = links.filter((l) => l.kind === "cross");

    const linkLayer = zoomGroup
      .append("g")
      .attr("class", "hierarchy-links")
      .attr("fill", "none")
      .attr("stroke", "currentColor")
      .attr("stroke-opacity", 0.3)
      .attr("stroke-width", 1.5)
      .selectAll("line")
      .data(hierarchyLinks)
      .join("line");

    const crossLayer = zoomGroup
      .append("g")
      .attr("class", "cross-links")
      .attr("fill", "none")
      .attr("stroke", "var(--color-accent-2, #c62828)")
      .attr("stroke-width", 1.5)
      .attr("stroke-dasharray", "4,4")
      .attr("stroke-opacity", 0.75)
      .selectAll("line")
      .data(crossLinkData)
      .join("line");

    const nodeLayer = zoomGroup
      .append("g")
      .attr("class", "nodes")
      .selectAll("g")
      .data(nodes)
      .join("g")
      .attr("class", (d) =>
        selectedSetRef.current.has(d.id)
          ? `${styles.networkNode} ${styles.nodeFocused}`
          : styles.networkNode,
      )
      .style("cursor", "pointer")
      .style("pointer-events", "all");

    const adjacency = new Map<number, Set<number>>();
    for (const link of links) {
      const sourceId =
        typeof link.source === "object"
          ? (link.source as SimNode).id
          : Number(link.source);
      const targetId =
        typeof link.target === "object"
          ? (link.target as SimNode).id
          : Number(link.target);
      if (!adjacency.has(sourceId)) adjacency.set(sourceId, new Set());
      if (!adjacency.has(targetId)) adjacency.set(targetId, new Set());
      adjacency.get(sourceId)!.add(targetId);
      adjacency.get(targetId)!.add(sourceId);
    }

    let hoveredNodeId: number | null = null;
    let currentSelected: Set<number> = new Set(selectedSetRef.current);

    const syncVisualState = () => {
      const activeFocusId = hoveredNodeId;
      const connected =
        activeFocusId !== null
          ? (adjacency.get(activeFocusId) ?? new Set<number>())
          : null;

      nodeLayer.classed(styles.nodeDimmed, (n) => {
        if (activeFocusId === null) return false;
        return (
          n.id !== activeFocusId &&
          !connected!.has(n.id) &&
          !currentSelected.has(n.id)
        );
      });

      nodeLayer.classed(
        styles.nodeFocused,
        (n) => n.id === activeFocusId || currentSelected.has(n.id),
      );

      nodeLayer.select(`.${styles.nodeCard}`).each(function (n) {
        const isSelected = currentSelected.has(n.id);
        d3.select(this)
          .style("outline", isSelected ? "3px solid #2563eb" : "none")
          .style("outline-offset", "2px")
          .style(
            "box-shadow",
            isSelected ? "0 0 0 4px rgba(37, 99, 235, 0.22)" : "none",
          );
      });

      const isTouching = (l: SimLink) => {
        if (activeFocusId === null) return false;
        const s =
          typeof l.source === "object"
            ? (l.source as SimNode).id
            : Number(l.source);
        const t =
          typeof l.target === "object"
            ? (l.target as SimNode).id
            : Number(l.target);
        return s === activeFocusId || t === activeFocusId;
      };

      linkLayer.classed(styles.linkDimmed, (l) =>
        activeFocusId !== null ? !isTouching(l) : false,
      );
      linkLayer.classed(styles.linkFocused, (l) =>
        activeFocusId !== null ? isTouching(l) : false,
      );
      crossLayer.classed(styles.linkDimmed, (l) =>
        activeFocusId !== null ? !isTouching(l) : false,
      );
      crossLayer.classed(styles.linkFocused, (l) =>
        activeFocusId !== null ? isTouching(l) : false,
      );
    };

    syncSelectionRef.current = (nextSet: Set<number>) => {
      currentSelected = nextSet;
      syncVisualState();
    };

    let isDragging = false;

    nodeLayer
      .append("foreignObject")
      .attr("class", styles.nodeForeign)
      .attr("width", (d) => d.cardWidth)
      .attr("height", (d) => d.cardHeight)
      .attr("x", (d) => -d.cardWidth / 2)
      .attr("y", (d) => -d.cardHeight / 2)
      .style("overflow", "visible")
      .style("pointer-events", "none")
      .append("xhtml:div")
      .attr("xmlns", "http://www.w3.org/1999/xhtml")
      .attr(
        "class",
        (d) =>
          `${styles.nodeCard}${d.depth === 0 ? ` ${styles.nodeCardRoot}` : ""}${
            d.hasChildren && d.depth > 0 ? ` ${styles.nodeCardBranch}` : ""
          }`,
      )
      .each(function (d) {
        const nodeType =
          d.insight.type !== undefined
            ? nodeTypeMap.get(d.insight.type)
            : undefined;
        const displayTitle = nodeType?.icon
          ? `${nodeType.icon} ${d.insight.title || "Untitled"}`
          : d.insight.title;
        const { text } = computeCardDimensions(displayTitle);
        const card = d3.select(this);
        card
          .style("font-size", `${fontSize}px`)
          .style("line-height", `${lineHeight}px`)
          .style("font-weight", "600")
          .style("text-align", "left")
          .style("justify-content", "flex-start")
          .style("align-items", "center")
          .style("height", "auto")
          .style("min-height", `${d.cardHeight}px`)
          .style("overflow", "visible")
          .style("pointer-events", "none");
        if (nodeType?.bg_color) {
          card.style("background-color", nodeType.bg_color);
        }
        card
          .append("xhtml:span")
          .attr("class", styles.nodeTitle)
          .style("display", "block")
          .style("white-space", "normal")
          .style("word-break", "break-word")
          .style("overflow-wrap", "anywhere")
          .style("text-overflow", "clip")
          .style("-webkit-line-clamp", "unset")
          .style("overflow", "visible")
          .style("text-align", "left")
          .style("font-weight", "600")
          .style("width", "100%")
          .style("pointer-events", "none")
          .text(text);
      });

    nodeLayer
      .append("rect")
      .attr("class", styles.nodeHit)
      .attr("width", (d) => d.cardWidth)
      .attr("height", (d) => d.cardHeight)
      .attr("x", (d) => -d.cardWidth / 2)
      .attr("y", (d) => -d.cardHeight / 2)
      .attr("rx", 12)
      .attr("ry", 12)
      .attr("fill", "transparent")
      .style("pointer-events", "all")
      .style("cursor", "pointer");

    nodeLayer
      .on("mouseenter", (_event, d) => {
        if (isDragging || hoveredNodeId === d.id) return;
        hoveredNodeId = d.id;
        syncVisualState();
      })
      .on("mouseleave", () => {
        if (hoveredNodeId === null) return;
        hoveredNodeId = null;
        syncVisualState();
      });

    syncVisualState();

    const simulation = d3
      .forceSimulation<SimNode>(nodes)
      .force(
        "link",
        d3
          .forceLink<SimNode, SimLink>(links)
          .id((d) => d.id)
          .distance((d) =>
            d.kind === "cross" ? linkDistance * 1.05 : linkDistance,
          )
          .strength((d) => (d.kind === "cross" ? 0.18 : 0.45)),
      )
      .force(
        "charge",
        d3
          .forceManyBody<SimNode>()
          .strength(chargeStrength)
          .distanceMin(avgRadius * 0.85)
          .distanceMax(Math.max(width, height) * 0.55),
      )
      .force(
        "collide",
        d3
          .forceCollide<SimNode>()
          .radius((d) => Math.hypot(d.cardWidth, d.cardHeight) / 2 + 14)
          .strength(0.95)
          .iterations(3),
      )
      .force("x", d3.forceX<SimNode>(width / 2).strength(0.045))
      .force("y", d3.forceY<SimNode>(height / 2).strength(0.055))
      .force("bounds", (alpha) => {
        const strength = 0.45 * alpha;
        for (const node of nodes) {
          if (node.x == null || node.y == null) continue;
          const padX = node.cardWidth / 2 + 12;
          const padY = node.cardHeight / 2 + 12;
          if (node.x < padX)
            node.vx = (node.vx ?? 0) + (padX - node.x) * strength;
          if (node.x > width - padX) {
            node.vx = (node.vx ?? 0) + (width - padX - node.x) * strength;
          }
          if (node.y < padY)
            node.vy = (node.vy ?? 0) + (padY - node.y) * strength;
          if (node.y > height - padY) {
            node.vy = (node.vy ?? 0) + (height - padY - node.y) * strength;
          }
        }
      })
      .alpha(1)
      .alphaDecay(0.022)
      .velocityDecay(0.38);

    const linkSource = (d: SimLink) => d.source as SimNode;
    const linkTarget = (d: SimLink) => d.target as SimNode;

    const fitToViewport = (animate: boolean) => {
      if (nodes.length === 0) return;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const node of nodes) {
        if (node.x == null || node.y == null) continue;
        minX = Math.min(minX, node.x - node.cardWidth / 2);
        minY = Math.min(minY, node.y - node.cardHeight / 2);
        maxX = Math.max(maxX, node.x + node.cardWidth / 2);
        maxY = Math.max(maxY, node.y + node.cardHeight / 2);
      }

      if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;

      const boundsWidth = Math.max(maxX - minX, 1);
      const boundsHeight = Math.max(maxY - minY, 1);
      const pad = Math.max(16, Math.min(width, height) * 0.035);
      const scale = clamp(
        Math.min(
          (width - pad * 2) / boundsWidth,
          (height - pad * 2) / boundsHeight,
        ),
        0.55,
        1.35,
      );
      const tx = width / 2 - scale * (minX + boundsWidth / 2);
      const ty = height / 2 - scale * (minY + boundsHeight / 2);
      const transform = d3.zoomIdentity.translate(tx, ty).scale(scale);

      if (animate) {
        svg
          .transition()
          .duration(450)
          .ease(d3.easeCubicOut)
          .call(zoomBehavior.transform, transform);
      } else {
        svg.call(zoomBehavior.transform, transform);
      }
    };

    const zoomBy = (factor: number) => {
      svg
        .transition()
        .duration(180)
        .ease(d3.easeCubicOut)
        .call(zoomBehavior.scaleBy, factor);
    };

    zoomApiRef.current = { zoomBy, fit: () => fitToViewport(true) };
    setCanZoom(true);

    svg.on("dblclick.fit", (event) => {
      event.preventDefault();
      fitToViewport(true);
    });

    const applyPositions = () => {
      if (snapEnabled) {
        for (const node of nodes) {
          if (node.fx == null && node.x != null) {
            node.x = applySnap(node.x);
          }
          if (node.fy == null && node.y != null) {
            node.y = applySnap(node.y);
          }
        }
      }

      linkLayer
        .attr("x1", (d) => linkSource(d).x ?? 0)
        .attr("y1", (d) => linkSource(d).y ?? 0)
        .attr("x2", (d) => linkTarget(d).x ?? 0)
        .attr("y2", (d) => linkTarget(d).y ?? 0);

      crossLayer
        .attr("x1", (d) => linkSource(d).x ?? 0)
        .attr("y1", (d) => linkSource(d).y ?? 0)
        .attr("x2", (d) => linkTarget(d).x ?? 0)
        .attr("y2", (d) => linkTarget(d).y ?? 0);

      nodeLayer.attr("transform", (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
    };

    applyPositions();

    for (let i = 0; i < 40; i += 1) simulation.tick();
    applyPositions();
    fitToViewport(false);

    simulation.on("tick", () => {
      applyPositions();
    });

    const drag = d3
      .drag<SVGGElement, SimNode>()
      .clickDistance(8)
      .on("start", (event, d) => {
        isDragging = false;
        if (!event.active) simulation.alphaTarget(0.2).restart();
        d.fx = d.x != null ? applySnap(d.x) : d.x;
        d.fy = d.y != null ? applySnap(d.y) : d.y;
      })
      .on("drag", (event, d) => {
        if (!isDragging) {
          isDragging = true;
          hoveredNodeId = null;
          syncVisualState();
        }
        d.fx = applySnap(event.x);
        d.fy = applySnap(event.y);
      })
      .on("end", (event, d) => {
        const wasDragging = isDragging;
        isDragging = false;
        if (!event.active) simulation.alphaTarget(0);
        if (snapEnabled) {
          if (d.fx != null) d.x = applySnap(d.fx);
          if (d.fy != null) d.y = applySnap(d.fy);
        }
        d.fx = null;
        d.fy = null;

        if (!wasDragging) {
          const src = event.sourceEvent as MouseEvent | undefined;
          if (src?.altKey) {
            openEditModalRef.current(d.insight);
          } else {
            handleNodeSelectRef.current(d.insight);
          }
        }
      });

    (
      nodeLayer as unknown as d3.Selection<
        SVGGElement,
        SimNode,
        SVGGElement,
        unknown
      >
    ).call(drag);

    return () => {
      simulation.stop();
      hoveredNodeId = null;
      syncSelectionRef.current = null;
      zoomApiRef.current = null;
      setCanZoom(false);
      svg.on(".zoom", null);
      svg.on("dblclick.fit", null);
    };
  }, [data, crossLinks, nodeTypeMap, size, snapEnabled, applySnap]);

  const handleZoomIn = () => zoomApiRef.current?.zoomBy(1.28);
  const handleZoomOut = () => zoomApiRef.current?.zoomBy(1 / 1.28);
  const handleFit = () => zoomApiRef.current?.fit();

  const handleCanvasKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!canZoom) return;
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      handleZoomIn();
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      handleZoomOut();
    } else if (event.key === "0") {
      event.preventDefault();
      handleFit();
    }
  };

  return (
    <div className={styles.networkRoot}>
      <div className={styles.networkMeta}>
        <span>
          {data.length === 0
            ? "No insights yet"
            : `${totalNodeCount || data.length} node${
                (totalNodeCount || data.length) === 1 ? "" : "s"
              } in network`}
        </span>
        <span className={styles.networkHint}>
          Click to select · alt+click to edit type
        </span>
      </div>

      <div
        ref={containerRef}
        className={styles.networkCanvas}
        tabIndex={canZoom ? 0 : -1}
        onKeyDown={handleCanvasKeyDown}
        aria-label="Insights network canvas"
      >
        <svg
          ref={svgRef}
          className={styles.networkSvg}
          role="img"
          aria-label="Insights network"
        />

        {canZoom && (
          <div className={styles.zoomControls} role="group" aria-label="Zoom">
            <button
              type="button"
              className={styles.zoomBtn}
              onClick={handleZoomIn}
              aria-label="Zoom in"
              title="Zoom in"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path
                  d="M8 3.25v9.5M3.25 8h9.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <button
              type="button"
              className={styles.zoomBtn}
              onClick={handleZoomOut}
              aria-label="Zoom out"
              title="Zoom out"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path
                  d="M3.25 8h9.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <button
              type="button"
              className={`${styles.zoomBtn} ${styles.zoomBtnFit}`}
              onClick={handleFit}
              aria-label="Fit network to view"
              title="Fit to view"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path
                  d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        )}
      </div>

      {editingInsight && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setEditingInsight(null)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">
              Edit Insight Node
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Update title or node type (
              {editingInsight.id ? `#${editingInsight.id}` : "Insight"}).
            </p>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Node Type
                </label>
                <select
                  value={editTypeId ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditTypeId(val === "" ? undefined : Number(val));
                  }}
                  className="w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Untyped (blank)</option>
                  {nodeTypes.map((nt) => (
                    <option key={nt.id ?? nt.name} value={nt.id}>
                      {nt.icon} {nt.name}
                    </option>
                  ))}
                </select>
              </div>

              {editError && <p className="text-xs text-red-600">{editError}</p>}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingInsight(null)}
                  className="rounded border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingEdit ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RadialNetwork;
