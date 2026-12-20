import rough from 'roughjs';
import type { Drawable, Options } from 'roughjs/bin/core';
import type { SketchElement } from '@/types/elements';

const roughGen = rough.generator();
const drawableCache = new Map<string, Drawable>();
const MAX_CACHE_SIZE = 15000;

function getCacheKey(el: SketchElement, suffix = ''): string {
  return `${el.id}:${el.versionNonce}:${el.roughness}:${el.fillStyle}:${el.fillColor}:${el.strokeColor}:${el.strokeWidth}:${el.strokeStyle}:${suffix}`;
}

export function getCachedDrawable(
  el: SketchElement,
  suffix: string,
  builder: () => Drawable,
): Drawable {
  const key = getCacheKey(el, suffix);
  const existing = drawableCache.get(key);
  if (existing) return existing;
  if (drawableCache.size > MAX_CACHE_SIZE) {
    // Evict oldest 20%
    let count = 0;
    const limit = Math.floor(MAX_CACHE_SIZE * 0.2);
    for (const k of drawableCache.keys()) {
      drawableCache.delete(k);
      if (++count >= limit) break;
    }
  }
  const drawable = builder();
  drawableCache.set(key, drawable);
  return drawable;
}

export function getRoughGenerator() {
  return roughGen;
}

export function buildRoughOptions(el: SketchElement): Options {
  const hasFill =
    el.fillStyle !== 'none' &&
    el.fillStyle !== 'gradient' &&
    el.fillStyle !== 'dots' &&
    el.fillColor !== 'transparent' &&
    el.fillColor !== '';

  let strokeLineDash: number[] | undefined;
  if (el.strokeStyle === 'dashed') {
    strokeLineDash = [Math.max(8, el.strokeWidth * 4), Math.max(6, el.strokeWidth * 3)];
  } else if (el.strokeStyle === 'dotted') {
    strokeLineDash = [Math.max(2, el.strokeWidth), Math.max(4, el.strokeWidth * 2.5)];
  }

  return {
    seed: el.seed || 1,
    roughness: el.roughness,
    bowing: el.roughness > 0 ? Math.min(2, el.roughness * 0.85) : 0,
    stroke: el.strokeColor === 'transparent' ? 'none' : el.strokeColor,
    strokeWidth: el.strokeWidth,
    strokeLineDash,
    fill: hasFill ? el.fillColor : undefined,
    fillStyle:
      el.fillStyle === 'cross-hatch'
        ? 'cross-hatch'
        : el.fillStyle === 'hachure'
          ? 'hachure'
          : el.fillStyle === 'solid'
            ? 'solid'
            : undefined,
    hachureGap: Math.max(5, el.strokeWidth * 2.5),
    hachureAngle: -41,
    fillWeight: Math.max(1, el.strokeWidth * 0.65),
    disableMultiStroke: el.roughness < 0.3,
  };
}

export function drawRoughDrawable(ctx: CanvasRenderingContext2D, drawable: Drawable): void {
  const sets = drawable.sets;
  const opts = drawable.options;

  for (const drawing of sets) {
    ctx.save();
    if (drawing.type === 'path') {
      ctx.beginPath();
      for (const op of drawing.ops) {
        const data = op.data;
        if (op.op === 'move') {
          ctx.moveTo(data[0], data[1]);
        } else if (op.op === 'bcurveTo') {
          ctx.bezierCurveTo(data[0], data[1], data[2], data[3], data[4], data[5]);
        } else if (op.op === 'lineTo') {
          ctx.lineTo(data[0], data[1]);
        }
      }
      if (opts.stroke && opts.stroke !== 'none') {
        ctx.strokeStyle = opts.stroke;
        ctx.lineWidth = opts.strokeWidth ?? 1;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (opts.strokeLineDash) ctx.setLineDash(opts.strokeLineDash);
        ctx.stroke();
      }
    } else if (drawing.type === 'fillPath') {
      ctx.beginPath();
      for (const op of drawing.ops) {
        const data = op.data;
        if (op.op === 'move') {
          ctx.moveTo(data[0], data[1]);
        } else if (op.op === 'bcurveTo') {
          ctx.bezierCurveTo(data[0], data[1], data[2], data[3], data[4], data[5]);
        } else if (op.op === 'lineTo') {
          ctx.lineTo(data[0], data[1]);
        }
      }
      ctx.closePath();
      if (opts.fill) {
        ctx.fillStyle = opts.fill;
        ctx.fill('evenodd');
      }
    } else if (drawing.type === 'fillSketch') {
      ctx.beginPath();
      for (const op of drawing.ops) {
        const data = op.data;
        if (op.op === 'move') {
          ctx.moveTo(data[0], data[1]);
        } else if (op.op === 'bcurveTo') {
          ctx.bezierCurveTo(data[0], data[1], data[2], data[3], data[4], data[5]);
        } else if (op.op === 'lineTo') {
          ctx.lineTo(data[0], data[1]);
        }
      }
      if (opts.fill) {
        ctx.strokeStyle = opts.fill;
        ctx.lineWidth = opts.fillWeight ?? Math.max(1, (opts.strokeWidth ?? 1) * 0.6);
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

export function createDotsPattern(
  ctx: CanvasRenderingContext2D,
  color: string,
  spacing = 10,
  radius = 1.6,
): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = spacing;
  tile.height = spacing;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  tctx.fillStyle = color;
  tctx.beginPath();
  tctx.arc(spacing / 2, spacing / 2, radius, 0, Math.PI * 2);
  tctx.fill();
  return ctx.createPattern(tile, 'repeat');
}
