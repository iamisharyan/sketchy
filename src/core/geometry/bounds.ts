import type { Point, SketchElement } from '@/types/elements';
import { rotatePoint } from './math';

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export function getRawElementBounds(el: SketchElement): { minX: number; minY: number; maxX: number; maxY: number } {
  if (
    (el.type === 'line' ||
      el.type === 'polyline' ||
      el.type === 'arrow' ||
      el.type === 'connector' ||
      el.type === 'freehand' ||
      el.type === 'highlighter') &&
    el.points.length > 0
  ) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const pt of el.points) {
      const px = el.x + pt.x;
      const py = el.y + pt.y;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    const pad = Math.max(el.strokeWidth, 4);
    return {
      minX: minX - pad,
      minY: minY - pad,
      maxX: maxX + pad,
      maxY: maxY + pad,
    };
  }

  let minX = Math.min(el.x, el.x + el.width);
  let minY = Math.min(el.y, el.y + el.height);
  let maxX = Math.max(el.x, el.x + el.width);
  let maxY = Math.max(el.y, el.y + el.height);

  if (el.type === 'callout' && el.tailPoint) {
    const tx = el.x + el.tailPoint.x;
    const ty = el.y + el.tailPoint.y;
    minX = Math.min(minX, tx);
    minY = Math.min(minY, ty);
    maxX = Math.max(maxX, tx);
    maxY = Math.max(maxY, ty);
  }

  return { minX, minY, maxX, maxY };
}

export function getElementBounds(el: SketchElement): Bounds {
  const raw = getRawElementBounds(el);
  if (el.angle === 0) {
    return {
      minX: raw.minX,
      minY: raw.minY,
      maxX: raw.maxX,
      maxY: raw.maxY,
      width: raw.maxX - raw.minX,
      height: raw.maxY - raw.minY,
      cx: (raw.minX + raw.maxX) / 2,
      cy: (raw.minY + raw.maxY) / 2,
    };
  }

  const center = { x: (raw.minX + raw.maxX) / 2, y: (raw.minY + raw.maxY) / 2 };
  const corners: Point[] = [
    { x: raw.minX, y: raw.minY },
    { x: raw.maxX, y: raw.minY },
    { x: raw.maxX, y: raw.maxY },
    { x: raw.minX, y: raw.maxY },
  ].map((p) => rotatePoint(p, center, el.angle));

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    if (c.x < minX) minX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.x > maxX) maxX = c.x;
    if (c.y > maxY) maxY = c.y;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

export function getCombinedBounds(elements: SketchElement[]): Bounds | null {
  if (elements.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    const b = getElementBounds(el);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

export function boundsIntersect(
  a: { minX: number; minY: number; maxX: number; maxY: number },
  b: { minX: number; minY: number; maxX: number; maxY: number },
): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

export function normalizeRect(x1: number, y1: number, x2: number, y2: number): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}
