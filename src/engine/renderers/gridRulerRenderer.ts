import type { Point } from '@/types/elements';
import type { GridSettings, Viewport } from '@/types/scene';
import type { AlignmentGuide } from '@/types/tools';
import type { Bounds } from '@/core/geometry/bounds';
import { getHandlePositions } from '@/core/geometry/hitTest';

export function renderGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport,
  grid: GridSettings,
  theme: 'light' | 'dark',
): void {
  if (!grid.enabled) return;
  const stepWorld = grid.size;
  const stepScreen = stepWorld * viewport.zoom;
  if (stepScreen < 8) return; // Avoid dense sub-pixel clutter when zoomed way out

  const worldLeft = -viewport.x / viewport.zoom;
  const worldTop = -viewport.y / viewport.zoom;
  const worldRight = (width - viewport.x) / viewport.zoom;
  const worldBottom = (height - viewport.y) / viewport.zoom;

  const startX = Math.floor(worldLeft / stepWorld) * stepWorld;
  const startY = Math.floor(worldTop / stepWorld) * stepWorld;

  ctx.save();
  if (grid.type === 'dots') {
    ctx.fillStyle = theme === 'dark' ? 'rgba(148, 163, 184, 0.28)' : 'rgba(100, 116, 139, 0.28)';
    const dotSize = Math.max(1, Math.min(2.2, viewport.zoom * 1.4));
    for (let wx = startX; wx <= worldRight; wx += stepWorld) {
      const sx = wx * viewport.zoom + viewport.x;
      for (let wy = startY; wy <= worldBottom; wy += stepWorld) {
        const sy = wy * viewport.zoom + viewport.y;
        ctx.fillRect(sx - dotSize / 2, sy - dotSize / 2, dotSize, dotSize);
      }
    }
  } else {
    ctx.strokeStyle = theme === 'dark' ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let wx = startX; wx <= worldRight; wx += stepWorld) {
      const sx = Math.round(wx * viewport.zoom + viewport.x) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let wy = startY; wy <= worldBottom; wy += stepWorld) {
      const sy = Math.round(wy * viewport.zoom + viewport.y) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function renderSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  angle: number,
  viewport: Viewport,
  locked = false,
): void {
  const handles = getHandlePositions(bounds, angle, viewport.zoom);
  const toScreen = (p: Point) => ({
    x: p.x * viewport.zoom + viewport.x,
    y: p.y * viewport.zoom + viewport.y,
  });

  const nw = toScreen(handles.nw);
  const ne = toScreen(handles.ne);
  const se = toScreen(handles.se);
  const sw = toScreen(handles.sw);
  const n = toScreen(handles.n);
  const rot = toScreen(handles.rotate);

  ctx.save();
  ctx.strokeStyle = locked ? '#94a3b8' : '#4f46e5';
  ctx.lineWidth = 1.5;
  ctx.setLineDash(locked ? [5, 4] : []);
  ctx.beginPath();
  ctx.moveTo(nw.x, nw.y);
  ctx.lineTo(ne.x, ne.y);
  ctx.lineTo(se.x, se.y);
  ctx.lineTo(sw.x, sw.y);
  ctx.closePath();
  ctx.stroke();

  if (!locked) {
    // Rotation stem
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(n.x, n.y);
    ctx.lineTo(rot.x, rot.y);
    ctx.stroke();

    const handleKeys = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
    for (const key of handleKeys) {
      const sp = toScreen(handles[key]);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#4f46e5';
      ctx.lineWidth = 1.5;
      ctx.fillRect(sp.x - 4, sp.y - 4, 8, 8);
      ctx.strokeRect(sp.x - 4, sp.y - 4, 8, 8);
    }

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#4f46e5';
    ctx.beginPath();
    ctx.arc(rot.x, rot.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function renderSmartGuides(
  ctx: CanvasRenderingContext2D,
  guides: AlignmentGuide[],
  viewport: Viewport,
): void {
  if (guides.length === 0) return;
  ctx.save();
  ctx.strokeStyle = '#ec4899';
  ctx.fillStyle = '#ec4899';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);

  for (const g of guides) {
    if (g.orientation === 'vertical') {
      const sx = g.position * viewport.zoom + viewport.x;
      const sy1 = g.start * viewport.zoom + viewport.y;
      const sy2 = g.end * viewport.zoom + viewport.y;
      ctx.beginPath();
      ctx.moveTo(sx, sy1);
      ctx.lineTo(sx, sy2);
      ctx.stroke();
      if (g.distanceLabel) {
        const my = (sy1 + sy2) / 2;
        ctx.save();
        ctx.setLineDash([]);
        ctx.font = '600 10px Inter, sans-serif';
        const w = ctx.measureText(g.distanceLabel).width + 8;
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(sx - w / 2, my - 9, w, 18);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(g.distanceLabel, sx, my);
        ctx.restore();
      }
    } else {
      const sy = g.position * viewport.zoom + viewport.y;
      const sx1 = g.start * viewport.zoom + viewport.x;
      const sx2 = g.end * viewport.zoom + viewport.x;
      ctx.beginPath();
      ctx.moveTo(sx1, sy);
      ctx.lineTo(sx2, sy);
      ctx.stroke();
      if (g.distanceLabel) {
        const mx = (sx1 + sx2) / 2;
        ctx.save();
        ctx.setLineDash([]);
        ctx.font = '600 10px Inter, sans-serif';
        const w = ctx.measureText(g.distanceLabel).width + 8;
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(mx - w / 2, sy - 9, w, 18);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(g.distanceLabel, mx, sy);
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

export function renderMarqueeOrLasso(
  ctx: CanvasRenderingContext2D,
  viewport: Viewport,
  marquee: { x: number; y: number; width: number; height: number } | null,
  lasso: Point[],
): void {
  ctx.save();
  if (marquee) {
    const sx = marquee.x * viewport.zoom + viewport.x;
    const sy = marquee.y * viewport.zoom + viewport.y;
    const sw = marquee.width * viewport.zoom;
    const sh = marquee.height * viewport.zoom;
    ctx.fillStyle = 'rgba(79, 70, 229, 0.1)';
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 1.25;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeRect(sx, sy, sw, sh);
  }
  if (lasso.length > 1) {
    ctx.fillStyle = 'rgba(79, 70, 229, 0.1)';
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(lasso[0].x * viewport.zoom + viewport.x, lasso[0].y * viewport.zoom + viewport.y);
    for (let i = 1; i < lasso.length; i++) {
      ctx.lineTo(lasso[i].x * viewport.zoom + viewport.x, lasso[i].y * viewport.zoom + viewport.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export interface LaserPoint extends Point {
  t: number;
}

export function renderLaserTrail(
  ctx: CanvasRenderingContext2D,
  points: LaserPoint[],
  viewport: Viewport,
  now: number,
): void {
  const active = points.filter((p) => now - p.t < 900);
  if (active.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < active.length; i++) {
    const p0 = active[i - 1];
    const p1 = active[i];
    const age = (now - p1.t) / 900;
    const alpha = Math.max(0, 1 - age);
    ctx.strokeStyle = `rgba(239, 68, 68, ${alpha})`;
    ctx.shadowColor = 'rgba(239, 68, 68, 0.7)';
    ctx.shadowBlur = 10;
    ctx.lineWidth = Math.max(1.5, 6 * alpha);
    ctx.beginPath();
    ctx.moveTo(p0.x * viewport.zoom + viewport.x, p0.y * viewport.zoom + viewport.y);
    ctx.lineTo(p1.x * viewport.zoom + viewport.x, p1.y * viewport.zoom + viewport.y);
    ctx.stroke();
  }
  const head = active[active.length - 1];
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(head.x * viewport.zoom + viewport.x, head.y * viewport.zoom + viewport.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderEraserTrail(
  ctx: CanvasRenderingContext2D,
  points: LaserPoint[],
  viewport: Viewport,
  now: number,
): void {
  const active = points.filter((p) => now - p.t < 320);
  if (active.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < active.length; i++) {
    const p0 = active[i - 1];
    const p1 = active[i];
    const alpha = Math.max(0, 1 - (now - p1.t) / 320) * 0.55;
    ctx.strokeStyle = `rgba(148, 163, 184, ${alpha})`;
    ctx.lineWidth = 10 * alpha + 2;
    ctx.beginPath();
    ctx.moveTo(p0.x * viewport.zoom + viewport.x, p0.y * viewport.zoom + viewport.y);
    ctx.lineTo(p1.x * viewport.zoom + viewport.x, p1.y * viewport.zoom + viewport.y);
    ctx.stroke();
  }
  ctx.restore();
}
