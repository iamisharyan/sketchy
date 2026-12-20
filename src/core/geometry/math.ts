import type { Point } from '@/types/elements';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function rotatePoint(point: Point, center: Point, angle: number): Point {
  if (angle === 0) return point;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export function pointToSegmentDistance(p: Point, a: Point, b: Point): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq === 0) return distance(p, a);
  let t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq;
  t = clamp(t, 0, 1);
  const projX = a.x + t * vx;
  const projY = a.y + t * vy;
  return Math.hypot(p.x - projX, p.y - projY);
}

export function segmentsIntersect(a1: Point, a2: Point, b1: Point, b2: Point): boolean {
  const ccw = (p1: Point, p2: Point, p3: Point): number =>
    (p3.y - p1.y) * (p2.x - p1.x) - (p2.y - p1.y) * (p3.x - p1.x);
  const d1 = ccw(a1, a2, b1);
  const d2 = ccw(a1, a2, b2);
  const d3 = ccw(b1, b2, a1);
  const d4 = ccw(b1, b2, a2);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  const onSeg = (p: Point, q: Point, r: Point) =>
    q.x <= Math.max(p.x, r.x) &&
    q.x >= Math.min(p.x, r.x) &&
    q.y <= Math.max(p.y, r.y) &&
    q.y >= Math.min(p.y, r.y);
  if (d1 === 0 && onSeg(a1, b1, a2)) return true;
  if (d2 === 0 && onSeg(a1, b2, a2)) return true;
  if (d3 === 0 && onSeg(b1, a1, b2)) return true;
  if (d4 === 0 && onSeg(b1, a2, b2)) return true;
  return false;
}

export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function getRegularPolygonVertices(
  x: number,
  y: number,
  width: number,
  height: number,
  sides: number,
): Point[] {
  const cx = x + width / 2;
  const cy = y + height / 2;
  const rx = Math.abs(width) / 2;
  const ry = Math.abs(height) / 2;
  const count = Math.max(3, Math.round(sides));
  const verts: Point[] = [];
  for (let i = 0; i < count; i++) {
    const theta = -Math.PI / 2 + (i * 2 * Math.PI) / count;
    verts.push({
      x: cx + rx * Math.cos(theta),
      y: cy + ry * Math.sin(theta),
    });
  }
  return verts;
}

export function getStarVertices(
  x: number,
  y: number,
  width: number,
  height: number,
  pointsCount: number,
  innerRatio = 0.45,
): Point[] {
  const cx = x + width / 2;
  const cy = y + height / 2;
  const rx = Math.abs(width) / 2;
  const ry = Math.abs(height) / 2;
  const count = Math.max(3, Math.round(pointsCount));
  const total = count * 2;
  const verts: Point[] = [];
  for (let i = 0; i < total; i++) {
    const theta = -Math.PI / 2 + (i * Math.PI) / count;
    const factor = i % 2 === 0 ? 1 : clamp(innerRatio, 0.15, 0.9);
    verts.push({
      x: cx + rx * factor * Math.cos(theta),
      y: cy + ry * factor * Math.sin(theta),
    });
  }
  return verts;
}

export function getTriangleVertices(x: number, y: number, width: number, height: number): Point[] {
  return [
    { x: x + width / 2, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

export function getDiamondVertices(x: number, y: number, width: number, height: number): Point[] {
  return [
    { x: x + width / 2, y },
    { x: x + width, y: y + height / 2 },
    { x: x + width / 2, y: y + height },
    { x, y: y + height / 2 },
  ];
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'sf-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36);
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2147483647) + 1;
}

export function detectTextDirection(text: string): 'ltr' | 'rtl' {
  // Check first strong directional character (Hebrew/Arabic range)
  const rtlRegex = /[\u0591-\u07FF\u200F\u202B\u202E\uFB1D-\uFDFD\uFE70-\uFEFC]/;
  const ltrRegex = /[A-Za-z\u00C0-\u02B8]/;
  for (const ch of text) {
    if (rtlRegex.test(ch)) return 'rtl';
    if (ltrRegex.test(ch)) return 'ltr';
  }
  return 'ltr';
}
