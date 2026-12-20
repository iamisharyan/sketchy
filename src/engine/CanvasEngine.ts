import type { Point, SketchElement } from '@/types/elements';
import type { BinaryAsset, SketchPage, Viewport } from '@/types/scene';
import type { AlignmentGuide } from '@/types/tools';
import type { SpatialIndex } from '@/core/spatial/rtree';
import { getCombinedBounds, getElementBounds } from '@/core/geometry/bounds';
import {
  renderEraserTrail,
  renderGrid,
  renderLaserTrail,
  renderMarqueeOrLasso,
  renderSelectionOverlay,
  renderSmartGuides,
  type LaserPoint,
} from './renderers/gridRulerRenderer';
import { renderElement } from './renderers/shapeRenderer';

export interface EngineSceneSnapshot {
  page: SketchPage;
  assets: Record<string, BinaryAsset>;
  spatialIndex: SpatialIndex;
  selectedIds: string[];
  editingElementId: string | null;
  staticDirtyCounter: number;
  theme: 'light' | 'dark';
}

export interface DynamicOverlayState {
  transientElements: SketchElement[];
  hiddenStaticIds: Set<string>;
  marquee: { x: number; y: number; width: number; height: number } | null;
  lasso: Point[];
  smartGuides: AlignmentGuide[];
  laserPoints: LaserPoint[];
  eraserPoints: LaserPoint[];
  snapTargetPoint: Point | null;
  highlightedAnchor: Point | null;
  /** Optional custom overlay hook used by M2/M3/M4 plugins/collab/spotlight */
  customOverlayRenderer?: (ctx: CanvasRenderingContext2D, viewport: Viewport) => void;
}

export class CanvasEngine {
  private displayCanvas: HTMLCanvasElement;
  private displayCtx: CanvasRenderingContext2D;
  private staticCanvas: HTMLCanvasElement;
  private staticCtx: CanvasRenderingContext2D;
  private panScratchCanvas: HTMLCanvasElement;
  private panScratchCtx: CanvasRenderingContext2D;

  private width = 800;
  private height = 600;
  private dpr = 1;

  private rafId: number | null = null;
  private needsStaticRebuild = true;
  private lastStaticCounter = -1;
  private lastCachedViewport: Viewport | null = null;
  private lastCachedTheme: 'light' | 'dark' | null = null;
  private lastCachedPageId: string | null = null;
  private cachedOrderRef: string[] | null = null;
  private cachedOrderIndex = new Map<string, number>();
  private dirtyRects: { minX: number; minY: number; maxX: number; maxY: number }[] = [];
  private zoomSettleTimer: ReturnType<typeof setTimeout> | null = null;

  private getSnapshot: () => EngineSceneSnapshot;
  public overlay: DynamicOverlayState = {
    transientElements: [],
    hiddenStaticIds: new Set(),
    marquee: null,
    lasso: [],
    smartGuides: [],
    laserPoints: [],
    eraserPoints: [],
    snapTargetPoint: null,
    highlightedAnchor: null,
  };

  public metrics = {
    lastFrameMs: 0,
    fps: 60,
    visibleCount: 0,
    staticRebuildCount: 0,
  };
  private frameTimes: number[] = [];

  constructor(canvas: HTMLCanvasElement, getSnapshot: () => EngineSceneSnapshot) {
    this.displayCanvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.displayCtx = ctx;

    this.staticCanvas = document.createElement('canvas');
    const sctx = this.staticCanvas.getContext('2d');
    if (!sctx) throw new Error('Static offscreen Canvas 2D context unavailable');
    this.staticCtx = sctx;

    this.panScratchCanvas = document.createElement('canvas');
    const pctx = this.panScratchCanvas.getContext('2d');
    if (!pctx) throw new Error('Scratch offscreen Canvas 2D context unavailable');
    this.panScratchCtx = pctx;

    this.getSnapshot = getSnapshot;
  }

  resize(width: number, height: number, dpr = window.devicePixelRatio || 1): void {
    const safeW = Math.max(1, Math.floor(width));
    const safeH = Math.max(1, Math.floor(height));
    if (this.width === safeW && this.height === safeH && this.dpr === dpr) return;

    this.width = safeW;
    this.height = safeH;
    this.dpr = dpr;

    this.displayCanvas.width = Math.floor(safeW * dpr);
    this.displayCanvas.height = Math.floor(safeH * dpr);
    this.displayCanvas.style.width = `${safeW}px`;
    this.displayCanvas.style.height = `${safeH}px`;

    this.staticCanvas.width = Math.floor(safeW * dpr);
    this.staticCanvas.height = Math.floor(safeH * dpr);
    this.panScratchCanvas.width = Math.floor(safeW * dpr);
    this.panScratchCanvas.height = Math.floor(safeH * dpr);
    this.needsStaticRebuild = true;
    this.requestRender();
  }

  invalidateStatic(): void {
    this.needsStaticRebuild = true;
    this.requestRender();
  }

  invalidateWorldRect(minX: number, minY: number, maxX: number, maxY: number): void {
    this.dirtyRects.push({ minX, minY, maxX, maxY });
    this.requestRender();
  }

  requestRender(): void {
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame((now) => {
      this.rafId = null;
      this.renderFrame(now);
    });
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.zoomSettleTimer) clearTimeout(this.zoomSettleTimer);
  }

  private renderStaticRegion(
    snapshot: EngineSceneSnapshot,
    screenRect: { x: number; y: number; w: number; h: number },
    orderIndex: Map<string, number>,
  ): number {
    const { page, assets, spatialIndex, editingElementId, theme } = snapshot;
    const vp = page.viewport;
    const sctx = this.staticCtx;

    const worldMinX = (screenRect.x - vp.x) / vp.zoom - 24;
    const worldMinY = (screenRect.y - vp.y) / vp.zoom - 24;
    const worldMaxX = (screenRect.x + screenRect.w - vp.x) / vp.zoom + 24;
    const worldMaxY = (screenRect.y + screenRect.h - vp.y) / vp.zoom + 24;

    const visibleIds = spatialIndex.queryRect(worldMinX, worldMinY, worldMaxX, worldMaxY);
    visibleIds.sort((a, b) => (orderIndex.get(a) ?? 0) - (orderIndex.get(b) ?? 0));

    sctx.save();
    sctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    sctx.beginPath();
    sctx.rect(screenRect.x, screenRect.y, screenRect.w, screenRect.h);
    sctx.clip();
    sctx.clearRect(screenRect.x, screenRect.y, screenRect.w, screenRect.h);

    sctx.translate(vp.x, vp.y);
    sctx.scale(vp.zoom, vp.zoom);

    for (const id of visibleIds) {
      if (this.overlay.hiddenStaticIds.has(id)) continue;
      const el = page.elements[id];
      if (!el || el.isDeleted || !el.visible) continue;
      renderElement(sctx, el, {
        assets,
        editingElementId,
        theme,
        elements: page.elements,
        spatialIndex,
        onImageLoad: () => this.invalidateStatic(),
      });
    }
    sctx.restore();
    return visibleIds.length;
  }

  private buildOrderIndex(order: string[]): Map<string, number> {
    if (this.cachedOrderRef === order) return this.cachedOrderIndex;
    const map = new Map<string, number>();
    for (let i = 0; i < order.length; i++) {
      map.set(order[i], i);
    }
    this.cachedOrderRef = order;
    this.cachedOrderIndex = map;
    return map;
  }

  private syncStaticCache(snapshot: EngineSceneSnapshot): void {
    const { page, staticDirtyCounter, theme } = snapshot;
    const vp = page.viewport;

    const sceneChanged =
      this.needsStaticRebuild ||
      staticDirtyCounter !== this.lastStaticCounter ||
      theme !== this.lastCachedTheme ||
      page.id !== this.lastCachedPageId;

    if (sceneChanged) {
      const orderIndex = this.buildOrderIndex(page.elementOrder);
      this.metrics.visibleCount = this.renderStaticRegion(
        snapshot,
        { x: 0, y: 0, w: this.width, h: this.height },
        orderIndex,
      );
      this.needsStaticRebuild = false;
      this.dirtyRects.length = 0;
      this.lastStaticCounter = staticDirtyCounter;
      this.lastCachedViewport = { ...vp };
      this.lastCachedTheme = theme;
      this.lastCachedPageId = page.id;
      this.metrics.staticRebuildCount++;
      return;
    }

    // Dirty-rect partial updates (e.g. localized eraser deletion)
    if (this.dirtyRects.length > 0) {
      const orderIndex = this.buildOrderIndex(page.elementOrder);
      for (const dr of this.dirtyRects) {
        const sx = Math.max(0, Math.floor(dr.minX * vp.zoom + vp.x) - 16);
        const sy = Math.max(0, Math.floor(dr.minY * vp.zoom + vp.y) - 16);
        const ex = Math.min(this.width, Math.ceil(dr.maxX * vp.zoom + vp.x) + 16);
        const ey = Math.min(this.height, Math.ceil(dr.maxY * vp.zoom + vp.y) + 16);
        if (ex > sx && ey > sy) {
          this.renderStaticRegion(snapshot, { x: sx, y: sy, w: ex - sx, h: ey - sy }, orderIndex);
        }
      }
      this.dirtyRects.length = 0;
    }

    // Viewport pan/zoom handling
    const prev = this.lastCachedViewport;
    if (!prev) {
      const orderIndex = this.buildOrderIndex(page.elementOrder);
      this.metrics.visibleCount = this.renderStaticRegion(
        snapshot,
        { x: 0, y: 0, w: this.width, h: this.height },
        orderIndex,
      );
      this.lastCachedViewport = { ...vp };
      this.metrics.staticRebuildCount++;
      return;
    }

    if (prev.zoom === vp.zoom && (prev.x !== vp.x || prev.y !== vp.y)) {
      const dx = vp.x - prev.x;
      const dy = vp.y - prev.y;
      if (Math.abs(dx) < this.width * 0.85 && Math.abs(dy) < this.height * 0.85) {
        // Shift cached static bitmap in O(1) using reusable scratch canvas and render only newly exposed edge strips
        if (
          this.panScratchCanvas.width !== this.staticCanvas.width ||
          this.panScratchCanvas.height !== this.staticCanvas.height
        ) {
          this.panScratchCanvas.width = this.staticCanvas.width;
          this.panScratchCanvas.height = this.staticCanvas.height;
        }
        this.panScratchCtx.setTransform(1, 0, 0, 1, 0, 0);
        this.panScratchCtx.clearRect(0, 0, this.panScratchCanvas.width, this.panScratchCanvas.height);
        this.panScratchCtx.drawImage(this.staticCanvas, 0, 0);
        this.staticCtx.save();
        this.staticCtx.setTransform(1, 0, 0, 1, 0, 0);
        this.staticCtx.clearRect(0, 0, this.staticCanvas.width, this.staticCanvas.height);
        this.staticCtx.drawImage(this.panScratchCanvas, dx * this.dpr, dy * this.dpr);
        this.staticCtx.restore();

          const orderIndex = this.buildOrderIndex(page.elementOrder);
          if (dx > 0) {
            this.renderStaticRegion(
              snapshot,
              { x: 0, y: 0, w: Math.ceil(dx) + 2, h: this.height },
              orderIndex,
            );
          } else if (dx < 0) {
            this.renderStaticRegion(
              snapshot,
              { x: Math.floor(this.width + dx) - 2, y: 0, w: Math.ceil(-dx) + 4, h: this.height },
              orderIndex,
            );
          }
          if (dy > 0) {
            this.renderStaticRegion(
              snapshot,
              { x: 0, y: 0, w: this.width, h: Math.ceil(dy) + 2 },
              orderIndex,
            );
          } else if (dy < 0) {
            this.renderStaticRegion(
              snapshot,
              { x: 0, y: Math.floor(this.height + dy) - 2, w: this.width, h: Math.ceil(-dy) + 4 },
              orderIndex,
            );
          }
          this.lastCachedViewport = { ...vp };
          return;
      }

      const orderIndex = this.buildOrderIndex(page.elementOrder);
      this.metrics.visibleCount = this.renderStaticRegion(
        snapshot,
        { x: 0, y: 0, w: this.width, h: this.height },
        orderIndex,
      );
      this.lastCachedViewport = { ...vp };
      this.metrics.staticRebuildCount++;
    } else if (prev.zoom !== vp.zoom) {
      // During zoom, schedule crisp settle rebuild if zoomed rapidly, or rebuild immediately for modest visible sets
      const totalApprox = snapshot.spatialIndex.size;
      if (totalApprox > 1500) {
        if (this.zoomSettleTimer) clearTimeout(this.zoomSettleTimer);
        this.zoomSettleTimer = setTimeout(() => {
          this.needsStaticRebuild = true;
          this.requestRender();
        }, 70);
      } else {
        const orderIndex = this.buildOrderIndex(page.elementOrder);
        this.metrics.visibleCount = this.renderStaticRegion(
          snapshot,
          { x: 0, y: 0, w: this.width, h: this.height },
          orderIndex,
        );
        this.lastCachedViewport = { ...vp };
        this.metrics.staticRebuildCount++;
      }
    }
  }

  public renderFrame(now = performance.now()): void {
    const t0 = performance.now();
    const snapshot = this.getSnapshot();
    const { page, assets, selectedIds, editingElementId, theme } = snapshot;
    const vp = page.viewport;

    this.syncStaticCache(snapshot);

    const ctx = this.displayCtx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Background fill
    const bg =
      theme === 'dark' && page.backgroundColor === '#ffffff' ? '#0f172a' : page.backgroundColor;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Grid
    renderGrid(ctx, this.width, this.height, vp, page.grid, theme);

    // 3. Static offscreen layer blit (with smooth transform fallback during active zoom)
    const cachedVp = this.lastCachedViewport;
    if (cachedVp && cachedVp.zoom !== vp.zoom) {
      const scale = vp.zoom / cachedVp.zoom;
      const offsetX = vp.x - cachedVp.x * scale;
      const offsetY = vp.y - cachedVp.y * scale;
      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);
      ctx.drawImage(this.staticCanvas, 0, 0, this.width, this.height);
      ctx.restore();
    } else {
      ctx.drawImage(this.staticCanvas, 0, 0, this.width, this.height);
    }

    // 4. Dynamic elements (active drag/draw/transient overrides)
    if (this.overlay.transientElements.length > 0) {
      ctx.save();
      ctx.translate(vp.x, vp.y);
      ctx.scale(vp.zoom, vp.zoom);
      for (const el of this.overlay.transientElements) {
        renderElement(ctx, el, {
          assets,
          editingElementId,
          theme,
          elements: page.elements,
          spatialIndex: snapshot.spatialIndex,
        });
      }
      ctx.restore();
    }

    // 5. Highlighted snap anchor / connector port
    if (this.overlay.highlightedAnchor) {
      const sp = {
        x: this.overlay.highlightedAnchor.x * vp.zoom + vp.x,
        y: this.overlay.highlightedAnchor.y * vp.zoom + vp.y,
      };
      ctx.save();
      ctx.fillStyle = '#4f46e5';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 6. Selection bounding boxes & transform handles
    if (selectedIds.length > 0) {
      const transientMap = new Map<string, SketchElement>();
      for (const te of this.overlay.transientElements) transientMap.set(te.id, te);

      const selectedEls = selectedIds
        .map((id) => transientMap.get(id) ?? page.elements[id])
        .filter((el): el is SketchElement => Boolean(el && !el.isDeleted && el.visible));

      if (selectedEls.length === 1) {
        const single = selectedEls[0];
        if (single.angle !== 0) {
          // Draw rotated box around raw unrotated bounds
          const b = getElementBounds({ ...single, angle: 0 });
          renderSelectionOverlay(ctx, b, single.angle, vp, single.locked);
        } else {
          const b = getElementBounds(single);
          renderSelectionOverlay(ctx, b, 0, vp, single.locked);
        }
      } else if (selectedEls.length > 1) {
        const combined = getCombinedBounds(selectedEls);
        if (combined) {
          const allLocked = selectedEls.every((e) => e.locked);
          renderSelectionOverlay(ctx, combined, 0, vp, allLocked);
        }
      }
    }

    // 7. Smart guides, marquee/lasso, laser & eraser trails
    renderSmartGuides(ctx, this.overlay.smartGuides, vp);
    renderMarqueeOrLasso(ctx, vp, this.overlay.marquee, this.overlay.lasso);
    renderLaserTrail(ctx, this.overlay.laserPoints, vp, now);
    renderEraserTrail(ctx, this.overlay.eraserPoints, vp, now);

    // 8. Optional extension overlay (collab cursors, presentation spotlight, AI preview)
    this.overlay.customOverlayRenderer?.(ctx, vp);

    ctx.restore();

    // Trim expired trails & continue animating while trails fade
    this.overlay.laserPoints = this.overlay.laserPoints.filter((p) => now - p.t < 900);
    this.overlay.eraserPoints = this.overlay.eraserPoints.filter((p) => now - p.t < 320);
    if (this.overlay.laserPoints.length > 0 || this.overlay.eraserPoints.length > 0) {
      this.requestRender();
    }

    const dt = performance.now() - t0;
    this.metrics.lastFrameMs = dt;
    this.frameTimes.push(now);
    while (this.frameTimes.length > 0 && now - this.frameTimes[0] > 1000) {
      this.frameTimes.shift();
    }
    this.metrics.fps = this.frameTimes.length;
  }
}
