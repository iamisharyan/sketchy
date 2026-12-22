import getStroke, { type StrokeOptions } from 'perfect-freehand';
import type { FreehandElement, FreehandPreset } from '@/types/elements';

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

function getStrokeConfig(el: FreehandElement): {
  options: StrokeOptions;
  alpha: number;
  grainPass: boolean;
  neonGlow: boolean;
} {
  const preset: FreehandPreset =
    el.strokePreset ?? (el.type === 'highlighter' ? 'highlighter-chisel' : 'pen-fountain');
  const w = Math.max(1, el.strokeWidth);

  switch (preset) {
    case 'pencil-mechanical':
      return {
        options: {
          size: Math.max(1.6, w * 1.15),
          thinning: 0.12,
          smoothing: 0.35,
          streamline: 0.4,
          simulatePressure: el.simulatePressure,
          start: { taper: 2, cap: true },
          end: { taper: 2, cap: true },
        },
        alpha: 0.88,
        grainPass: true,
        neonGlow: false,
      };
    case 'pencil-charcoal':
      return {
        options: {
          size: Math.max(6, w * 3.6),
          thinning: 0.58,
          smoothing: 0.4,
          streamline: 0.3,
          simulatePressure: el.simulatePressure,
          start: { taper: 10, cap: true },
          end: { taper: 14, cap: true },
        },
        alpha: 0.72,
        grainPass: true,
        neonGlow: false,
      };
    case 'pencil-colored':
      return {
        options: {
          size: Math.max(3, w * 2.1),
          thinning: 0.38,
          smoothing: 0.45,
          streamline: 0.38,
          simulatePressure: el.simulatePressure,
          start: { taper: 6, cap: true },
          end: { taper: 6, cap: true },
        },
        alpha: 0.82,
        grainPass: true,
        neonGlow: false,
      };
    case 'pencil-hb':
      return {
        options: {
          size: Math.max(2, w * 1.65),
          thinning: 0.42,
          smoothing: 0.42,
          streamline: 0.35,
          simulatePressure: el.simulatePressure,
          start: { taper: 6, cap: true },
          end: { taper: 8, cap: true },
        },
        alpha: 0.84,
        grainPass: true,
        neonGlow: false,
      };
    case 'pen-ballpoint':
      return {
        options: {
          size: Math.max(1.8, w * 1.5),
          thinning: 0.14,
          smoothing: 0.55,
          streamline: 0.55,
          simulatePressure: el.simulatePressure,
          start: { taper: 2, cap: true },
          end: { taper: 2, cap: true },
        },
        alpha: 1,
        grainPass: false,
        neonGlow: false,
      };
    case 'pen-fineliner':
      return {
        options: {
          size: Math.max(1.5, w * 1.3),
          thinning: 0,
          smoothing: 0.65,
          streamline: 0.62,
          simulatePressure: false,
          start: { taper: 0, cap: true },
          end: { taper: 0, cap: true },
        },
        alpha: 1,
        grainPass: false,
        neonGlow: false,
      };
    case 'pen-brush':
      return {
        options: {
          size: Math.max(4, w * 3.4),
          thinning: 0.78,
          smoothing: 0.55,
          streamline: 0.45,
          simulatePressure: el.simulatePressure,
          start: { taper: 16, cap: true },
          end: { taper: 20, cap: true },
        },
        alpha: 1,
        grainPass: false,
        neonGlow: false,
      };
    case 'pen-fountain':
      return {
        options: {
          size: Math.max(2, w * 2.2),
          thinning: 0.62,
          smoothing: 0.5,
          streamline: 0.45,
          simulatePressure: el.simulatePressure,
          start: { taper: 10, cap: true },
          end: { taper: 12, cap: true },
        },
        alpha: 1,
        grainPass: false,
        neonGlow: false,
      };
    case 'highlighter-pastel':
      return {
        options: {
          size: Math.max(16, w * 5.2),
          thinning: 0.04,
          smoothing: 0.6,
          streamline: 0.55,
          simulatePressure: false,
          start: { taper: 0, cap: true },
          end: { taper: 0, cap: true },
        },
        alpha: 0.3,
        grainPass: false,
        neonGlow: false,
      };
    case 'highlighter-neon':
      return {
        options: {
          size: Math.max(14, w * 4.2),
          thinning: 0.08,
          smoothing: 0.5,
          streamline: 0.5,
          simulatePressure: false,
          start: { taper: 0, cap: true },
          end: { taper: 0, cap: true },
        },
        alpha: 0.5,
        grainPass: false,
        neonGlow: true,
      };
    case 'highlighter-underline':
      return {
        options: {
          size: Math.max(8, w * 2.6),
          thinning: 0.06,
          smoothing: 0.62,
          streamline: 0.6,
          simulatePressure: false,
          start: { taper: 0, cap: true },
          end: { taper: 0, cap: true },
        },
        alpha: 0.46,
        grainPass: false,
        neonGlow: false,
      };
    case 'highlighter-chisel':
    default:
      return {
        options: {
          size: Math.max(14, w * 4.5),
          thinning: 0.1,
          smoothing: 0.5,
          streamline: 0.45,
          simulatePressure: false,
          start: { taper: 0, cap: true },
          end: { taper: 0, cap: true },
        },
        alpha: 0.38,
        grainPass: false,
        neonGlow: false,
      };
  }
}

export function getFreehandPathData(el: FreehandElement): string {
  const inputPoints = el.points.map((pt) => [pt.x, pt.y, pt.pressure ?? 0.5]);
  const { options } = getStrokeConfig(el);
  const stroke = getStroke(inputPoints, options);
  return getSvgPathFromStroke(stroke);
}

export function renderFreehandElement(
  ctx: CanvasRenderingContext2D,
  el: FreehandElement,
  theme: 'light' | 'dark' = 'light',
): void {
  if (el.points.length === 0) return;

  const isDarkInk =
    el.strokeColor === '#000000' || el.strokeColor === '#0f172a' || el.strokeColor === '#1e293b';
  const color =
    el.type === 'freehand' && theme === 'dark' && isDarkInk ? '#f1f5f9' : el.strokeColor;
  const { alpha, grainPass, neonGlow } = getStrokeConfig(el);

  if (el.points.length === 1) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = color;
    const r =
      el.type === 'highlighter' ? Math.max(6, el.strokeWidth * 2) : Math.max(1.5, el.strokeWidth);
    ctx.beginPath();
    ctx.arc(el.x + el.points[0].x, el.y + el.points[0].y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const p0 = el.points[0];
  const presetKey = el.strokePreset ?? el.type;
  const cacheKey = `${el.id}:${el.versionNonce}:${el.strokeWidth}:${presetKey}:${el.points.length}:${Math.round(p0.x)},${Math.round(p0.y)}`;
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
  ctx.globalAlpha *= alpha;

  if (el.type === 'highlighter') {
    ctx.globalCompositeOperation = theme === 'dark' ? 'screen' : 'multiply';
    if (neonGlow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
    }
  }

  ctx.fillStyle = color;

  if (path) {
    ctx.fill(path);
    if (grainPass) {
      // Subtle textured graphite grain along the edge
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.9;
      ctx.setLineDash([1.5, 2.5]);
      ctx.globalAlpha *= 0.45;
      ctx.stroke(path);
    }
  } else {
    ctx.beginPath();
    ctx.strokeStyle = color;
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
