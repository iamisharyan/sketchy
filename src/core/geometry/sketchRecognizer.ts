import type { FreehandElement, LinearElement, Point, ShapeElement, SketchElement } from '@/types/elements';
import type { StyleDefaults } from '@/types/tools';
import { createBaseElementProps } from './elementOps';
import { distance, pointToSegmentDistance } from './math';

function simplifyRDP(points: Point[], epsilon: number): Point[] {
  if (points.length <= 2) return points;
  let dmax = 0;
  let index = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = pointToSegmentDistance(points[i], points[0], points[end]);
    if (d > dmax) {
      dmax = d;
      index = i;
    }
  }
  if (dmax > epsilon) {
    const left = simplifyRDP(points.slice(0, index + 1), epsilon);
    const right = simplifyRDP(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

export function recognizeFreehandElement(
  el: FreehandElement,
  pageId: string,
  style: StyleDefaults,
): SketchElement {
  const worldPts = el.points.map((p) => ({ x: el.x + p.x, y: el.y + p.y }));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let pathLen = 0;

  for (let i = 0; i < worldPts.length; i++) {
    const p = worldPts[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) pathLen += distance(worldPts[i - 1], p);
  }

  const width = Math.max(24, maxX - minX);
  const height = Math.max(24, maxY - minY);
  const diag = Math.hypot(width, height);
  const startEndDist = worldPts.length >= 2 ? distance(worldPts[0], worldPts[worldPts.length - 1]) : 0;
  const isClosed = worldPts.length >= 4 && startEndDist <= Math.max(28, diag * 0.28);

  if (!isClosed && worldPts.length >= 2) {
    const start = worldPts[0];
    const end = worldPts[worldPts.length - 1];
    const lineDist = Math.max(1, distance(start, end));
    const straightness = pathLen / lineDist;
    const isArrow = straightness > 1.15 && worldPts.length > 5;
    const linear: LinearElement = {
      ...createBaseElementProps(pageId, style, {
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        width: Math.max(1, Math.abs(end.x - start.x)),
        height: Math.max(1, Math.abs(end.y - start.y)),
        strokeColor: el.strokeColor,
        fillColor: 'transparent',
        fillStyle: 'none',
        strokeWidth: el.strokeWidth,
        roughness: 0.4,
      }),
      type: isArrow ? 'arrow' : 'line',
      points: [
        { x: start.x - Math.min(start.x, end.x), y: start.y - Math.min(start.y, end.y) },
        { x: end.x - Math.min(start.x, end.x), y: end.y - Math.min(start.y, end.y) },
      ],
      routingMode: 'straight',
      startArrowhead: 'none',
      endArrowhead: isArrow ? 'arrow' : 'none',
    };
    return linear;
  }

  const simplified = simplifyRDP(worldPts, Math.max(8, diag * 0.06));
  const corners = Math.max(0, simplified.length - 1);

  // Check diamond vs rectangle vs ellipse vs triangle
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  let type: ShapeElement['type'] = 'rounded-rectangle';

  if (corners === 3) {
    type = 'triangle';
  } else if (corners === 4 || corners === 5) {
    // Check if vertices lie closer to edge midpoints (diamond) or corners (rectangle)
    let edgeMidScore = 0;
    for (const v of simplified.slice(0, -1)) {
      const nearMidX = Math.abs(v.x - cx) < width * 0.22;
      const nearMidY = Math.abs(v.y - cy) < height * 0.22;
      if (nearMidX || nearMidY) edgeMidScore++;
    }
    type = edgeMidScore >= 3 ? 'diamond' : 'rounded-rectangle';
  } else if (corners >= 6) {
    // Check radial variance around center -> ellipse
    const rx = width / 2;
    const ry = height / 2;
    let avgRadialErr = 0;
    for (const p of worldPts) {
      const nr = Math.hypot((p.x - cx) / Math.max(1, rx), (p.y - cy) / Math.max(1, ry));
      avgRadialErr += Math.abs(nr - 1);
    }
    avgRadialErr /= Math.max(1, worldPts.length);
    type = avgRadialErr < 0.22 ? 'ellipse' : 'rounded-rectangle';
  }

  return {
    ...createBaseElementProps(pageId, style, {
      x: minX,
      y: minY,
      width,
      height,
      strokeColor: el.strokeColor,
      fillColor: style.fillColor !== 'transparent' ? style.fillColor : '#eef2ff',
      fillStyle: 'solid',
      strokeWidth: el.strokeWidth,
      roughness: 0.3,
      cornerRadius: type === 'rounded-rectangle' ? 10 : 0,
    }),
    type,
  };
}

export function cleanFreehandStrokes(
  strokes: FreehandElement[],
  pageId: string,
  style: StyleDefaults,
): { cleaned: SketchElement[]; removedIds: string[] } {
  const cleaned = strokes.map((s) => recognizeFreehandElement(s, pageId, style));
  const removedIds = strokes.map((s) => s.id);
  return { cleaned, removedIds };
}
