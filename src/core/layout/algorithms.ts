import type { LayoutEdge, LayoutNode, LayoutPosition } from './types';

function buildChildrenMap(nodes: LayoutNode[], edges: LayoutEdge[]): {
  roots: string[];
  childrenMap: Map<string, string[]>;
  nodeMap: Map<string, LayoutNode>;
} {
  const nodeMap = new Map<string, LayoutNode>();
  const childrenMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const n of nodes) {
    nodeMap.set(n.id, n);
    childrenMap.set(n.id, []);
    inDegree.set(n.id, 0);
  }

  for (const e of edges) {
    if (!nodeMap.has(e.from) || !nodeMap.has(e.to) || e.from === e.to) continue;
    childrenMap.get(e.from)!.push(e.to);
    inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
  }

  const roots = nodes.filter((n) => (inDegree.get(n.id) ?? 0) === 0).map((n) => n.id);
  if (roots.length === 0 && nodes.length > 0) roots.push(nodes[0].id);
  return { roots, childrenMap, nodeMap };
}

export function runTidyTreeLayout(
  nodes: LayoutNode[],
  edges: LayoutEdge[],
  direction: 'TB' | 'LR' = 'TB',
  gapX = 48,
  gapY = 72,
): LayoutPosition[] {
  if (nodes.length === 0) return [];
  const { roots, childrenMap, nodeMap } = buildChildrenMap(nodes, edges);
  const visited = new Set<string>();
  const positions = new Map<string, { x: number; y: number }>();

  const minX = Math.min(...nodes.map((n) => n.x));
  const minY = Math.min(...nodes.map((n) => n.y));

  function measureSubtreeWidth(id: string): number {
    if (visited.has(id)) return 0;
    visited.add(id);
    const n = nodeMap.get(id)!;
    const kids = (childrenMap.get(id) ?? []).filter((c) => !visited.has(c));
    if (kids.length === 0) {
      return direction === 'TB' ? n.width : n.height;
    }
    let total = 0;
    for (let i = 0; i < kids.length; i++) {
      total += measureSubtreeWidth(kids[i]);
      if (i > 0) total += gapX;
    }
    return Math.max(direction === 'TB' ? n.width : n.height, total);
  }

  const widths = new Map<string, number>();
  function calcWidths(id: string, seen: Set<string>): number {
    if (seen.has(id)) return 0;
    seen.add(id);
    const n = nodeMap.get(id)!;
    const kids = (childrenMap.get(id) ?? []).filter((c) => !seen.has(c));
    const selfSize = direction === 'TB' ? n.width : n.height;
    if (kids.length === 0) {
      widths.set(id, selfSize);
      return selfSize;
    }
    let total = 0;
    for (let i = 0; i < kids.length; i++) {
      total += calcWidths(kids[i], seen);
      if (i > 0) total += gapX;
    }
    const finalW = Math.max(selfSize, total);
    widths.set(id, finalW);
    return finalW;
  }

  const placed = new Set<string>();
  function assign(id: string, startOffset: number, depthOffset: number): void {
    if (placed.has(id)) return;
    placed.add(id);
    const n = nodeMap.get(id)!;
    const subSpan = widths.get(id) ?? (direction === 'TB' ? n.width : n.height);
    const selfSpan = direction === 'TB' ? n.width : n.height;
    const selfDepth = direction === 'TB' ? n.height : n.width;
    const centered = startOffset + (subSpan - selfSpan) / 2;

    if (direction === 'TB') {
      positions.set(id, { x: centered, y: depthOffset });
    } else {
      positions.set(id, { x: depthOffset, y: centered });
    }

    const kids = (childrenMap.get(id) ?? []).filter((c) => !placed.has(c));
    let cursor = startOffset;
    for (const kid of kids) {
      const kw = widths.get(kid) ?? 120;
      assign(kid, cursor, depthOffset + selfDepth + gapY);
      cursor += kw + gapX;
    }
  }

  const seen = new Set<string>();
  let rootCursor = direction === 'TB' ? minX : minY;
  const startDepth = direction === 'TB' ? minY : minX;

  for (const r of roots) {
    if (seen.has(r)) continue;
    const w = calcWidths(r, seen);
    assign(r, rootCursor, startDepth);
    rootCursor += w + gapX * 1.5;
  }

  // Handle any isolated disconnected cycles
  for (const n of nodes) {
    if (!placed.has(n.id)) {
      measureSubtreeWidth(n.id);
      positions.set(n.id, { x: rootCursor, y: startDepth });
      rootCursor += (direction === 'TB' ? n.width : n.height) + gapX;
    }
  }

  return nodes.map((n) => {
    const pos = positions.get(n.id) ?? { x: n.x, y: n.y };
    return { id: n.id, x: Math.round(pos.x), y: Math.round(pos.y) };
  });
}

export function runOrgChartLayout(nodes: LayoutNode[], edges: LayoutEdge[]): LayoutPosition[] {
  return runTidyTreeLayout(nodes, edges, 'TB', 56, 88);
}

export function runFlowchartLayout(nodes: LayoutNode[], edges: LayoutEdge[]): LayoutPosition[] {
  if (nodes.length === 0) return [];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map<string, string[]>();
  const inDeg = new Map<string, number>();

  for (const n of nodes) {
    adj.set(n.id, []);
    inDeg.set(n.id, 0);
  }
  for (const e of edges) {
    if (nodeMap.has(e.from) && nodeMap.has(e.to) && e.from !== e.to) {
      adj.get(e.from)!.push(e.to);
      inDeg.set(e.to, (inDeg.get(e.to) ?? 0) + 1);
    }
  }

  // Longest-path topological layering
  const rank = new Map<string, number>();
  const queue: string[] = [];
  for (const n of nodes) {
    if ((inDeg.get(n.id) ?? 0) === 0) {
      queue.push(n.id);
      rank.set(n.id, 0);
    }
  }
  if (queue.length === 0) {
    queue.push(nodes[0].id);
    rank.set(nodes[0].id, 0);
  }

  const visited = new Set<string>();
  while (queue.length > 0) {
    const u = queue.shift()!;
    if (visited.has(u)) continue;
    visited.add(u);
    const uRank = rank.get(u) ?? 0;
    for (const v of adj.get(u) ?? []) {
      const nextRank = Math.max(rank.get(v) ?? 0, uRank + 1);
      rank.set(v, nextRank);
      inDeg.set(v, (inDeg.get(v) ?? 1) - 1);
      if ((inDeg.get(v) ?? 0) <= 0) queue.push(v);
    }
  }
  for (const n of nodes) {
    if (!rank.has(n.id)) rank.set(n.id, 0);
  }

  const layers = new Map<number, LayoutNode[]>();
  for (const n of nodes) {
    const r = rank.get(n.id) ?? 0;
    if (!layers.has(r)) layers.set(r, []);
    layers.get(r)!.push(n);
  }

  const minX = Math.min(...nodes.map((n) => n.x));
  const minY = Math.min(...nodes.map((n) => n.y));
  const sortedRanks = Array.from(layers.keys()).sort((a, b) => a - b);

  // Center each layer relative to widest layer
  const layerWidths = new Map<number, number>();
  let maxLayerW = 0;
  for (const r of sortedRanks) {
    const row = layers.get(r)!;
    const w = row.reduce((acc, n) => acc + n.width, 0) + Math.max(0, row.length - 1) * 56;
    layerWidths.set(r, w);
    if (w > maxLayerW) maxLayerW = w;
  }

  const result: LayoutPosition[] = [];
  let cursorY = minY;
  for (const r of sortedRanks) {
    const row = layers.get(r)!;
    const rowW = layerWidths.get(r)!;
    let cursorX = minX + (maxLayerW - rowW) / 2;
    let maxH = 0;
    for (const n of row) {
      result.push({ id: n.id, x: Math.round(cursorX), y: Math.round(cursorY) });
      cursorX += n.width + 56;
      if (n.height > maxH) maxH = n.height;
    }
    cursorY += maxH + 76;
  }
  return result;
}

export function runGridLayout(nodes: LayoutNode[], gapX = 40, gapY = 40): LayoutPosition[] {
  if (nodes.length === 0) return [];
  const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length)));
  const minX = Math.min(...nodes.map((n) => n.x));
  const minY = Math.min(...nodes.map((n) => n.y));
  const maxW = Math.max(...nodes.map((n) => n.width), 120);
  const maxH = Math.max(...nodes.map((n) => n.height), 80);

  return nodes.map((n, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      id: n.id,
      x: Math.round(minX + col * (maxW + gapX) + (maxW - n.width) / 2),
      y: Math.round(minY + row * (maxH + gapY) + (maxH - n.height) / 2),
    };
  });
}

export function runRadialLayout(nodes: LayoutNode[], edges: LayoutEdge[]): LayoutPosition[] {
  if (nodes.length === 0) return [];
  if (nodes.length === 1) return [{ id: nodes[0].id, x: nodes[0].x, y: nodes[0].y }];

  const { roots, childrenMap, nodeMap } = buildChildrenMap(nodes, edges);
  const rootId = roots[0];
  const root = nodeMap.get(rootId)!;
  const cx = root.x + root.width / 2;
  const cy = root.y + root.height / 2;

  const depth = new Map<string, number>([[rootId, 0]]);
  const queue = [rootId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const d = depth.get(cur)!;
    for (const child of childrenMap.get(cur) ?? []) {
      if (!depth.has(child)) {
        depth.set(child, d + 1);
        queue.push(child);
      }
    }
  }
  for (const n of nodes) {
    if (!depth.has(n.id)) depth.set(n.id, 1);
  }

  const rings = new Map<number, LayoutNode[]>();
  for (const n of nodes) {
    const d = depth.get(n.id) ?? 1;
    if (!rings.has(d)) rings.set(d, []);
    rings.get(d)!.push(n);
  }

  const out: LayoutPosition[] = [];
  for (const [ringIdx, ringNodes] of rings.entries()) {
    if (ringIdx === 0) {
      for (const n of ringNodes) {
        out.push({ id: n.id, x: Math.round(cx - n.width / 2), y: Math.round(cy - n.height / 2) });
      }
      continue;
    }
    const radius = Math.max(180 * ringIdx, (ringNodes.length * 160) / (2 * Math.PI));
    ringNodes.forEach((n, idx) => {
      const angle = (idx * 2 * Math.PI) / ringNodes.length - Math.PI / 2;
      out.push({
        id: n.id,
        x: Math.round(cx + radius * Math.cos(angle) - n.width / 2),
        y: Math.round(cy + radius * Math.sin(angle) - n.height / 2),
      });
    });
  }
  return out;
}

export function runMindMapLayout(nodes: LayoutNode[], edges: LayoutEdge[]): LayoutPosition[] {
  if (nodes.length === 0) return [];
  const { roots, childrenMap, nodeMap } = buildChildrenMap(nodes, edges);
  const rootId = roots[0];
  const root = nodeMap.get(rootId)!;

  const hGap = 86;
  const vGap = 28;
  const positions = new Map<string, { x: number; y: number }>();
  positions.set(rootId, { x: root.x, y: root.y });

  const subtreeH = new Map<string, number>();
  const calcH = (id: string, seen: Set<string>): number => {
    if (seen.has(id)) return 0;
    seen.add(id);
    const n = nodeMap.get(id)!;
    if (n.collapsed) {
      subtreeH.set(id, n.height);
      return n.height;
    }
    const kids = (childrenMap.get(id) ?? []).filter((k) => !seen.has(k));
    if (kids.length === 0) {
      subtreeH.set(id, n.height);
      return n.height;
    }
    let sum = 0;
    kids.forEach((k, idx) => {
      sum += calcH(k, seen);
      if (idx > 0) sum += vGap;
    });
    const h = Math.max(n.height, sum);
    subtreeH.set(id, h);
    return h;
  };

  const placed = new Set<string>([rootId]);
  const placeSide = (kidIds: string[], side: 'left' | 'right', parentX: number, parentW: number, parentCy: number) => {
    const totalH = kidIds.reduce((s, id) => s + (subtreeH.get(id) ?? 60), 0) + Math.max(0, kidIds.length - 1) * vGap;
    let cursorY = parentCy - totalH / 2;

    const placeNode = (id: string, curSide: 'left' | 'right', px: number, pw: number, topY: number) => {
      if (placed.has(id)) return;
      placed.add(id);
      const n = nodeMap.get(id)!;
      const sh = subtreeH.get(id) ?? n.height;
      const x = curSide === 'right' ? px + pw + hGap : px - hGap - n.width;
      const y = topY + (sh - n.height) / 2;
      positions.set(id, { x, y });

      if (n.collapsed) return;
      const kids = (childrenMap.get(id) ?? []).filter((k) => !placed.has(k));
      const kidsTotalH = kids.reduce((s, k) => s + (subtreeH.get(k) ?? 60), 0) + Math.max(0, kids.length - 1) * vGap;
      let kCursor = y + n.height / 2 - kidsTotalH / 2;
      for (const k of kids) {
        const kh = subtreeH.get(k) ?? 60;
        placeNode(k, curSide, x, n.width, kCursor);
        kCursor += kh + vGap;
      }
    };

    for (const kid of kidIds) {
      const kh = subtreeH.get(kid) ?? 60;
      placeNode(kid, side, parentX, parentW, cursorY);
      cursorY += kh + vGap;
    }
  };

  const rootKids = childrenMap.get(rootId) ?? [];
  const seen = new Set<string>([rootId]);
  for (const k of rootKids) calcH(k, seen);

  const rightKids: string[] = [];
  const leftKids: string[] = [];
  rootKids.forEach((kidId, idx) => {
    const kNode = nodeMap.get(kidId)!;
    if (kNode.mindMapSide === 'left') leftKids.push(kidId);
    else if (kNode.mindMapSide === 'right') rightKids.push(kidId);
    else if (idx % 2 === 0) rightKids.push(kidId);
    else leftKids.push(kidId);
  });

  if (!root.collapsed) {
    const rootCy = root.y + root.height / 2;
    if (rightKids.length > 0) placeSide(rightKids, 'right', root.x, root.width, rootCy);
    if (leftKids.length > 0) placeSide(leftKids, 'left', root.x, root.width, rootCy);
  }

  return nodes.map((n) => {
    const p = positions.get(n.id) ?? { x: n.x, y: n.y };
    return { id: n.id, x: Math.round(p.x), y: Math.round(p.y) };
  });
}
