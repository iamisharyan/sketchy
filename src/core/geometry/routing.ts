import type { AnchorPosition, LinearElement, Point, SketchElement } from '@/types/elements';
import type { SpatialIndex } from '@/core/spatial/rtree';
import { getElementBounds, type Bounds } from './bounds';

interface ObstacleBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function getAnchorNormal(anchor?: AnchorPosition): Point {
  switch (anchor) {
    case 'top':
      return { x: 0, y: -1 };
    case 'right':
      return { x: 1, y: 0 };
    case 'bottom':
      return { x: 0, y: 1 };
    case 'left':
      return { x: -1, y: 0 };
    default:
      return { x: 0, y: 0 };
  }
}

function segmentIntersectsBox(a: Point, b: Point, box: ObstacleBox): boolean {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  return maxX > box.minX && minX < box.maxX && maxY > box.minY && minY < box.maxY;
}

function pointInsideAnyBox(p: Point, boxes: ObstacleBox[]): boolean {
  for (const box of boxes) {
    if (p.x > box.minX && p.x < box.maxX && p.y > box.minY && p.y < box.maxY) {
      return true;
    }
  }
  return false;
}

function simplifyOrthogonal(pts: Point[]): Point[] {
  if (pts.length <= 2) return pts;
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1];
    const cur = pts[i];
    const next = pts[i + 1];
    const sameX = Math.abs(prev.x - cur.x) < 0.5 && Math.abs(cur.x - next.x) < 0.5;
    const sameY = Math.abs(prev.y - cur.y) < 0.5 && Math.abs(cur.y - next.y) < 0.5;
    if (!sameX && !sameY) {
      out.push(cur);
    }
  }
  const last = pts[pts.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last.x - tail.x, last.y - tail.y) > 0.5) {
    out.push(last);
  }
  return out;
}

export function routeConnectorPoints(
  connector: LinearElement,
  elements: Record<string, SketchElement>,
  spatialIndex?: SpatialIndex,
): Point[] {
  const rawPts = connector.points.map((p) => ({ x: connector.x + p.x, y: connector.y + p.y }));
  if (rawPts.length < 2) return rawPts;
  if (connector.routingMode !== 'elbow') return rawPts;
  // Preserve manually added multi-segment waypoints if > 2 and no auto-routing needed?
  // Wait: if connector is bound or has 2 points, auto-route cleanly around obstacles!
  const start = rawPts[0];
  const end = rawPts[rawPts.length - 1];

  const pad = 18;
  const searchMinX = Math.min(start.x, end.x) - 180;
  const searchMinY = Math.min(start.y, end.y) - 180;
  const searchMaxX = Math.max(start.x, end.x) + 180;
  const searchMaxY = Math.max(start.y, end.y) + 180;

  const ignoreIds = new Set<string>([connector.id]);
  if (connector.startBinding?.elementId) ignoreIds.add(connector.startBinding.elementId);
  if (connector.endBinding?.elementId) ignoreIds.add(connector.endBinding.elementId);

  const candidateIds = spatialIndex
    ? spatialIndex.queryRect(searchMinX, searchMinY, searchMaxX, searchMaxY)
    : Object.keys(elements);

  const obstacles: ObstacleBox[] = [];
  for (const id of candidateIds) {
    if (ignoreIds.has(id)) continue;
    const el = elements[id];
    if (
      !el ||
      el.isDeleted ||
      !el.visible ||
      el.type === 'line' ||
      el.type === 'arrow' ||
      el.type === 'connector' ||
      el.type === 'polyline' ||
      el.type === 'frame' ||
      el.type === 'swimlane'
    ) {
      continue;
    }
    const b: Bounds = getElementBounds(el);
    if (
      b.maxX >= searchMinX &&
      b.minX <= searchMaxX &&
      b.maxY >= searchMinY &&
      b.minY <= searchMaxY
    ) {
      obstacles.push({
        minX: b.minX - pad,
        minY: b.minY - pad,
        maxX: b.maxX + pad,
        maxY: b.maxY + pad,
      });
    }
  }

  const startNormal = getAnchorNormal(connector.startBinding?.anchor);
  const endNormal = getAnchorNormal(connector.endBinding?.anchor);
  const stub = 22;
  const sExit = { x: start.x + startNormal.x * stub, y: start.y + startNormal.y * stub };
  const eEntry = { x: end.x + endNormal.x * stub, y: end.y + endNormal.y * stub };

  // Fast direct L/Z elbow if no obstacles block it
  const verticalDominant = Math.abs(eEntry.y - sExit.y) > Math.abs(eEntry.x - sExit.x);
  const midX = (sExit.x + eEntry.x) / 2;
  const midY = (sExit.y + eEntry.y) / 2;
  const directCandidate = simplifyOrthogonal(
    verticalDominant
      ? [start, sExit, { x: sExit.x, y: midY }, { x: eEntry.x, y: midY }, eEntry, end]
      : [start, sExit, { x: midX, y: sExit.y }, { x: midX, y: eEntry.y }, eEntry, end],
  );
  if (obstacles.length === 0) return directCandidate;

  let directBlocked = false;
  for (let i = 0; i < directCandidate.length - 1; i++) {
    for (const box of obstacles) {
      if (segmentIntersectsBox(directCandidate[i], directCandidate[i + 1], box)) {
        directBlocked = true;
        break;
      }
    }
    if (directBlocked) break;
  }
  if (!directBlocked) return directCandidate;

  // Build Hanan grid from exit/entry & obstacle bounding coordinates
  const xsSet = new Set<number>([sExit.x, eEntry.x, (sExit.x + eEntry.x) / 2]);
  const ysSet = new Set<number>([sExit.y, eEntry.y, (sExit.y + eEntry.y) / 2]);
  for (const box of obstacles) {
    xsSet.add(box.minX - 6);
    xsSet.add(box.maxX + 6);
    ysSet.add(box.minY - 6);
    ysSet.add(box.maxY + 6);
  }
  const xs = Array.from(xsSet).sort((a, b) => a - b);
  const ys = Array.from(ysSet).sort((a, b) => a - b);

  const sxIdx = xs.indexOf(sExit.x);
  const syIdx = ys.indexOf(sExit.y);
  const exIdx = xs.indexOf(eEntry.x);
  const eyIdx = ys.indexOf(eEntry.y);
  if (sxIdx < 0 || syIdx < 0 || exIdx < 0 || eyIdx < 0) return directCandidate;

  // A* over grid nodes (ix, iy, dir: 0=none, 1=h, 2=v)
  interface QNode {
    ix: number;
    iy: number;
    dir: number;
    g: number;
    f: number;
    key: string;
  }

  const keyOf = (ix: number, iy: number) => `${ix},${iy}`;
  const startKey = keyOf(sxIdx, syIdx);
  const goalKey = keyOf(exIdx, eyIdx);

  const open: QNode[] = [
    {
      ix: sxIdx,
      iy: syIdx,
      dir: 0,
      g: 0,
      f: Math.abs(eEntry.x - sExit.x) + Math.abs(eEntry.y - sExit.y),
      key: startKey,
    },
  ];
  const bestG = new Map<string, number>([[startKey, 0]]);
  const parent = new Map<string, string>();
  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 2],
    [0, -1, 2],
  ] as const;

  let found = false;
  let guard = 0;
  while (open.length > 0 && guard++ < 4000) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift()!;
    if (cur.key === goalKey) {
      found = true;
      break;
    }
    const curPt = { x: xs[cur.ix], y: ys[cur.iy] };

    for (const [dx, dy, nextDir] of dirs) {
      const nx = cur.ix + dx;
      const ny = cur.iy + dy;
      if (nx < 0 || nx >= xs.length || ny < 0 || ny >= ys.length) continue;
      const nextPt = { x: xs[nx], y: ys[ny] };

      // Check obstacle collision on grid edge (skipping immediate exit/entry endpoints if needed)
      let blocked = false;
      if (pointInsideAnyBox(nextPt, obstacles)) {
        blocked = true;
      } else {
        for (const box of obstacles) {
          if (segmentIntersectsBox(curPt, nextPt, box)) {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) continue;

      const stepDist = Math.abs(nextPt.x - curPt.x) + Math.abs(nextPt.y - curPt.y);
      const bendPenalty = cur.dir !== 0 && cur.dir !== nextDir ? 32 : 0;
      const ng = cur.g + stepDist + bendPenalty;
      const nKey = keyOf(nx, ny);
      const prevG = bestG.get(nKey);
      if (prevG === undefined || ng < prevG) {
        bestG.set(nKey, ng);
        parent.set(nKey, cur.key);
        const h = Math.abs(eEntry.x - nextPt.x) + Math.abs(eEntry.y - nextPt.y);
        open.push({ ix: nx, iy: ny, dir: nextDir, g: ng, f: ng + h, key: nKey });
      }
    }
  }

  if (!found) return directCandidate;

  const pathPts: Point[] = [];
  let trace: string | undefined = goalKey;
  while (trace) {
    const [ixStr, iyStr] = trace.split(',');
    pathPts.unshift({ x: xs[Number(ixStr)], y: ys[Number(iyStr)] });
    trace = parent.get(trace);
  }
  return simplifyOrthogonal([start, ...pathPts, end]);
}
