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
  const [totalNodeCount, setTotalNodeCount] = useState(0);
  const [size, setSize] = useState({ width: 640, height: 360 });
  const [canZoom, setCanZoom] = useState(false);
  const [editingInsight, setEditingInsight] = useState<Insight | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTypeId, setEditTypeId] = useState<number | undefined>(undefined);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    insight: Insight;
    nodeType?: NodeType;
    depth: number;
    hasChildren: boolean;
    left: number;
    top: number;
  } | null>(null);
  const hidePreviewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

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

  const handleNodeNavigate = useMemo(
    () => (insight: Insight) => {
      if (onNodeClick) {
        onNodeClick(insight);
        return;
      }
      if (insight.id) {
        router.push(`/insights/${insight.id}`);
      }
    },
    [onNodeClick, router],
  );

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
      setPreview(null);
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
      const node: SimNode = {
        id: insight.id,
        insight,
        depth,
        hasChildren,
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

    const area = width * height;
    const density = Math.sqrt(area / Math.max(nodes.length, 1));
    const isCompact = width < 520 || nodes.length > 14;
    const cardWidth = clamp(
      density * (isCompact ? 0.48 : 0.58),
      isCompact ? 132 : 152,
      isCompact ? 176 : 200,
    );
    const cardHeight = clamp(
      cardWidth * 0.44,
      isCompact ? 58 : 66,
      isCompact ? 78 : 88,
    );

    const collideRadius = Math.hypot(cardWidth, cardHeight) / 2 + 10;
    const linkDistance = Math.max(
      collideRadius * 1.55,
      clamp(density * 0.55, 90, 170),
    );
    const chargeStrength = -clamp(area / (nodes.length * 7.5), 90, 380);

    const titleType = (raw: string | undefined) => {
      const text = (raw || "Untitled").trim() || "Untitled";
      const len = text.length;
      const availW = cardWidth - 28;
      const availH = cardHeight - 22;
      const targetLines = len <= 22 ? 1 : len <= 48 ? 2 : 3;
      const charsPerLine = Math.max(10, Math.ceil(len / targetLines));
      const fromWidth = availW / (charsPerLine * 0.52);
      const fromHeight = availH / (targetLines * 1.28);
      const fontSize = clamp(Math.min(fromWidth, fromHeight), 12.5, 16);
      const lengthClass =
        len <= 22
          ? styles.nodeTitleShort
          : len <= 48
            ? styles.nodeTitleMedium
            : styles.nodeTitleLong;
      return { text, fontSize, lengthClass, targetLines };
    };

    const aspect = width / Math.max(height, 1);
    const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length * aspect)));
    const rows = Math.max(1, Math.ceil(nodes.length / cols));
    const marginX = cardWidth * 0.4 + 12;
    const marginY = cardHeight * 0.4 + 12;
    const usableW = Math.max(width - marginX * 2, cardWidth);
    const usableH = Math.max(height - marginY * 2, cardHeight);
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
      .on("start", () => {
        setPreview(null);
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
        selectedSet.has(d.id)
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

    const clearFocus = () => {
      nodeLayer.classed(styles.nodeDimmed, false);
      nodeLayer.classed(styles.nodeFocused, (d) => selectedSet.has(d.id));
      linkLayer.classed(styles.linkDimmed, false);
      linkLayer.classed(styles.linkFocused, false);
      crossLayer.classed(styles.linkDimmed, false);
      crossLayer.classed(styles.linkFocused, false);
    };

    const focusNode = (id: number) => {
      const connected = adjacency.get(id) ?? new Set<number>();
      nodeLayer.classed(
        styles.nodeDimmed,
        (n) => n.id !== id && !connected.has(n.id) && !selectedSet.has(n.id),
      );
      nodeLayer.classed(
        styles.nodeFocused,
        (n) => n.id === id || selectedSet.has(n.id),
      );
      const isTouching = (l: SimLink) => {
        const s =
          typeof l.source === "object"
            ? (l.source as SimNode).id
            : Number(l.source);
        const t =
          typeof l.target === "object"
            ? (l.target as SimNode).id
            : Number(l.target);
        return s === id || t === id;
      };
      linkLayer.classed(styles.linkDimmed, (l) => !isTouching(l));
      linkLayer.classed(styles.linkFocused, (l) => isTouching(l));
      crossLayer.classed(styles.linkDimmed, (l) => !isTouching(l));
      crossLayer.classed(styles.linkFocused, (l) => isTouching(l));
    };

    let isDragging = false;
    let suppressClick = false;

    const cancelHidePreview = () => {
      if (hidePreviewTimer.current) {
        clearTimeout(hidePreviewTimer.current);
        hidePreviewTimer.current = null;
      }
    };

    const hidePreview = () => {
      cancelHidePreview();
      hidePreviewTimer.current = setTimeout(() => setPreview(null), 60);
    };

    const showPreviewFor = (d: SimNode) => {
      if (isDragging || d.x == null || d.y == null) return;
      cancelHidePreview();
      const transform = d3.zoomTransform(svgEl);
      const scale = transform.k;
      const px = transform.applyX(d.x);
      const py = transform.applyY(d.y);
      const halfW = (cardWidth / 2) * scale;
      const halfH = (cardHeight / 2) * scale;
      const previewW = Math.min(288, width - 20);
      const previewH = 148;
      const gap = 12;

      let left = px + halfW + gap;
      if (left + previewW > width - 10) {
        left = px - halfW - gap - previewW;
      }
      left = clamp(left, 10, Math.max(10, width - previewW - 10));

      let top = py - previewH * 0.35;
      if (top + previewH > height - 10) top = height - previewH - 10;
      if (top < 10) top = 10;
      if (Math.abs(top + previewH / 2 - py) < halfH) {
        top = py + halfH + gap;
        if (top + previewH > height - 10) top = py - halfH - gap - previewH;
        top = clamp(top, 10, Math.max(10, height - previewH - 10));
      }

      const nodeType =
        d.insight.type !== undefined
          ? nodeTypeMap.get(d.insight.type)
          : undefined;

      setPreview({
        insight: d.insight,
        nodeType,
        depth: d.depth,
        hasChildren: d.hasChildren,
        left,
        top,
      });
    };

    const onNodeActivate = (event: MouseEvent, d: SimNode) => {
      event.stopPropagation();
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      if (
        (event.shiftKey || event.metaKey || event.ctrlKey) &&
        onToggleSelect
      ) {
        onToggleSelect(d.id);
        return;
      }
      if (event.altKey) {
        openEditModal(d.insight);
        return;
      }
      handleNodeNavigate(d.insight);
    };

    nodeLayer
      .append("foreignObject")
      .attr("class", styles.nodeForeign)
      .attr("width", cardWidth)
      .attr("height", cardHeight)
      .attr("x", -cardWidth / 2)
      .attr("y", -cardHeight / 2)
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
        const { text, fontSize, lengthClass, targetLines } =
          titleType(displayTitle);
        const card = d3.select(this);
        card
          .style("font-size", `${fontSize}px`)
          .style("font-weight", "600")
          .style("text-align", "left")
          .style("justify-content", "flex-start")
          .style("align-items", "center")
          .style("pointer-events", "none");
        if (nodeType?.bg_color) {
          card.style("background-color", nodeType.bg_color);
        }
        card
          .append("xhtml:span")
          .attr("class", `${styles.nodeTitle} ${lengthClass}`)
          .style("display", "-webkit-box")
          .style("-webkit-box-orient", "vertical")
          .style("-webkit-line-clamp", String(targetLines))
          .style("overflow", "hidden")
          .style("text-align", "left")
          .style("font-weight", "600")
          .style("width", "100%")
          .style("pointer-events", "none")
          .text(text);
      });

    nodeLayer
      .append("rect")
      .attr("class", styles.nodeHit)
      .attr("width", cardWidth)
      .attr("height", cardHeight)
      .attr("x", -cardWidth / 2)
      .attr("y", -cardHeight / 2)
      .attr("rx", 12)
      .attr("ry", 12)
      .attr("fill", "transparent")
      .style("pointer-events", "all")
      .style("cursor", "pointer");

    nodeLayer
      .on("click", (event, d) => onNodeActivate(event, d))
      .on("mouseenter", (_event, d) => {
        focusNode(d.id);
        showPreviewFor(d);
      })
      .on("mouseleave", () => {
        clearFocus();
        hidePreview();
      });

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
          .distanceMin(collideRadius * 0.8)
          .distanceMax(Math.max(width, height) * 0.55),
      )
      .force(
        "collide",
        d3
          .forceCollide<SimNode>()
          .radius(collideRadius)
          .strength(0.95)
          .iterations(3),
      )
      .force("x", d3.forceX<SimNode>(width / 2).strength(0.045))
      .force("y", d3.forceY<SimNode>(height / 2).strength(0.055))
      .force("bounds", (alpha) => {
        const padX = cardWidth / 2 + 10;
        const padY = cardHeight / 2 + 10;
        const strength = 0.45 * alpha;
        for (const node of nodes) {
          if (node.x == null || node.y == null) continue;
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
        minX = Math.min(minX, node.x - cardWidth / 2);
        minY = Math.min(minY, node.y - cardHeight / 2);
        maxX = Math.max(maxX, node.x + cardWidth / 2);
        maxY = Math.max(maxY, node.y + cardHeight / 2);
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

    simulation.on("end", () => {
      fitToViewport(true);
    });

    const drag = d3
      .drag<SVGGElement, SimNode>()
      .clickDistance(8)
      .on("start", (event, d) => {
        suppressClick = false;
        if (!event.active) simulation.alphaTarget(0.2).restart();
        d.fx = d.x != null ? applySnap(d.x) : d.x;
        d.fy = d.y != null ? applySnap(d.y) : d.y;
      })
      .on("drag", (event, d) => {
        if (!isDragging) {
          isDragging = true;
          suppressClick = true;
          setPreview(null);
          clearFocus();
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
        if (wasDragging) {
          window.setTimeout(() => {
            suppressClick = false;
          }, 0);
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
      clearFocus();
      cancelHidePreview();
      setPreview(null);
      zoomApiRef.current = null;
      setCanZoom(false);
      svg.on(".zoom", null);
      svg.on("dblclick.fit", null);
    };
  }, [
    data,
    crossLinks,
    nodeTypeMap,
    size,
    handleNodeNavigate,
    openEditModal,
    snapEnabled,
    applySnap,
    selectedSet,
    onToggleSelect,
  ]);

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
          Hover for details · click to open · alt+click to edit type
          {onToggleSelect ? " · shift/cmd+click to select" : ""}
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

        {preview && (
          <aside
            className={`${styles.nodePreview}${
              preview.depth === 0 ? ` ${styles.nodePreviewRoot}` : ""
            }`}
            style={{ left: preview.left, top: preview.top }}
            aria-hidden
          >
            {preview.nodeType && (
              <p className="text-[11px] font-semibold text-slate-500 mb-0.5">
                {preview.nodeType.icon ? `${preview.nodeType.icon} ` : ""}
                {preview.nodeType.name}
              </p>
            )}
            <p className={styles.nodePreviewTitle}>
              {preview.insight.title || "Untitled insight"}
            </p>
            {preview.insight.description ? (
              <p className={styles.nodePreviewBody}>
                {preview.insight.description}
              </p>
            ) : (
              <p className={styles.nodePreviewBodyMuted}>No description yet</p>
            )}
            <div className={styles.nodePreviewMeta}>
              <span>
                {`${preview.insight.evidence?.length ?? 0} citation${
                  (preview.insight.evidence?.length ?? 0) === 1 ? "" : "s"
                }`}
              </span>
              <span>
                {`${preview.insight.children?.length ?? 0} child${
                  (preview.insight.children?.length ?? 0) === 1 ? "" : "ren"
                }`}
              </span>
              <span className={styles.nodePreviewHint}>
                Click to open · Alt+click to edit
              </span>
            </div>
          </aside>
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
