import type { LinearElement, Point, SketchElement } from '@/types/elements';
import type { SpatialIndex } from '@/core/spatial/rtree';
import { getRawElementBounds, type Bounds } from './bounds';
import {
  distance,
  getDiamondVertices,
  getRegularPolygonVertices,
  getStarVertices,
  getTriangleVertices,
  pointInPolygon,
  pointToSegmentDistance,
  rotatePoint,
  segmentsIntersect,
} from './math';
import { routeConnectorPoints } from './routing';

export type TransformHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate';

export function getLinearWorldPoints(
  el: LinearElement,
  elements?: Record<string, SketchElement>,
  spatialIndex?: SpatialIndex,
): Point[] {
  if (el.routingMode === 'elbow' && el.points.length >= 2) {
    if (elements) {
      return routeConnectorPoints(el, elements, spatialIndex);
    }
    const pts = el.points.map((p) => ({ x: el.x + p.x, y: el.y + p.y }));
    if (pts.length === 2) {
      const [a, b] = pts;
      const midX = (a.x + b.x) / 2;
      return [a, { x: midX, y: a.y }, { x: midX, y: b.y }, b];
    }
    return pts;
  }
  return el.points.map((p) => ({ x: el.x + p.x, y: el.y + p.y }));
}

function isPointNearPolygonEdge(point: Point, vertices: Point[], threshold: number): boolean {
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    if (pointToSegmentDistance(point, a, b) <= threshold) return true;
  }
  return false;
}

function isFilled(el: SketchElement): boolean {
  return el.fillColor !== 'transparent' && el.fillStyle !== 'none' && el.fillColor !== '';
}

export function hitTestElement(el: SketchElement, worldPoint: Point, threshold = 8): boolean {
  if (el.isDeleted || !el.visible) return false;

  const raw = getRawElementBounds(el);
  const center = { x: (raw.minX + raw.maxX) / 2, y: (raw.minY + raw.maxY) / 2 };
  const p = el.angle !== 0 ? rotatePoint(worldPoint, center, -el.angle) : worldPoint;
  const tol = Math.max(threshold, el.strokeWidth / 2 + 4);

  switch (el.type) {
    case 'rectangle':
    case 'rounded-rectangle': {
      const x1 = Math.min(el.x, el.x + el.width);
      const y1 = Math.min(el.y, el.y + el.height);
      const x2 = Math.max(el.x, el.x + el.width);
      const y2 = Math.max(el.y, el.y + el.height);
      if (isFilled(el) || (el.boundText && el.boundText.text.trim().length > 0)) {
        return p.x >= x1 - tol && p.x <= x2 + tol && p.y >= y1 - tol && p.y <= y2 + tol;
      }
      const nearH =
        p.x >= x1 - tol &&
        p.x <= x2 + tol &&
        (Math.abs(p.y - y1) <= tol || Math.abs(p.y - y2) <= tol);
      const nearV =
        p.y >= y1 - tol &&
        p.y <= y2 + tol &&
        (Math.abs(p.x - x1) <= tol || Math.abs(p.x - x2) <= tol);
      return nearH || nearV;
    }

    case 'ellipse': {
      const rx = Math.abs(el.width) / 2;
      const ry = Math.abs(el.height) / 2;
      if (rx < 1 || ry < 1) return distance(p, center) <= tol;
      const nx = (p.x - center.x) / rx;
      const ny = (p.y - center.y) / ry;
      const distNorm = Math.hypot(nx, ny);
      if (isFilled(el) || (el.boundText && el.boundText.text.trim().length > 0)) {
        return distNorm <= 1 + tol / Math.min(rx, ry);
      }
      const approxDist = Math.abs(distNorm - 1) * Math.min(rx, ry);
      return approxDist <= tol;
    }

    case 'diamond':
    case 'triangle':
    case 'polygon':
    case 'star': {
      let verts: Point[];
      if (el.type === 'diamond') {
        verts = getDiamondVertices(el.x, el.y, el.width, el.height);
      } else if (el.type === 'triangle') {
        verts = getTriangleVertices(el.x, el.y, el.width, el.height);
      } else if (el.type === 'polygon') {
        verts = getRegularPolygonVertices(el.x, el.y, el.width, el.height, el.sides);
      } else if (el.type === 'star') {
        verts = getStarVertices(el.x, el.y, el.width, el.height, el.pointsCount, el.innerRadiusRatio);
      } else {
        verts = [];
      }
      if (isFilled(el) || (el.boundText && el.boundText.text.trim().length > 0)) {
        return pointInPolygon(p, verts) || isPointNearPolygonEdge(p, verts, tol);
      }
      return isPointNearPolygonEdge(p, verts, tol);
    }

    case 'callout': {
      const x1 = Math.min(el.x, el.x + el.width);
      const y1 = Math.min(el.y, el.y + el.height);
      const x2 = Math.max(el.x, el.x + el.width);
      const y2 = Math.max(el.y, el.y + el.height);
      const inBox = p.x >= x1 - tol && p.x <= x2 + tol && p.y >= y1 - tol && p.y <= y2 + tol;
      if (inBox) return true;
      const tailTip = { x: el.x + el.tailPoint.x, y: el.y + el.tailPoint.y };
      const tailBase = { x: (x1 + x2) / 2, y: y2 };
      return pointToSegmentDistance(p, tailBase, tailTip) <= tol;
    }

    case 'line':
    case 'polyline':
    case 'arrow':
    case 'connector': {
      const pts = getLinearWorldPoints(el);
      if (pts.length === 0) return false;
      if (pts.length === 1) return distance(p, pts[0]) <= tol;
      if (el.routingMode === 'curved' && pts.length === 2) {
        const [a, b] = pts;
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const ctrl = { x: mid.x - dy * 0.2, y: mid.y + dx * 0.2 };
        let prev = a;
        for (let i = 1; i <= 16; i++) {
          const t = i / 16;
          const mt = 1 - t;
          const cur = {
            x: mt * mt * a.x + 2 * mt * t * ctrl.x + t * t * b.x,
            y: mt * mt * a.y + 2 * mt * t * ctrl.y + t * t * b.y,
          };
          if (pointToSegmentDistance(p, prev, cur) <= tol) return true;
          prev = cur;
        }
        return false;
      }
      for (let i = 0; i < pts.length - 1; i++) {
        if (pointToSegmentDistance(p, pts[i], pts[i + 1]) <= tol) return true;
      }
      if (el.label) {
        const mid = pts[Math.floor(pts.length / 2)];
        if (Math.abs(p.x - mid.x) <= 45 && Math.abs(p.y - mid.y) <= 18) return true;
      }
      return false;
    }

    case 'freehand':
    case 'highlighter': {
      const pts = el.points;
      if (pts.length === 0) return false;
      if (pts.length === 1) {
        return distance(p, { x: el.x + pts[0].x, y: el.y + pts[0].y }) <= tol;
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const a = { x: el.x + pts[i].x, y: el.y + pts[i].y };
        const b = { x: el.x + pts[i + 1].x, y: el.y + pts[i + 1].y };
        if (pointToSegmentDistance(p, a, b) <= tol) return true;
      }
      return false;
    }

    case 'frame':
    case 'swimlane': {
      const x1 = Math.min(el.x, el.x + el.width);
      const y1 = Math.min(el.y, el.y + el.height);
      const x2 = Math.max(el.x, el.x + el.width);
      const y2 = Math.max(el.y, el.y + el.height);
      const inTitleStrip = p.x >= x1 && p.x <= x2 && p.y >= y1 - 28 && p.y <= y1 + 32;
      if (inTitleStrip) return true;
      const nearH =
        p.x >= x1 - tol &&
        p.x <= x2 + tol &&
        (Math.abs(p.y - y1) <= tol || Math.abs(p.y - y2) <= tol);
      const nearV =
        p.y >= y1 - tol &&
        p.y <= y2 + tol &&
        (Math.abs(p.x - x1) <= tol || Math.abs(p.x - x2) <= tol);
      return nearH || nearV;
    }

    case 'text':
    case 'sticky-note':
    case 'image':
    case 'table':
    case 'code':
    case 'math':
    case 'embed':
    case 'vector': {
      const x1 = Math.min(el.x, el.x + el.width);
      const y1 = Math.min(el.y, el.y + el.height);
      const x2 = Math.max(el.x, el.x + el.width);
      const y2 = Math.max(el.y, el.y + el.height);
      return p.x >= x1 - tol && p.x <= x2 + tol && p.y >= y1 - tol && p.y <= y2 + tol;
    }
  }
}

export function hitTestTopElement(
  point: Point,
  elements: Record<string, SketchElement>,
  elementOrder: string[],
  spatialIndex: SpatialIndex,
  zoom: number,
  options?: { ignoreLocked?: boolean },
): SketchElement | null {
  const threshold = Math.max(6, 8 / Math.max(zoom, 0.2));
  const candidateIds = new Set(spatialIndex.queryPoint(point.x, point.y, threshold + 16));
  if (candidateIds.size === 0) return null;

  for (let i = elementOrder.length - 1; i >= 0; i--) {
    const id = elementOrder[i];
    if (!candidateIds.has(id)) continue;
    const el = elements[id];
    if (!el || el.isDeleted || !el.visible) continue;
    if (options?.ignoreLocked && el.locked) continue;
    if (hitTestElement(el, point, threshold)) {
      return el;
    }
  }
  return null;
}

export function queryLassoElements(
  lassoPolygon: Point[],
  elements: Record<string, SketchElement>,
  elementOrder: string[],
  spatialIndex: SpatialIndex,
): string[] {
  if (lassoPolygon.length < 3) return [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of lassoPolygon) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }

  const candidateIds = new Set(spatialIndex.queryRect(minX, minY, maxX, maxY));
  const selected: string[] = [];

  for (const id of elementOrder) {
    if (!candidateIds.has(id)) continue;
    const el = elements[id];
    if (!el || el.isDeleted || !el.visible || el.locked) continue;
    const raw = getRawElementBounds(el);
    const center = { x: (raw.minX + raw.maxX) / 2, y: (raw.minY + raw.maxY) / 2 };
    if (pointInPolygon(center, lassoPolygon)) {
      selected.push(id);
      continue;
    }
    const corners = [
      { x: raw.minX, y: raw.minY },
      { x: raw.maxX, y: raw.minY },
      { x: raw.maxX, y: raw.maxY },
      { x: raw.minX, y: raw.maxY },
    ];
    if (corners.some((c) => pointInPolygon(c, lassoPolygon))) {
      selected.push(id);
    }
  }

  return selected;
}

export function elementIntersectsSegment(el: SketchElement, a: Point, b: Point, radius = 8): boolean {
  if (el.isDeleted || !el.visible || el.locked) return false;
  if (hitTestElement(el, a, radius) || hitTestElement(el, b, radius)) return true;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  if (hitTestElement(el, mid, radius)) return true;

  if (
    el.type === 'line' ||
    el.type === 'polyline' ||
    el.type === 'arrow' ||
    el.type === 'connector'
  ) {
    const pts = getLinearWorldPoints(el);
    for (let i = 0; i < pts.length - 1; i++) {
      if (segmentsIntersect(a, b, pts[i], pts[i + 1])) return true;
    }
  } else if (el.type === 'freehand' || el.type === 'highlighter') {
    for (let i = 0; i < el.points.length - 1; i++) {
      const p1 = { x: el.x + el.points[i].x, y: el.y + el.points[i].y };
      const p2 = { x: el.x + el.points[i + 1].x, y: el.y + el.points[i + 1].y };
      if (segmentsIntersect(a, b, p1, p2)) return true;
    }
  } else {
    const raw = getRawElementBounds(el);
    const c = { x: (raw.minX + raw.maxX) / 2, y: (raw.minY + raw.maxY) / 2 };
    const la = el.angle ? rotatePoint(a, c, -el.angle) : a;
    const lb = el.angle ? rotatePoint(b, c, -el.angle) : b;
    const corners = [
      { x: raw.minX, y: raw.minY },
      { x: raw.maxX, y: raw.minY },
      { x: raw.maxX, y: raw.maxY },
      { x: raw.minX, y: raw.maxY },
    ];
    for (let i = 0; i < 4; i++) {
      if (segmentsIntersect(la, lb, corners[i], corners[(i + 1) % 4])) return true;
    }
  }
  return false;
}

export function getHandlePositions(
  bounds: Bounds,
  angle: number,
  zoom: number,
): Record<TransformHandle, Point> {
  const center = { x: bounds.cx, y: bounds.cy };
  const rotateOffset = 26 / Math.max(zoom, 0.2);
  const raw: Record<TransformHandle, Point> = {
    nw: { x: bounds.minX, y: bounds.minY },
    n: { x: bounds.cx, y: bounds.minY },
    ne: { x: bounds.maxX, y: bounds.minY },
    e: { x: bounds.maxX, y: bounds.cy },
    se: { x: bounds.maxX, y: bounds.maxY },
    s: { x: bounds.cx, y: bounds.maxY },
    sw: { x: bounds.minX, y: bounds.maxY },
    w: { x: bounds.minX, y: bounds.cy },
    rotate: { x: bounds.cx, y: bounds.minY - rotateOffset },
  };
  if (angle === 0) return raw;
  const rotated = {} as Record<TransformHandle, Point>;
  for (const key of Object.keys(raw) as TransformHandle[]) {
    rotated[key] = rotatePoint(raw[key], center, angle);
  }
  return rotated;
}

export function hitTestTransformHandles(
  bounds: Bounds,
  angle: number,
  point: Point,
  zoom: number,
): TransformHandle | null {
  const handles = getHandlePositions(bounds, angle, zoom);
  const hitRadius = 9 / Math.max(zoom, 0.25);
  const order: TransformHandle[] = ['rotate', 'nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w'];
  for (const handle of order) {
    if (distance(point, handles[handle]) <= hitRadius) {
      return handle;
    }
  }
  return null;
}
