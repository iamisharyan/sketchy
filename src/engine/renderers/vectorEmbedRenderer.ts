import type { EmbedElement, VectorElement } from '@/types/elements';
import { buildRoughOptions, drawRoughDrawable, getCachedDrawable, getRoughGenerator } from './roughRenderer';

export function renderVectorElement(ctx: CanvasRenderingContext2D, el: VectorElement): void {
  const sx = el.width / Math.max(1, el.viewBox.width);
  const sy = el.height / Math.max(1, el.viewBox.height);

  ctx.save();
  ctx.translate(el.x, el.y);
  ctx.scale(sx, sy);

  if (el.roughness > 0.4) {
    const gen = getRoughGenerator();
    el.paths.forEach((p, idx) => {
      const drawable = getCachedDrawable(el, `vec-${idx}`, () =>
        gen.path(p.d, {
          ...buildRoughOptions(el),
          strokeWidth: (p.strokeWidth ?? el.strokeWidth) / Math.max(0.5, (sx + sy) / 2),
          fill: p.fill && p.fill !== 'none' ? (p.fill === 'currentColor' ? el.strokeColor : p.fill) : undefined,
        }),
      );
      drawRoughDrawable(ctx, drawable);
    });
  } else {
    for (const p of el.paths) {
      if (!p.d || typeof Path2D === 'undefined') continue;
      const path2d = new Path2D(p.d);
      if (p.fill && p.fill !== 'none') {
        ctx.fillStyle = p.fill === 'currentColor' ? el.strokeColor : p.fill;
        ctx.fill(path2d);
      } else if (el.fillStyle !== 'none' && el.fillColor !== 'transparent') {
        ctx.fillStyle = el.fillColor;
        ctx.fill(path2d);
      }

      if (p.stroke !== 'none') {
        ctx.strokeStyle =
          p.stroke && p.stroke !== 'currentColor'
            ? p.stroke
            : el.strokeColor !== 'transparent'
              ? el.strokeColor
              : '#1e293b';
        ctx.lineWidth = p.strokeWidth ?? Math.max(1.5, el.strokeWidth / Math.max(0.5, (sx + sy) / 2));
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke(path2d);
      }
    }
  }
  ctx.restore();
}

export function renderEmbedElement(ctx: CanvasRenderingContext2D, el: EmbedElement): void {
  ctx.save();
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(el.x, el.y, el.width, el.height, Math.max(10, el.cornerRadius));
  } else {
    ctx.rect(el.x, el.y, el.width, el.height);
  }
  ctx.fill();
  ctx.stroke();

  // Top label bar
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(el.x + 1, el.y + 1, el.width - 2, 32);

  const badgeCol =
    el.provider === 'youtube' ? '#ef4444' : el.provider === 'loom' ? '#6366f1' : '#0ea5e9';
  ctx.fillStyle = badgeCol;
  ctx.fillRect(el.x + 12, el.y + 8, 56, 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 10px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(el.provider.toUpperCase(), el.x + 40, el.y + 16);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 12px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(el.title || el.url, el.x + 76, el.y + 16, Math.max(40, el.width - 90));

  // Center play / preview indicator
  if (!el.interactive) {
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2 + 12;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 10);
    ctx.lineTo(cx + 12, cy);
    ctx.lineTo(cx - 7, cy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Click to activate interactive embed', cx, cy + 40);
  }
  ctx.restore();
}
