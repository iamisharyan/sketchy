import React, { useEffect, useRef } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

interface RulersProps {
  width: number;
  height: number;
  cursorScreen: { x: number; y: number } | null;
}

const RULER_SIZE = 20;

function chooseTickStep(zoom: number): number {
  const targetPx = 70;
  const rawWorld = targetPx / Math.max(zoom, 0.05);
  const steps = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
  for (const s of steps) {
    if (s >= rawWorld) return s;
  }
  return 5000;
}

export const Rulers: React.FC<RulersProps> = ({ width, height, cursorScreen }) => {
  const showRulers = useAppStore((s) => s.showRulers);
  const resolvedTheme = useAppStore((s) => s.resolvedTheme);
  const activePage = useSceneStore((s) =>
    s.document.pages.find((p) => p.id === s.document.activePageId) ?? s.document.pages[0],
  );
  const vp = activePage.viewport;

  const topRef = useRef<HTMLCanvasElement>(null);
  const leftRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!showRulers) return;
    const dpr = window.devicePixelRatio || 1;
    const bg = resolvedTheme === 'dark' ? '#1e293b' : '#f1f5f9';
    const border = resolvedTheme === 'dark' ? '#334155' : '#cbd5e1';
    const textCol = resolvedTheme === 'dark' ? '#94a3b8' : '#475569';
    const accent = '#4f46e5';
    const step = chooseTickStep(vp.zoom);
    const subStep = step / 5;

    // Top Ruler
    const topCanvas = topRef.current;
    if (topCanvas) {
      topCanvas.width = Math.max(1, Math.floor(width * dpr));
      topCanvas.height = Math.floor(RULER_SIZE * dpr);
      const ctx = topCanvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, RULER_SIZE);
        ctx.strokeStyle = border;
        ctx.beginPath();
        ctx.moveTo(0, RULER_SIZE - 0.5);
        ctx.lineTo(width, RULER_SIZE - 0.5);
        ctx.stroke();

        const worldStart = Math.floor((-vp.x / vp.zoom) / subStep) * subStep;
        const worldEnd = ((width - vp.x) / vp.zoom) + subStep;

        ctx.fillStyle = textCol;
        ctx.font = '10px Inter, sans-serif';
        ctx.textBaseline = 'top';
        ctx.beginPath();
        for (let wx = worldStart; wx <= worldEnd; wx += subStep) {
          const sx = wx * vp.zoom + vp.x;
          if (sx < RULER_SIZE) continue;
          const isMajor = Math.abs(Math.round(wx / step) * step - wx) < 0.001;
          ctx.moveTo(sx, isMajor ? 4 : 13);
          ctx.lineTo(sx, RULER_SIZE);
          if (isMajor) {
            ctx.fillText(String(Math.round(wx)), sx + 3, 2);
          }
        }
        ctx.strokeStyle = textCol;
        ctx.lineWidth = 1;
        ctx.stroke();

        if (cursorScreen && cursorScreen.x >= RULER_SIZE) {
          ctx.strokeStyle = accent;
          ctx.beginPath();
          ctx.moveTo(cursorScreen.x, 0);
          ctx.lineTo(cursorScreen.x, RULER_SIZE);
          ctx.stroke();
        }
      }
    }

    // Left Ruler
    const leftCanvas = leftRef.current;
    if (leftCanvas) {
      leftCanvas.width = Math.floor(RULER_SIZE * dpr);
      leftCanvas.height = Math.max(1, Math.floor(height * dpr));
      const ctx = leftCanvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, RULER_SIZE, height);
        ctx.strokeStyle = border;
        ctx.beginPath();
        ctx.moveTo(RULER_SIZE - 0.5, 0);
        ctx.lineTo(RULER_SIZE - 0.5, height);
        ctx.stroke();

        const worldStart = Math.floor((-vp.y / vp.zoom) / subStep) * subStep;
        const worldEnd = ((height - vp.y) / vp.zoom) + subStep;

        ctx.fillStyle = textCol;
        ctx.font = '10px Inter, sans-serif';
        ctx.beginPath();
        for (let wy = worldStart; wy <= worldEnd; wy += subStep) {
          const sy = wy * vp.zoom + vp.y;
          if (sy < RULER_SIZE) continue;
          const isMajor = Math.abs(Math.round(wy / step) * step - wy) < 0.001;
          ctx.moveTo(isMajor ? 4 : 13, sy);
          ctx.lineTo(RULER_SIZE, sy);
          if (isMajor) {
            ctx.save();
            ctx.translate(11, sy + 3);
            ctx.rotate(-Math.PI / 2);
            ctx.textAlign = 'right';
            ctx.fillText(String(Math.round(wy)), 0, 0);
            ctx.restore();
          }
        }
        ctx.strokeStyle = textCol;
        ctx.lineWidth = 1;
        ctx.stroke();

        if (cursorScreen && cursorScreen.y >= RULER_SIZE) {
          ctx.strokeStyle = accent;
          ctx.beginPath();
          ctx.moveTo(0, cursorScreen.y);
          ctx.lineTo(RULER_SIZE, cursorScreen.y);
          ctx.stroke();
        }
      }
    }
  }, [showRulers, width, height, vp.x, vp.y, vp.zoom, cursorScreen, resolvedTheme]);

  if (!showRulers) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
      <canvas
        ref={topRef}
        style={{ width, height: RULER_SIZE }}
        className="absolute top-0 left-0 block"
      />
      <canvas
        ref={leftRef}
        style={{ width: RULER_SIZE, height }}
        className="absolute top-0 left-0 block"
      />
      <div
        className="absolute top-0 left-0 border-r border-b border-[var(--sf-border)] bg-[var(--sf-surface-muted)]"
        style={{ width: RULER_SIZE, height: RULER_SIZE }}
      />
    </div>
  );
};
