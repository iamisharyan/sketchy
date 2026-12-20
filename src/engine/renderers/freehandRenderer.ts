import getStroke from 'perfect-freehand';
import type { FreehandElement } from '@/types/elements';

const strokePathCache = new Map<string, Path2D>();
const MAX_FREEHAND_CACHE = 8000;

function getSvgPathFromStroke(stroke: number[][]): string {
  if (stroke.length === 0) return '';
  const d: (string | number)[] = [];
  const [first] = stroke;
  d.push('M', first[0].toFixed(2), first[1].toFixed(2), 'Q');
  for (let i = 0; i < stroke.length; i++) {
    const p0 = stroke[i];
    const p1 = stroke[(i + 1) % stroke.length];
    d.push(
      p0[0].toFixed(2),
      p0[1].toFixed(2),
      ((p0[0] + p1[0]) / 2).toFixed(2),
      ((p0[1] + p1[1]) / 2).toFixed(2),
    );
  }
  d.push('Z');
  return d.join(' ');
}

export function getFreehandPathData(el: FreehandElement): string {
  const inputPoints = el.points.map((pt) => [pt.x, pt.y, pt.pressure ?? 0.5]);
  const isHighlighter = el.type === 'highlighter';
  const stroke = getStroke(inputPoints, {
    size: isHighlighter ? Math.max(14, el.strokeWidth * 4.5) : Math.max(2, el.strokeWidth * 2.2),
    thinning: isHighlighter ? 0.1 : 0.55,
    smoothing: 0.5,
    streamline: 0.45,
    simulatePressure: el.simulatePressure,
    start: { taper: isHighlighter ? 0 : 8, cap: true },
    end: { taper: isHighlighter ? 0 : 8, cap: true },
  });
  return getSvgPathFromStroke(stroke);
}

export function renderFreehandElement(ctx: CanvasRenderingContext2D, el: FreehandElement): void {
  if (el.points.length === 0) return;

  if (el.points.length === 1) {
    ctx.save();
    ctx.fillStyle = el.strokeColor;
    const r = el.type === 'highlighter' ? Math.max(6, el.strokeWidth * 2) : Math.max(1.5, el.strokeWidth);
    ctx.beginPath();
    ctx.arc(el.x + el.points[0].x, el.y + el.points[0].y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const cacheKey = `${el.id}:${el.versionNonce}:${el.strokeWidth}:${el.type}`;
  let path = strokePathCache.get(cacheKey);
  if (!path && typeof Path2D !== 'undefined') {
    if (strokePathCache.size > MAX_FREEHAND_CACHE) {
      let n = 0;
      for (const k of strokePathCache.keys()) {
        strokePathCache.delete(k);
        if (++n > 1000) break;
      }
    }
    const d = getFreehandPathData(el);
    if (d) {
      path = new Path2D(d);
      strokePathCache.set(cacheKey, path);
    }
  }

  ctx.save();
  ctx.translate(el.x, el.y);
  if (el.type === 'highlighter') {
    ctx.globalAlpha *= 0.38;
    ctx.globalCompositeOperation = 'multiply';
  }
  ctx.fillStyle = el.strokeColor;

  if (path) {
    ctx.fill(path);
  } else {
    ctx.beginPath();
    ctx.strokeStyle = el.strokeColor;
    ctx.lineWidth = el.type === 'highlighter' ? el.strokeWidth * 4 : el.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(el.points[0].x, el.points[0].y);
    for (let i = 1; i < el.points.length; i++) {
      ctx.lineTo(el.points[i].x, el.points[i].y);
    }
    ctx.stroke();
  }
  ctx.restore();
}
