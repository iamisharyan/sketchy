import React from 'react';
import { Crosshair, Grid3x3, Magnet, Map as MapIcon, Minus, Plus, Ruler } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export const ZoomControls: React.FC = () => {
  const showRulers = useAppStore((s) => s.showRulers);
  const toggleRulers = useAppStore((s) => s.toggleRulers);
  const showMinimap = useAppStore((s) => s.showMinimap);
  const toggleMinimap = useAppStore((s) => s.toggleMinimap);

  const activePage = useSceneStore((s) =>
    s.document.pages.find((p) => p.id === s.document.activePageId) ?? s.document.pages[0],
  );
  const selectedCount = useSceneStore((s) => s.selectedIds.length);
  const setViewport = useSceneStore((s) => s.setViewport);
  const setPageGrid = useSceneStore((s) => s.setPageGrid);
  const zoomToFit = useSceneStore((s) => s.zoomToFit);
  const zoomToSelection = useSceneStore((s) => s.zoomToSelection);

  const vp = activePage.viewport;
  const zoomPct = Math.round(vp.zoom * 100);

  const zoomBy = (factor: number) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const nextZoom = Math.max(0.05, Math.min(8, vp.zoom * factor));
    const worldCx = (w / 2 - vp.x) / vp.zoom;
    const worldCy = (h / 2 - vp.y) / vp.zoom;
    setViewport(
      {
        x: w / 2 - worldCx * nextZoom,
        y: h / 2 - worldCy * nextZoom,
        zoom: nextZoom,
      },
      true,
    );
  };

  return (
    <div className="sf-panel pointer-events-auto fixed right-2.5 bottom-[62px] z-20 flex h-8 items-center gap-0.5 rounded-xl px-1.5 py-1 text-xs md:right-4 md:bottom-4 md:h-9">
      <button
        type="button"
        onClick={() => setPageGrid({ enabled: !activePage.grid.enabled })}
        aria-pressed={activePage.grid.enabled}
        aria-label="Toggle grid"
        title="Toggle Grid"
        data-testid="toggle-grid-btn"
        className={`sf-btn rounded-lg p-1.5 ${
          activePage.grid.enabled
            ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
            : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
        }`}
      >
        <Grid3x3 className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={() => setPageGrid({ snap: !activePage.grid.snap })}
        aria-pressed={activePage.grid.snap}
        aria-label="Snap to grid"
        title="Snap to Grid"
        data-testid="toggle-snap-btn"
        className={`sf-btn hidden rounded-lg p-1.5 sm:inline-flex ${
          activePage.grid.snap
            ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
            : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
        }`}
      >
        <Magnet className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={toggleRulers}
        aria-pressed={showRulers}
        aria-label="Toggle rulers"
        title="Toggle Rulers"
        data-testid="toggle-rulers-btn"
        className={`sf-btn hidden rounded-lg p-1.5 sm:inline-flex ${
          showRulers
            ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
            : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
        }`}
      >
        <Ruler className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={toggleMinimap}
        aria-pressed={showMinimap}
        aria-label="Toggle minimap"
        title="Toggle Minimap"
        data-testid="toggle-minimap-btn"
        className={`sf-btn rounded-lg p-1.5 ${
          showMinimap
            ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
            : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
        }`}
      >
        <MapIcon className="h-3.5 w-3.5" />
      </button>

      <div className="mx-0.5 h-4 w-px bg-[var(--sf-border)]" />

      <button
        type="button"
        onClick={() => zoomBy(1 / 1.2)}
        aria-label="Zoom out"
        title="Zoom out (Ctrl+-)"
        className="sf-btn rounded-lg p-1.5 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={() => setViewport({ ...vp, zoom: 1 }, true)}
        title="Reset zoom to 100% (Ctrl+0)"
        aria-label={`${zoomPct}% — Reset zoom`}
        data-testid="zoom-reset-btn"
        className="sf-btn min-w-[46px] rounded-lg px-1.5 py-1 text-center font-mono text-[11px] font-semibold text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
      >
        {zoomPct}%
      </button>

      <button
        type="button"
        onClick={() => zoomBy(1.2)}
        aria-label="Zoom in"
        title="Zoom in (Ctrl++)"
        className="sf-btn rounded-lg p-1.5 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={() =>
          selectedCount > 0
            ? zoomToSelection(window.innerWidth, window.innerHeight)
            : zoomToFit(window.innerWidth, window.innerHeight)
        }
        aria-label={selectedCount > 0 ? 'Zoom to selection' : 'Zoom to fit'}
        title={selectedCount > 0 ? 'Zoom to selection (Shift+2)' : 'Zoom to fit (Shift+1)'}
        className="sf-btn rounded-lg p-1.5 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
      >
        <Crosshair className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
