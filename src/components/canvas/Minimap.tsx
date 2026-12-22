import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { getCombinedBounds, getElementBounds } from '@/core/geometry/bounds';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

interface MinimapProps {
  canvasWidth: number;
  canvasHeight: number;
}

const MAP_W = 160;
const MAP_H = 100;

export const Minimap: React.FC<MinimapProps> = ({ canvasWidth, canvasHeight }) => {
  const showMinimap = useAppStore((s) => s.showMinimap);
  const toggleMinimap = useAppStore((s) => s.toggleMinimap);
  const resolvedTheme = useAppStore((s) => s.resolvedTheme);
  const activePage = useSceneStore((s) =>
    s.document.pages.find((p) => p.id === s.document.activePageId) ?? s.document.pages[0],
  );
  const staticDirtyCounter = useSceneStore((s) => s.staticDirtyCounter);
  const setViewport = useSceneStore((s) => s.setViewport);
  const zoomToFit = useSceneStore((s) => s.zoomToFit);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dragging, setDragging] = useState(false);

  const vp = activePage.viewport;

  // Cache combined bounds and sampled mini-rects ONLY when scene elements change, NOT on pan/zoom frames
  const { elsBounds, sampledRects } = useMemo(() => {
    const order = activePage.elementOrder;
    const stride = order.length > 2500 ? Math.ceil(order.length / 2500) : 1;
    const sampled = [];
    for (let i = 0; i < order.length; i += stride) {
      const el = activePage.elements[order[i]];
      if (el && !el.isDeleted && el.visible) sampled.push(el);
    }
    const drawStride = sampled.length > 240 ? Math.ceil(sampled.length / 240) : 1;
    const rects: { minX: number; minY: number; width: number; height: number; fill: string | null }[] = [];
    for (let i = 0; i < sampled.length; i += drawStride) {
      const el = sampled[i];
      const b = getElementBounds(el);
      rects.push({
        minX: b.minX,
        minY: b.minY,
        width: b.width,
        height: b.height,
        fill: el.fillColor !== 'transparent' && el.fillStyle !== 'none' ? el.fillColor : null,
      });
    }
    return { elsBounds: getCombinedBounds(sampled), sampledRects: rects };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage.elements, activePage.elementOrder, staticDirtyCounter]);

  const worldBox = useMemo(() => {
    const vpLeft = -vp.x / vp.zoom;
    const vpTop = -vp.y / vp.zoom;
    const vpRight = (canvasWidth - vp.x) / vp.zoom;
    const vpBottom = (canvasHeight - vp.y) / vp.zoom;

    const minX = Math.min(elsBounds?.minX ?? vpLeft, vpLeft) - 120;
    const minY = Math.min(elsBounds?.minY ?? vpTop, vpTop) - 120;
    const maxX = Math.max(elsBounds?.maxX ?? vpRight, vpRight) + 120;
    const maxY = Math.max(elsBounds?.maxY ?? vpBottom, vpBottom) + 120;
    const w = Math.max(400, maxX - minX);
    const h = Math.max(300, maxY - minY);
    const scale = Math.min((MAP_W - 12) / w, (MAP_H - 12) / h);
    const offsetX = (MAP_W - w * scale) / 2 - minX * scale;
    const offsetY = (MAP_H - h * scale) / 2 - minY * scale;
    return { scale, offsetX, offsetY, vpLeft, vpTop, vpW: vpRight - vpLeft, vpH: vpBottom - vpTop };
  }, [elsBounds, vp.x, vp.y, vp.zoom, canvasWidth, canvasHeight]);

  useEffect(() => {
    if (!showMinimap) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.floor(MAP_W * dpr);
    const targetH = Math.floor(MAP_H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, MAP_W, MAP_H);

    const { scale, offsetX, offsetY, vpLeft, vpTop, vpW, vpH } = worldBox;
    const defaultFill = resolvedTheme === 'dark' ? '#64748b' : '#94a3b8';

    for (const r of sampledRects) {
      ctx.fillStyle = r.fill ?? defaultFill;
      ctx.fillRect(
        r.minX * scale + offsetX,
        r.minY * scale + offsetY,
        Math.max(2, r.width * scale),
        Math.max(2, r.height * scale),
      );
    }

    // Draw viewport frame
    const vx = vpLeft * scale + offsetX;
    const vy = vpTop * scale + offsetY;
    const vw = vpW * scale;
    const vh = vpH * scale;
    ctx.fillStyle = 'rgba(79, 70, 229, 0.14)';
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 1.5;
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeRect(vx, vy, vw, vh);
  }, [showMinimap, worldBox, sampledRects, resolvedTheme, staticDirtyCounter]);

  if (!showMinimap) return null;

  const panToClientPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const { scale, offsetX, offsetY } = worldBox;
    const worldX = (mx - offsetX) / scale;
    const worldY = (my - offsetY) / scale;
    setViewport(
      {
        x: canvasWidth / 2 - worldX * vp.zoom,
        y: canvasHeight / 2 - worldY * vp.zoom,
        zoom: vp.zoom,
      },
      true,
    );
  };

  return (
    <div
      data-testid="minimap"
      className="sf-panel pointer-events-auto absolute right-2.5 bottom-[102px] z-20 overflow-hidden rounded-xl p-1.5 md:right-4 md:bottom-[68px]"
      aria-label="Canvas minimap"
    >
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="text-[10px] font-semibold tracking-wider text-[var(--sf-text-muted)] uppercase">
          Map ({activePage.elementOrder.length})
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => zoomToFit(canvasWidth, canvasHeight)}
            title="Zoom to fit (Shift+1)"
            aria-label="Zoom to fit"
            className="sf-btn rounded p-0.5 text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)] hover:text-[var(--sf-text)]"
          >
            <Maximize2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={toggleMinimap}
            title="Hide minimap"
            aria-label="Hide minimap"
            className="sf-btn rounded p-0.5 text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)] hover:text-[var(--sf-text)]"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        style={{ width: MAP_W, height: MAP_H }}
        className="block cursor-crosshair rounded-lg bg-[var(--sf-surface-muted)]/60"
        onPointerDown={(e) => {
          setDragging(true);
          panToClientPoint(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (dragging) panToClientPoint(e.clientX, e.clientY);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerLeave={() => setDragging(false)}
        data-dirty={staticDirtyCounter}
      />
    </div>
  );
};
