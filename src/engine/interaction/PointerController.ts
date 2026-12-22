import type {
  AnchorPosition,
  ConnectorBinding,
  LinearElement,
  Point,
  SketchElement,
  StrokePoint,
  TableElement,
} from '@/types/elements';
import type { ToolType } from '@/types/tools';
import { createDefaultTable, resizeTableDimension } from '@/core/diagram/tableOps';
import { getCombinedBounds, getElementBounds, normalizeRect, type Bounds } from '@/core/geometry/bounds';
import {
  bumpVersion,
  cloneElementsWithNewIds,
  createBaseElementProps,
  getShapeAnchorPoint,
  resizeElementToBounds,
  translateElement,
  updateBoundConnectorEndpoints,
} from '@/core/geometry/elementOps';
import {
  elementIntersectsSegment,
  hitTestTopElement,
  hitTestTransformHandles,
  queryLassoElements,
  type TransformHandle,
} from '@/core/geometry/hitTest';
import { clamp, distance } from '@/core/geometry/math';
import { computeSmartGuides, snapValueToGrid } from '@/core/geometry/snap';
import { applyLayoutPositions, extractGraphForLayout } from '@/core/layout/layoutClient';
import { runMindMapLayout } from '@/core/layout/algorithms';
import type { CanvasEngine } from '@/engine/CanvasEngine';
import { isElementHiddenByMindMap } from '@/engine/renderers/shapeRenderer';
import { getTableColOffsets, getTableRowOffsets } from '@/engine/renderers/tableRenderer';
import { useAppStore } from '@/store/useAppStore';
import { useCollabStore } from '@/store/useCollabStore';
import { useSceneStore } from '@/store/useSceneStore';

type InteractionMode =
  | { kind: 'idle' }
  | { kind: 'pan'; startScreen: Point; startViewport: { x: number; y: number } }
  | { kind: 'marquee'; startWorld: Point }
  | { kind: 'lasso'; points: Point[] }
  | {
      kind: 'drag-move';
      startWorld: Point;
      originElements: SketchElement[];
      isDuplicate: boolean;
      connectedOriginals: LinearElement[];
    }
  | {
      kind: 'resize';
      handle: Exclude<TransformHandle, 'rotate'>;
      startBounds: Bounds;
      originElements: SketchElement[];
      aspectRatio: number;
    }
  | {
      kind: 'rotate';
      center: Point;
      startAngle: number;
      originElements: SketchElement[];
    }
  | {
      kind: 'draw-shape';
      tool: ToolType;
      startWorld: Point;
      draft: SketchElement;
    }
  | {
      kind: 'draw-polyline';
      draft: LinearElement;
    }
  | {
      kind: 'draw-freehand';
      draft: SketchElement;
      points: StrokePoint[];
    }
  | {
      kind: 'erase';
      lastWorld: Point;
      erasedIds: Set<string>;
    }
  | {
      kind: 'laser';
    }
  | {
      kind: 'resize-table';
      table: TableElement;
      dim: 'col' | 'row';
      index: number;
      startCoord: number;
      startSize: number;
    };

export class PointerController {
  private canvas: HTMLCanvasElement;
  private engine: CanvasEngine;
  private mode: InteractionMode = { kind: 'idle' };
  private spacePressed = false;
  private onTriggerImagePicker?: (worldPoint: Point) => void;
  private activePointers = new Map<number, { x: number; y: number; type: string }>();
  private lastPinchDist: number | null = null;
  private lastPinchMid: Point | null = null;
  private penActiveUntil = 0;

  constructor(
    canvas: HTMLCanvasElement,
    engine: CanvasEngine,
    onTriggerImagePicker?: (worldPoint: Point) => void,
  ) {
    this.canvas = canvas;
    this.engine = engine;
    this.onTriggerImagePicker = onTriggerImagePicker;
  }

  public setSpacePressed(pressed: boolean): void {
    this.spacePressed = pressed;
    this.updateCursor();
  }

  public screenToWorld(clientX: number, clientY: number): Point {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const vp = useSceneStore.getState().getActivePage().viewport;
    return {
      x: (sx - vp.x) / vp.zoom,
      y: (sy - vp.y) / vp.zoom,
    };
  }

  private getScreenPoint(clientX: number, clientY: number): Point {
    const rect = this.canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  private findClosestAnchor(
    worldPt: Point,
    ignoreIds: Set<string>,
  ): { binding: ConnectorBinding; point: Point } | null {
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const threshold = 22 / Math.max(page.viewport.zoom, 0.25);
    const candidates = scene.spatialIndex.queryPoint(worldPt.x, worldPt.y, threshold + 20);
    const anchors: AnchorPosition[] = ['top', 'right', 'bottom', 'left'];

    let best: { binding: ConnectorBinding; point: Point; dist: number } | null = null;
    for (const id of candidates) {
      if (ignoreIds.has(id)) continue;
      const el = page.elements[id];
      if (
        !el ||
        el.isDeleted ||
        !el.visible ||
        el.type === 'line' ||
        el.type === 'arrow' ||
        el.type === 'connector' ||
        el.type === 'freehand' ||
        el.type === 'highlighter'
      ) {
        continue;
      }
      for (const anchor of anchors) {
        const pt = getShapeAnchorPoint(el, anchor);
        const d = distance(worldPt, pt);
        if (d <= threshold && (!best || d < best.dist)) {
          best = {
            binding: { elementId: el.id, anchor, focus: 0, gap: 4 },
            point: pt,
            dist: d,
          };
        }
      }
    }
    return best ? { binding: best.binding, point: best.point } : null;
  }

  public finishPolyline(): void {
    if (this.mode.kind !== 'draw-polyline') return;
    const draft = this.mode.draft;
    this.mode = { kind: 'idle' };
    this.engine.overlay.transientElements = [];
    if (draft.points.length >= 2) {
      draft.versionNonce++;
      useSceneStore.getState().addElement(draft, 'Draw polyline', true);
      if (!useAppStore.getState().toolLocked) {
        useAppStore.getState().setActiveTool('select');
      }
    }
    this.engine.requestRender();
  }

  public handlePointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'pen') {
      this.penActiveUntil = performance.now() + 600;
    } else if (e.pointerType === 'touch' && performance.now() < this.penActiveUntil) {
      // Palm rejection when stylus is actively in use
      return;
    }

    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    if (this.activePointers.size === 2) {
      // Begin two-finger pinch/pan gesture
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.lastPinchMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      this.mode = { kind: 'idle' };
      this.engine.overlay.transientElements = [];
      return;
    }

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events in tests
    }

    const app = useAppStore.getState();
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const worldPt = this.screenToWorld(e.clientX, e.clientY);
    const screenPt = this.getScreenPoint(e.clientX, e.clientY);

    // Middle mouse, Space+drag, Hand tool, or Read-Only / Viewer mode -> Pan
    const collabState = useCollabStore.getState();
    const isReadOnly =
      app.readOnlyView ||
      (Boolean(collabState.roomId) &&
        (collabState.role === 'viewer' || collabState.role === 'commenter'));

    if (e.button === 1 || this.spacePressed || app.activeTool === 'hand' || (isReadOnly && app.activeTool !== 'laser')) {
      this.mode = {
        kind: 'pan',
        startScreen: screenPt,
        startViewport: { x: page.viewport.x, y: page.viewport.y },
      };
      this.updateCursor();
      return;
    }

    if (e.button !== 0) return;

    // Polyline multi-point mode
    if (this.mode.kind === 'draw-polyline') {
      const draft = this.mode.draft;
      const localPt = { x: worldPt.x - draft.x, y: worldPt.y - draft.y };
      draft.points = [...draft.points, localPt];
      this.engine.overlay.transientElements = [draft];
      this.engine.requestRender();
      return;
    }

    const tool = app.activeTool;

    if (tool === 'select') {
      // 0. Check collapsed mind-map '+' badge clicks
      for (const id of page.elementOrder) {
        const el = page.elements[id];
        if (!el || el.isDeleted || !el.visible || !el.mindMap?.collapsed) continue;
        const bx = el.x + el.width + 10;
        const by = el.y + el.height / 2;
        if (distance(worldPt, { x: bx, y: by }) <= 14 / Math.max(page.viewport.zoom, 0.25)) {
          const toggled = bumpVersion({
            ...el,
            mindMap: { ...el.mindMap, collapsed: false },
          });
          const tempPage = { ...page, elements: { ...page.elements, [el.id]: toggled } };
          const { nodes, edges } = extractGraphForLayout(tempPage, []);
          const mindNodes = nodes.filter((n) => tempPage.elements[n.id]?.mindMap);
          const pos = runMindMapLayout(mindNodes, edges);
          const laidOut = applyLayoutPositions(tempPage, pos);
          scene.updateElements([toggled, ...laidOut.filter((u) => u.id !== el.id)], 'Expand branch');
          return;
        }
      }

      // 0.5 Check table row/col divider resize when single table is selected
      if (scene.selectedIds.length === 1) {
        const selEl = page.elements[scene.selectedIds[0]];
        if (selEl && selEl.type === 'table' && !selEl.locked) {
          const xs = getTableColOffsets(selEl);
          const ys = getTableRowOffsets(selEl);
          const tol = 6 / Math.max(page.viewport.zoom, 0.25);
          if (worldPt.y >= selEl.y && worldPt.y <= selEl.y + selEl.height) {
            for (let c = 0; c < selEl.cols; c++) {
              const borderX = selEl.x + xs[c + 1];
              if (Math.abs(worldPt.x - borderX) <= tol) {
                this.engine.overlay.hiddenStaticIds = new Set([selEl.id]);
                this.engine.invalidateStatic();
                this.mode = {
                  kind: 'resize-table',
                  table: structuredClone(selEl),
                  dim: 'col',
                  index: c,
                  startCoord: worldPt.x,
                  startSize: selEl.colWidths[c],
                };
                return;
              }
            }
          }
          if (worldPt.x >= selEl.x && worldPt.x <= selEl.x + selEl.width) {
            for (let r = 0; r < selEl.rows; r++) {
              const borderY = selEl.y + ys[r + 1];
              if (Math.abs(worldPt.y - borderY) <= tol) {
                this.engine.overlay.hiddenStaticIds = new Set([selEl.id]);
                this.engine.invalidateStatic();
                this.mode = {
                  kind: 'resize-table',
                  table: structuredClone(selEl),
                  dim: 'row',
                  index: r,
                  startCoord: worldPt.y,
                  startSize: selEl.rowHeights[r],
                };
                return;
              }
            }
          }
        }
      }

      // 1. Check transform handles on current selection
      if (scene.selectedIds.length > 0) {
        const selectedEls = scene.selectedIds
          .map((id) => page.elements[id])
          .filter((el): el is SketchElement => Boolean(el && !el.isDeleted && el.visible));
        const allUnlocked = selectedEls.every((el) => !el.locked);
        if (selectedEls.length > 0 && allUnlocked) {
          const single = selectedEls.length === 1 ? selectedEls[0] : null;
          const bounds = single
            ? getElementBounds({ ...single, angle: 0 })
            : getCombinedBounds(selectedEls);
          const angle = single ? single.angle : 0;
          if (bounds) {
            const handle = hitTestTransformHandles(bounds, angle, worldPt, page.viewport.zoom);
            if (handle === 'rotate') {
              const hidden = new Set(selectedEls.map((el) => el.id));
              this.engine.overlay.hiddenStaticIds = hidden;
              this.engine.invalidateStatic();
              this.mode = {
                kind: 'rotate',
                center: { x: bounds.cx, y: bounds.cy },
                startAngle: Math.atan2(worldPt.y - bounds.cy, worldPt.x - bounds.cx),
                originElements: selectedEls.map((el) => structuredClone(el)),
              };
              return;
            } else if (handle) {
              const hidden = new Set(selectedEls.map((el) => el.id));
              this.engine.overlay.hiddenStaticIds = hidden;
              this.engine.invalidateStatic();
              this.mode = {
                kind: 'resize',
                handle,
                startBounds: bounds,
                originElements: selectedEls.map((el) => structuredClone(el)),
                aspectRatio: bounds.width / Math.max(1, bounds.height),
              };
              return;
            }
          }
        }
      }

      // 2. Hit test elements
      const hit = hitTestTopElement(
        worldPt,
        page.elements,
        page.elementOrder,
        scene.spatialIndex,
        page.viewport.zoom,
      );

      if (hit && !isElementHiddenByMindMap(hit, page.elements)) {
        if ((e.ctrlKey || e.metaKey) && hit.link) {
          window.open(hit.link, '_blank', 'noopener,noreferrer');
          return;
        }

        if (hit.type === 'table') {
          const xs = getTableColOffsets(hit);
          const ys = getTableRowOffsets(hit);
          const lx = worldPt.x - hit.x;
          const ly = worldPt.y - hit.y;
          let hitCol = 0;
          let hitRow = 0;
          for (let c = 0; c < hit.cols; c++) {
            if (lx >= xs[c] && lx <= xs[c + 1]) {
              hitCol = c;
              break;
            }
          }
          for (let r = 0; r < hit.rows; r++) {
            if (ly >= ys[r] && ly <= ys[r + 1]) {
              hitRow = r;
              break;
            }
          }
          if (e.shiftKey && app.selectedTableCell?.elementId === hit.id) {
            app.setSelectedTableCell({
              ...app.selectedTableCell,
              endRow: hitRow,
              endCol: hitCol,
            });
          } else {
            app.setSelectedTableCell({ elementId: hit.id, row: hitRow, col: hitCol });
          }
        } else {
          app.setSelectedTableCell(null);
          app.setEditingTableCell(null);
        }

        let nextSelected = scene.selectedIds;
        if (e.shiftKey) {
          if (nextSelected.includes(hit.id)) {
            nextSelected = nextSelected.filter((id) => id !== hit.id);
          } else {
            nextSelected = [...nextSelected, hit.id];
          }
          scene.setSelectedIds(nextSelected);
        } else if (!nextSelected.includes(hit.id)) {
          scene.setSelectedIds([hit.id]);
        }

        const effectiveIds = useSceneStore.getState().selectedIds;
        const movingEls = effectiveIds
          .map((id) => page.elements[id])
          .filter((el): el is SketchElement => Boolean(el && !el.locked));

        // When dragging a Frame, automatically include contained non-frame elements inside it
        if (!e.altKey) {
          const movingIdSet = new Set(movingEls.map((m) => m.id));
          for (const m of [...movingEls]) {
            if (m.type === 'frame') {
              for (const cid of page.elementOrder) {
                if (movingIdSet.has(cid)) continue;
                const cand = page.elements[cid];
                if (!cand || cand.isDeleted || cand.locked || cand.type === 'frame') continue;
                const cb = getElementBounds(cand);
                if (
                  cb.cx >= m.x &&
                  cb.cx <= m.x + m.width &&
                  cb.cy >= m.y &&
                  cb.cy <= m.y + m.height
                ) {
                  movingEls.push(cand);
                  movingIdSet.add(cid);
                }
              }
            }
          }
        }

        if (movingEls.length > 0) {
          if (e.altKey) {
            // Alt+drag duplicates immediately
            const { cloned } = cloneElementsWithNewIds(movingEls, page.id, 0, 0);
            this.engine.overlay.transientElements = cloned;
            this.mode = {
              kind: 'drag-move',
              startWorld: worldPt,
              originElements: cloned,
              isDuplicate: true,
              connectedOriginals: [],
            };
          } else {
            const movingSet = new Set(movingEls.map((el) => el.id));
            const connectedOriginals: LinearElement[] = [];
            for (const id of page.elementOrder) {
              const cand = page.elements[id];
              if (!cand || cand.isDeleted || movingSet.has(id)) continue;
              if (
                (cand.type === 'arrow' ||
                  cand.type === 'connector' ||
                  cand.type === 'line' ||
                  cand.type === 'polyline') &&
                ((cand.startBinding && movingSet.has(cand.startBinding.elementId)) ||
                  (cand.endBinding && movingSet.has(cand.endBinding.elementId)))
              ) {
                connectedOriginals.push(structuredClone(cand));
                movingSet.add(id);
              }
            }
            this.engine.overlay.hiddenStaticIds = movingSet;
            this.engine.invalidateStatic();
            this.mode = {
              kind: 'drag-move',
              startWorld: worldPt,
              originElements: movingEls.map((el) => structuredClone(el)),
              isDuplicate: false,
              connectedOriginals,
            };
          }
        }
      } else {
        if (!e.shiftKey) scene.setSelectedIds([]);
        if (app.selectionMode === 'lasso') {
          this.mode = { kind: 'lasso', points: [worldPt] };
        } else {
          this.mode = { kind: 'marquee', startWorld: worldPt };
        }
      }
      this.engine.requestRender();
      return;
    }

    if (tool === 'eraser') {
      this.mode = { kind: 'erase', lastWorld: worldPt, erasedIds: new Set() };
      this.eraseSegment(worldPt, worldPt);
      return;
    }

    if (tool === 'laser') {
      this.mode = { kind: 'laser' };
      this.engine.overlay.laserPoints.push({ x: worldPt.x, y: worldPt.y, t: performance.now() });
      this.engine.requestRender();
      return;
    }

    if (tool === 'image') {
      this.onTriggerImagePicker?.(worldPt);
      return;
    }

    if (tool === 'embed') {
      app.setEmbedModalOpen(true);
      if (!app.toolLocked) app.setActiveTool('select');
      return;
    }

    if (tool === 'table') {
      const tableEl = createDefaultTable(page.id, scene.styleDefaults, worldPt.x, worldPt.y, 3, 3);
      scene.addElement(tableEl, 'Insert table', true);
      app.setSelectedTableCell({ elementId: tableEl.id, row: 0, col: 0 });
      if (!app.toolLocked) app.setActiveTool('select');
      return;
    }

    if (tool === 'code') {
      const style = scene.styleDefaults;
      const codeEl: SketchElement = {
        ...createBaseElementProps(page.id, style, {
          x: worldPt.x,
          y: worldPt.y,
          width: 340,
          height: 160,
          fillColor: '#0f172a',
          fillStyle: 'solid',
          strokeColor: '#334155',
          roughness: 0,
        }),
        type: 'code',
        code: 'function greet(name: string) {\n  return `Hello, ${name}!`;\n}',
        language: 'typescript',
        showLineNumbers: true,
        theme: 'dark',
      };
      scene.addElement(codeEl, 'Add code block', true);
      app.setMathCodeEditElementId(codeEl.id);
      if (!app.toolLocked) app.setActiveTool('select');
      return;
    }

    if (tool === 'math') {
      const style = scene.styleDefaults;
      const mathEl: SketchElement = {
        ...createBaseElementProps(page.id, style, {
          x: worldPt.x,
          y: worldPt.y,
          width: 260,
          height: 90,
          fillColor: '#ffffff',
          fillStyle: 'solid',
          strokeColor: '#1e293b',
          roughness: 0,
        }),
        type: 'math',
        latex: '\\int_{0}^{\\infty} e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}',
        fontSize: 22,
      };
      scene.addElement(mathEl, 'Add math block', true);
      app.setMathCodeEditElementId(mathEl.id);
      if (!app.toolLocked) app.setActiveTool('select');
      return;
    }

    if (tool === 'text') {
      const style = scene.styleDefaults;
      const textEl: SketchElement = {
        ...createBaseElementProps(page.id, style, {
          x: worldPt.x,
          y: worldPt.y - style.fontSize / 2,
          width: 220,
          height: Math.max(36, style.fontSize * 1.6),
          fillColor: 'transparent',
          fillStyle: 'none',
        }),
        type: 'text',
        text: '',
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        textAlign: style.textAlign === 'center' ? 'left' : style.textAlign,
        verticalAlign: 'top',
        lineHeight: 1.25,
        autoResize: true,
        direction: 'auto',
      };
      scene.addElement(textEl, 'Add text', true, false);
      scene.setEditingElementId(textEl.id);
      if (!app.toolLocked) app.setActiveTool('select');
      return;
    }

    if (tool === 'pencil' || tool === 'pen' || tool === 'highlighter') {
      const style = scene.styleDefaults;
      const isHighlighter = tool === 'highlighter';
      const isPencil = tool === 'pencil';
      const strokePreset = isHighlighter
        ? style.highlighterPreset
        : isPencil
          ? style.pencilPreset
          : style.penPreset;
      const hlColor =
        strokePreset === 'highlighter-pastel'
          ? '#a5f3fc'
          : strokePreset === 'highlighter-neon'
            ? '#a3e635'
            : strokePreset === 'highlighter-underline'
              ? '#f472b6'
              : '#facc15';
      const initialPt: StrokePoint = {
        x: 0,
        y: 0,
        pressure: e.pressure && e.pressure > 0 ? e.pressure : 0.5,
      };
      const draft: SketchElement = {
        ...createBaseElementProps(page.id, style, {
          x: worldPt.x,
          y: worldPt.y,
          width: 4,
          height: 4,
          strokeColor: isHighlighter ? hlColor : style.strokeColor,
          fillColor: 'transparent',
          fillStyle: 'none',
          strokeWidth: isHighlighter ? Math.max(4, style.strokeWidth * 2) : style.strokeWidth,
        }),
        type: isHighlighter ? 'highlighter' : 'freehand',
        points: [initialPt],
        simulatePressure: e.pointerType === 'mouse' || e.pressure === 0,
        strokePreset,
      };
      this.mode = { kind: 'draw-freehand', draft, points: [initialPt] };
      this.engine.overlay.transientElements = [draft];
      this.engine.requestRender();
      return;
    }

    if (tool === 'polyline') {
      const style = scene.styleDefaults;
      const draft: LinearElement = {
        ...createBaseElementProps(page.id, style, {
          x: worldPt.x,
          y: worldPt.y,
          width: 1,
          height: 1,
          fillColor: 'transparent',
          fillStyle: 'none',
        }),
        type: 'polyline',
        points: [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
        ],
        routingMode: 'straight',
        startArrowhead: 'none',
        endArrowhead: 'none',
      };
      this.mode = { kind: 'draw-polyline', draft };
      this.engine.overlay.transientElements = [draft];
      this.engine.requestRender();
      return;
    }

    // Shape / Frame / Line / Arrow / Connector creation
    const sx = page.grid.snap ? snapValueToGrid(worldPt.x, page.grid.size) : worldPt.x;
    const sy = page.grid.snap ? snapValueToGrid(worldPt.y, page.grid.size) : worldPt.y;
    const startPt = { x: sx, y: sy };
    const draft = this.createDraftElementForTool(tool, startPt);
    if (draft) {
      if (
        draft.type === 'arrow' ||
        draft.type === 'connector' ||
        draft.type === 'line'
      ) {
        const snap = this.findClosestAnchor(startPt, new Set([draft.id]));
        if (snap) {
          draft.x = snap.point.x;
          draft.y = snap.point.y;
          draft.startBinding = snap.binding;
          this.engine.overlay.highlightedAnchor = snap.point;
        }
      }
      this.mode = { kind: 'draw-shape', tool, startWorld: { x: draft.x, y: draft.y }, draft };
      this.engine.overlay.transientElements = [draft];
      this.engine.requestRender();
    }
  };

  private createDraftElementForTool(tool: ToolType, start: Point): SketchElement | null {
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const style = scene.styleDefaults;
    const base = createBaseElementProps(page.id, style, {
      x: start.x,
      y: start.y,
      width: 2,
      height: 2,
    });

    switch (tool) {
      case 'rectangle':
        return { ...base, type: 'rectangle' };
      case 'rounded-rectangle':
        return { ...base, type: 'rounded-rectangle', cornerRadius: Math.max(12, style.cornerRadius) };
      case 'ellipse':
        return { ...base, type: 'ellipse' };
      case 'diamond':
        return { ...base, type: 'diamond' };
      case 'triangle':
        return { ...base, type: 'triangle' };
      case 'polygon':
        return { ...base, type: 'polygon', sides: style.polygonSides };
      case 'star':
        return {
          ...base,
          type: 'star',
          pointsCount: style.starPoints,
          innerRadiusRatio: style.starInnerRatio,
        };
      case 'frame':
        return {
          ...base,
          type: 'frame',
          title: 'Frame',
          fillColor: 'transparent',
          fillStyle: 'none',
          strokeColor: '#94a3b8',
          clipContent: true,
        };
      case 'sticky-note':
        return {
          ...base,
          type: 'sticky-note',
          fillColor: '#fef08a',
          fillStyle: 'solid',
          strokeColor: '#1e293b',
          roughness: 0,
        };
      case 'callout':
        return {
          ...base,
          type: 'callout',
          tailPoint: { x: 20, y: 120 },
        };
      case 'swimlane':
        return {
          ...base,
          type: 'swimlane',
          title: 'Process Swimlanes',
          orientation: 'horizontal',
          fillColor: '#ffffff',
          fillStyle: 'solid',
          strokeColor: '#475569',
          roughness: 0,
          lanes: [
            { id: 'lane-1', title: 'Frontend', size: 1 },
            { id: 'lane-2', title: 'API / Auth', size: 1 },
            { id: 'lane-3', title: 'Database', size: 1 },
          ],
        };
      case 'line':
        return {
          ...base,
          type: 'line',
          fillColor: 'transparent',
          fillStyle: 'none',
          points: [
            { x: 0, y: 0 },
            { x: 0, y: 0 },
          ],
          routingMode: 'straight',
          startArrowhead: 'none',
          endArrowhead: 'none',
        };
      case 'arrow':
      case 'connector':
        return {
          ...base,
          type: tool,
          fillColor: 'transparent',
          fillStyle: 'none',
          points: [
            { x: 0, y: 0 },
            { x: 0, y: 0 },
          ],
          routingMode: tool === 'connector' ? 'elbow' : style.routingMode,
          startArrowhead: style.startArrowhead,
          endArrowhead: style.endArrowhead === 'none' ? 'arrow' : style.endArrowhead,
        };
      default:
        return null;
    }
  }

  public handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    }

    // Handle 2-finger pinch zoom & pan
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      if (this.lastPinchDist && this.lastPinchMid) {
        const scene = useSceneStore.getState();
        const vp = scene.getActivePage().viewport;
        const rect = this.canvas.getBoundingClientRect();
        const sx = mid.x - rect.left;
        const sy = mid.y - rect.top;
        const factor = dist / Math.max(1, this.lastPinchDist);
        const nextZoom = clamp(vp.zoom * factor, 0.05, 8);
        const worldX = (sx - vp.x) / vp.zoom;
        const worldY = (sy - vp.y) / vp.zoom;
        const panDx = mid.x - this.lastPinchMid.x;
        const panDy = mid.y - this.lastPinchMid.y;
        scene.setViewport({
          x: sx - worldX * nextZoom + panDx,
          y: sy - worldY * nextZoom + panDy,
          zoom: nextZoom,
        });
        this.engine.requestRender();
      }
      this.lastPinchDist = dist;
      this.lastPinchMid = mid;
      return;
    }

    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const worldPt = this.screenToWorld(e.clientX, e.clientY);
    const screenPt = this.getScreenPoint(e.clientX, e.clientY);

    switch (this.mode.kind) {
      case 'pan': {
        const dx = screenPt.x - this.mode.startScreen.x;
        const dy = screenPt.y - this.mode.startScreen.y;
        scene.setViewport({
          x: this.mode.startViewport.x + dx,
          y: this.mode.startViewport.y + dy,
          zoom: page.viewport.zoom,
        });
        this.engine.requestRender();
        return;
      }

      case 'marquee': {
        const rect = normalizeRect(
          this.mode.startWorld.x,
          this.mode.startWorld.y,
          worldPt.x,
          worldPt.y,
        );
        this.engine.overlay.marquee = rect;
        const hitIds = scene.spatialIndex.queryRect(
          rect.x,
          rect.y,
          rect.x + rect.width,
          rect.y + rect.height,
        );
        const validIds = hitIds.filter((id) => {
          const el = page.elements[id];
          return el && !el.isDeleted && el.visible && !el.locked;
        });
        scene.setSelectedIds(validIds);
        this.engine.requestRender();
        return;
      }

      case 'lasso': {
        const last = this.mode.points[this.mode.points.length - 1];
        if (!last || distance(last, worldPt) > 4) {
          this.mode.points.push(worldPt);
        }
        this.engine.overlay.lasso = this.mode.points;
        const hitIds = queryLassoElements(
          this.mode.points,
          page.elements,
          page.elementOrder,
          scene.spatialIndex,
        );
        scene.setSelectedIds(hitIds);
        this.engine.requestRender();
        return;
      }

      case 'drag-move': {
        const rawDx = worldPt.x - this.mode.startWorld.x;
        const rawDy = worldPt.y - this.mode.startWorld.y;
        const rawMoved = this.mode.originElements.map((el) => translateElement(el, rawDx, rawDy));
        const combined = getCombinedBounds(rawMoved);
        let snapDx = 0;
        let snapDy = 0;
        if (combined && !e.ctrlKey) {
          const movingIds = new Set(this.mode.originElements.map((el) => el.id));
          const snapRes = computeSmartGuides(
            combined,
            movingIds,
            page.elements,
            scene.spatialIndex,
            page.viewport.zoom,
            { gridSnap: page.grid.snap, gridSize: page.grid.size },
          );
          snapDx = snapRes.dx;
          snapDy = snapRes.dy;
          this.engine.overlay.smartGuides = snapRes.guides;
        } else {
          this.engine.overlay.smartGuides = [];
        }

        const finalMoved = this.mode.originElements.map((el) =>
          translateElement(el, rawDx + snapDx, rawDy + snapDy),
        );

        const tempMap: Record<string, SketchElement> = { ...page.elements };
        for (const m of finalMoved) tempMap[m.id] = m;
        const updatedConnected = this.mode.connectedOriginals.map((conn) =>
          updateBoundConnectorEndpoints(conn, tempMap),
        );

        this.engine.overlay.transientElements = [...finalMoved, ...updatedConnected];
        this.engine.requestRender();
        return;
      }

      case 'resize': {
        const { handle, startBounds, originElements, aspectRatio } = this.mode;
        let minX = startBounds.minX;
        let minY = startBounds.minY;
        let maxX = startBounds.maxX;
        let maxY = startBounds.maxY;

        const wx = page.grid.snap ? snapValueToGrid(worldPt.x, page.grid.size) : worldPt.x;
        const wy = page.grid.snap ? snapValueToGrid(worldPt.y, page.grid.size) : worldPt.y;

        if (handle.includes('w')) minX = Math.min(wx, maxX - 8);
        if (handle.includes('e')) maxX = Math.max(wx, minX + 8);
        if (handle.includes('n')) minY = Math.min(wy, maxY - 8);
        if (handle.includes('s')) maxY = Math.max(wy, minY + 8);

        let newW = maxX - minX;
        let newH = maxY - minY;
        const lockAspect = e.shiftKey || scene.styleDefaults.aspectLock;
        if (lockAspect && (handle === 'nw' || handle === 'ne' || handle === 'se' || handle === 'sw')) {
          if (newW / Math.max(1, newH) > aspectRatio) {
            newW = newH * aspectRatio;
          } else {
            newH = newW / Math.max(0.05, aspectRatio);
          }
          if (handle.includes('w')) minX = maxX - newW;
          if (handle.includes('n')) minY = maxY - newH;
        }

        const scaleX = newW / Math.max(1, startBounds.width);
        const scaleY = newH / Math.max(1, startBounds.height);

        const resized = originElements.map((el) => {
          const b = getElementBounds({ ...el, angle: 0 });
          const nx = minX + (b.minX - startBounds.minX) * scaleX;
          const ny = minY + (b.minY - startBounds.minY) * scaleY;
          return resizeElementToBounds(el, nx, ny, b.width * scaleX, b.height * scaleY);
        });

        this.engine.overlay.transientElements = resized;
        this.engine.requestRender();
        return;
      }

      case 'rotate': {
        const currentAngle = Math.atan2(worldPt.y - this.mode.center.y, worldPt.x - this.mode.center.x);
        let delta = currentAngle - this.mode.startAngle;
        if (e.shiftKey) {
          const step = Math.PI / 12; // 15 deg
          delta = Math.round(delta / step) * step;
        }
        const rotated = this.mode.originElements.map((el) => ({
          ...el,
          angle: el.angle + delta,
        }));
        this.engine.overlay.transientElements = rotated;
        this.engine.requestRender();
        return;
      }

      case 'draw-shape': {
        const { draft, startWorld } = this.mode;
        let wx = page.grid.snap ? snapValueToGrid(worldPt.x, page.grid.size) : worldPt.x;
        let wy = page.grid.snap ? snapValueToGrid(worldPt.y, page.grid.size) : worldPt.y;

        if (
          draft.type === 'line' ||
          draft.type === 'arrow' ||
          draft.type === 'connector'
        ) {
          const snap = this.findClosestAnchor({ x: wx, y: wy }, new Set([draft.id]));
          if (snap) {
            wx = snap.point.x;
            wy = snap.point.y;
            draft.endBinding = snap.binding;
            this.engine.overlay.highlightedAnchor = snap.point;
          } else {
            draft.endBinding = null;
            this.engine.overlay.highlightedAnchor = null;
          }

          if (e.shiftKey) {
            const dx = wx - startWorld.x;
            const dy = wy - startWorld.y;
            const angle = Math.atan2(dy, dx);
            const snappedAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
            const len = Math.hypot(dx, dy);
            wx = startWorld.x + Math.cos(snappedAngle) * len;
            wy = startWorld.y + Math.sin(snappedAngle) * len;
          }

          const minX = Math.min(startWorld.x, wx);
          const minY = Math.min(startWorld.y, wy);
          const maxX = Math.max(startWorld.x, wx);
          const maxY = Math.max(startWorld.y, wy);
          draft.x = minX;
          draft.y = minY;
          draft.width = Math.max(1, maxX - minX);
          draft.height = Math.max(1, maxY - minY);
          draft.points = [
            { x: startWorld.x - minX, y: startWorld.y - minY },
            { x: wx - minX, y: wy - minY },
          ];
          draft.versionNonce++;
        } else {
          let dx = wx - startWorld.x;
          let dy = wy - startWorld.y;
          if (e.shiftKey) {
            const side = Math.max(Math.abs(dx), Math.abs(dy));
            dx = (dx >= 0 ? 1 : -1) * side;
            dy = (dy >= 0 ? 1 : -1) * side;
          }
          const rect = normalizeRect(startWorld.x, startWorld.y, startWorld.x + dx, startWorld.y + dy);
          draft.x = rect.x;
          draft.y = rect.y;
          draft.width = rect.width;
          draft.height = rect.height;
          if (draft.type === 'callout') {
            draft.tailPoint = { x: rect.width * 0.25, y: rect.height + 28 };
          }
          draft.versionNonce++;
        }
        this.engine.overlay.transientElements = [draft];
        this.engine.requestRender();
        return;
      }

      case 'draw-polyline': {
        const draft = this.mode.draft;
        const pts = [...draft.points];
        pts[pts.length - 1] = { x: worldPt.x - draft.x, y: worldPt.y - draft.y };
        draft.points = pts;
        draft.versionNonce++;
        this.engine.overlay.transientElements = [draft];
        this.engine.requestRender();
        return;
      }

      case 'draw-freehand': {
        const { draft, points } = this.mode;
        const last = points[points.length - 1];
        const localX = worldPt.x - draft.x;
        const localY = worldPt.y - draft.y;
        if (!last || Math.hypot(localX - last.x, localY - last.y) >= 1.5) {
          points.push({
            x: localX,
            y: localY,
            pressure: e.pressure && e.pressure > 0 ? e.pressure : 0.5,
          });
          if ('points' in draft) {
            (draft as Extract<SketchElement, { type: 'freehand' | 'highlighter' }>).points = [...points];
          }
          draft.versionNonce++;
          this.engine.overlay.transientElements = [draft];
          this.engine.requestRender();
        }
        return;
      }

      case 'erase': {
        this.engine.overlay.eraserPoints.push({ x: worldPt.x, y: worldPt.y, t: performance.now() });
        this.eraseSegment(this.mode.lastWorld, worldPt);
        this.mode.lastWorld = worldPt;
        this.engine.requestRender();
        return;
      }

      case 'laser': {
        this.engine.overlay.laserPoints.push({ x: worldPt.x, y: worldPt.y, t: performance.now() });
        this.engine.requestRender();
        return;
      }

      case 'resize-table': {
        const delta =
          this.mode.dim === 'col'
            ? worldPt.x - this.mode.startCoord
            : worldPt.y - this.mode.startCoord;
        const resized = resizeTableDimension(
          this.mode.table,
          this.mode.dim,
          this.mode.index,
          this.mode.startSize + delta,
        );
        this.engine.overlay.transientElements = [resized];
        this.engine.requestRender();
        return;
      }

      case 'idle': {
        if (useAppStore.getState().activeTool === 'connector' || useAppStore.getState().activeTool === 'arrow') {
          const snap = this.findClosestAnchor(worldPt, new Set());
          this.engine.overlay.highlightedAnchor = snap ? snap.point : null;
          this.engine.requestRender();
        } else if (this.engine.overlay.highlightedAnchor) {
          this.engine.overlay.highlightedAnchor = null;
          this.engine.requestRender();
        }
        this.updateHoverCursor(worldPt);
      }
    }
  };

  private eraseSegment(a: Point, b: Point): void {
    if (this.mode.kind !== 'erase') return;
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const threshold = 10 / Math.max(page.viewport.zoom, 0.25);
    const candidates = scene.spatialIndex.querySegment(a, b, threshold + 10);
    for (const id of candidates) {
      if (this.mode.erasedIds.has(id)) continue;
      const el = page.elements[id];
      if (!el || el.isDeleted || !el.visible || el.locked) continue;
      if (elementIntersectsSegment(el, a, b, threshold)) {
        this.mode.erasedIds.add(id);
        this.engine.overlay.hiddenStaticIds.add(id);
        const bounds = getElementBounds(el);
        this.engine.invalidateWorldRect(bounds.minX, bounds.minY, bounds.maxX, bounds.maxY);
      }
    }
  }

  public handlePointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = null;
      this.lastPinchMid = null;
    }

    try {
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    const app = useAppStore.getState();
    const scene = useSceneStore.getState();

    switch (this.mode.kind) {
      case 'pan': {
        this.mode = { kind: 'idle' };
        this.updateCursor();
        return;
      }

      case 'marquee':
      case 'lasso': {
        this.mode = { kind: 'idle' };
        this.engine.overlay.marquee = null;
        this.engine.overlay.lasso = [];
        this.engine.requestRender();
        return;
      }

      case 'drag-move': {
        const moved = this.engine.overlay.transientElements;
        const isDuplicate = this.mode.isDuplicate;
        const movedIds = this.mode.originElements.map((el) => el.id);
        this.mode = { kind: 'idle' };
        this.engine.overlay.transientElements = [];
        this.engine.overlay.hiddenStaticIds.clear();
        this.engine.overlay.smartGuides = [];

        if (moved.length > 0) {
          if (isDuplicate) {
            scene.addElements(moved, 'Duplicate (Alt+drag)', true);
          } else {
            const firstOld = scene.getActivePage().elements[movedIds[0]];
            const firstNew = moved[0];
            if (
              firstOld &&
              firstNew &&
              (Math.abs(firstOld.x - firstNew.x) > 0.01 || Math.abs(firstOld.y - firstNew.y) > 0.01)
            ) {
              scene.updateElements(moved, 'Move elements');
            } else {
              this.engine.invalidateStatic();
            }
          }
        } else {
          this.engine.invalidateStatic();
        }
        return;
      }

      case 'resize':
      case 'rotate': {
        const actionLabel = this.mode.kind === 'resize' ? 'Resize' : 'Rotate';
        const updated = this.engine.overlay.transientElements;
        this.mode = { kind: 'idle' };
        this.engine.overlay.transientElements = [];
        this.engine.overlay.hiddenStaticIds.clear();
        if (updated.length > 0) {
          scene.updateElements(updated, actionLabel);
        } else {
          this.engine.invalidateStatic();
        }
        return;
      }

      case 'resize-table': {
        const updated = this.engine.overlay.transientElements;
        this.mode = { kind: 'idle' };
        this.engine.overlay.transientElements = [];
        this.engine.overlay.hiddenStaticIds.clear();
        if (updated.length > 0) {
          scene.updateElements(updated, 'Resize table');
        } else {
          this.engine.invalidateStatic();
        }
        return;
      }

      case 'draw-shape': {
        const { draft } = this.mode;
        this.mode = { kind: 'idle' };
        this.engine.overlay.transientElements = [];
        this.engine.overlay.highlightedAnchor = null;

        if (
          draft.type === 'line' ||
          draft.type === 'arrow' ||
          draft.type === 'connector'
        ) {
          const pts = draft.points;
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          if (dist < 4) {
            draft.width = 140;
            draft.height = 1;
            draft.points = [
              { x: 0, y: 0 },
              { x: 140, y: 0 },
            ];
            draft.versionNonce++;
          }
          scene.addElement(draft, `Add ${draft.type}`, true);
        } else {
          if (draft.width < 6 && draft.height < 6) {
            draft.width =
              draft.type === 'frame' || draft.type === 'swimlane'
                ? 480
                : draft.type === 'sticky-note'
                  ? 180
                  : 140;
            draft.height =
              draft.type === 'frame' || draft.type === 'swimlane'
                ? 300
                : draft.type === 'sticky-note'
                  ? 180
                  : 90;
            if (draft.type === 'callout') {
              draft.tailPoint = { x: 35, y: 118 };
            }
            draft.versionNonce++;
          }
          scene.addElement(draft, `Add ${draft.type}`, true);
        }

        if (!app.toolLocked) {
          app.setActiveTool('select');
        }
        return;
      }

      case 'draw-freehand': {
        const { draft } = this.mode;
        this.mode = { kind: 'idle' };
        this.engine.overlay.transientElements = [];
        if ('points' in draft && draft.points.length > 0) {
          // Normalize origin to minX/minY of stroke
          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;
          for (const p of draft.points) {
            if (p.x < minX) minX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.x > maxX) maxX = p.x;
            if (p.y > maxY) maxY = p.y;
          }
          draft.x += minX;
          draft.y += minY;
          draft.width = Math.max(4, maxX - minX);
          draft.height = Math.max(4, maxY - minY);
          draft.points = draft.points.map((p) => ({
            ...p,
            x: p.x - minX,
            y: p.y - minY,
          }));
          draft.versionNonce++;
          scene.addElement(draft, draft.type === 'highlighter' ? 'Highlight' : 'Freehand stroke', false);
        }
        return;
      }

      case 'erase': {
        const erased = Array.from(this.mode.erasedIds);
        this.mode = { kind: 'idle' };
        this.engine.overlay.hiddenStaticIds.clear();
        if (erased.length > 0) {
          scene.deleteElements(erased, `Erase ${erased.length} element(s)`);
        }
        return;
      }

      case 'laser': {
        this.mode = { kind: 'idle' };
        return;
      }
    }
  };

  public handleDoubleClick = (e: MouseEvent): void => {
    if (this.mode.kind === 'draw-polyline') {
      this.finishPolyline();
      return;
    }

    const app = useAppStore.getState();
    if (app.activeTool !== 'select') return;

    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const worldPt = this.screenToWorld(e.clientX, e.clientY);
    const hit = hitTestTopElement(
      worldPt,
      page.elements,
      page.elementOrder,
      scene.spatialIndex,
      page.viewport.zoom,
    );

    if (hit && !hit.locked) {
      if (hit.type === 'table') {
        const xs = getTableColOffsets(hit);
        const ys = getTableRowOffsets(hit);
        const lx = worldPt.x - hit.x;
        const ly = worldPt.y - hit.y;
        let hitCol = 0;
        let hitRow = 0;
        for (let c = 0; c < hit.cols; c++) {
          if (lx >= xs[c] && lx <= xs[c + 1]) {
            hitCol = c;
            break;
          }
        }
        for (let r = 0; r < hit.rows; r++) {
          if (ly >= ys[r] && ly <= ys[r + 1]) {
            hitRow = r;
            break;
          }
        }
        scene.setSelectedIds([hit.id]);
        app.setSelectedTableCell({ elementId: hit.id, row: hitRow, col: hitCol });
        app.setEditingTableCell({ elementId: hit.id, row: hitRow, col: hitCol });
        return;
      }

      if (hit.type === 'code' || hit.type === 'math') {
        scene.setSelectedIds([hit.id]);
        app.setMathCodeEditElementId(hit.id);
        return;
      }

      if (hit.type === 'image') {
        scene.setSelectedIds([hit.id]);
        app.setImageEditElementId(hit.id);
        return;
      }

      if (hit.type === 'embed') {
        scene.updateElements([{ ...hit, interactive: !hit.interactive }], 'Toggle embed preview');
        return;
      }

      if (
        hit.type === 'text' ||
        hit.type === 'rectangle' ||
        hit.type === 'rounded-rectangle' ||
        hit.type === 'ellipse' ||
        hit.type === 'diamond' ||
        hit.type === 'triangle' ||
        hit.type === 'polygon' ||
        hit.type === 'star' ||
        hit.type === 'sticky-note' ||
        hit.type === 'callout' ||
        hit.type === 'frame' ||
        hit.type === 'arrow' ||
        hit.type === 'connector'
      ) {
        scene.setSelectedIds([hit.id]);
        scene.setEditingElementId(hit.id);
      }
    } else if (!hit) {
      // Double-click empty canvas creates quick text element
      const style = scene.styleDefaults;
      const textEl: SketchElement = {
        ...createBaseElementProps(page.id, style, {
          x: worldPt.x,
          y: worldPt.y - style.fontSize / 2,
          width: 220,
          height: Math.max(36, style.fontSize * 1.6),
          fillColor: 'transparent',
          fillStyle: 'none',
        }),
        type: 'text',
        text: '',
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        textAlign: 'left',
        verticalAlign: 'top',
        lineHeight: 1.25,
        autoResize: true,
        direction: 'auto',
      };
      scene.addElement(textEl, 'Add text', true, false);
      scene.setEditingElementId(textEl.id);
    }
  };

  public handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const scene = useSceneStore.getState();
    const vp = scene.getActivePage().viewport;
    const rect = this.canvas.getBoundingClientRect();

    if (e.ctrlKey || e.metaKey) {
      // Pinch or Ctrl+Scroll zoom to cursor
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const zoomFactor = Math.exp(-e.deltaY * 0.0022);
      const nextZoom = clamp(vp.zoom * zoomFactor, 0.05, 8);
      const worldX = (sx - vp.x) / vp.zoom;
      const worldY = (sy - vp.y) / vp.zoom;
      scene.setViewport({
        x: sx - worldX * nextZoom,
        y: sy - worldY * nextZoom,
        zoom: nextZoom,
      });
    } else {
      // Trackpad pan (or Shift+wheel horizontal pan)
      const dx = e.shiftKey && e.deltaX === 0 ? -e.deltaY : -e.deltaX;
      const dy = e.shiftKey && e.deltaX === 0 ? 0 : -e.deltaY;
      scene.setViewport({
        x: vp.x + dx,
        y: vp.y + dy,
        zoom: vp.zoom,
      });
    }
    this.engine.requestRender();
  };

  private updateHoverCursor(worldPt: Point): void {
    const app = useAppStore.getState();
    const scene = useSceneStore.getState();
    if (this.spacePressed || app.activeTool === 'hand') {
      this.canvas.style.cursor = 'grab';
      return;
    }
    if (app.activeTool !== 'select') {
      this.canvas.style.cursor = app.activeTool === 'text' ? 'text' : 'crosshair';
      return;
    }

    const page = scene.getActivePage();
    if (scene.selectedIds.length > 0) {
      const selectedEls = scene.selectedIds
        .map((id) => page.elements[id])
        .filter((el): el is SketchElement => Boolean(el && !el.isDeleted));
      const single = selectedEls.length === 1 ? selectedEls[0] : null;
      const bounds = single
        ? getElementBounds({ ...single, angle: 0 })
        : getCombinedBounds(selectedEls);
      if (bounds) {
        const handle = hitTestTransformHandles(
          bounds,
          single ? single.angle : 0,
          worldPt,
          page.viewport.zoom,
        );
        if (handle === 'rotate') {
          this.canvas.style.cursor = 'grab';
          return;
        }
        if (handle === 'nw' || handle === 'se') {
          this.canvas.style.cursor = 'nwse-resize';
          return;
        }
        if (handle === 'ne' || handle === 'sw') {
          this.canvas.style.cursor = 'nesw-resize';
          return;
        }
        if (handle === 'n' || handle === 's') {
          this.canvas.style.cursor = 'ns-resize';
          return;
        }
        if (handle === 'e' || handle === 'w') {
          this.canvas.style.cursor = 'ew-resize';
          return;
        }
      }
    }

    const hit = hitTestTopElement(
      worldPt,
      page.elements,
      page.elementOrder,
      scene.spatialIndex,
      page.viewport.zoom,
    );
    this.canvas.style.cursor = hit ? 'move' : 'default';
  }

  private updateCursor(): void {
    if (this.mode.kind === 'pan') {
      this.canvas.style.cursor = 'grabbing';
    } else if (this.spacePressed || useAppStore.getState().activeTool === 'hand') {
      this.canvas.style.cursor = 'grab';
    } else {
      this.canvas.style.cursor = 'default';
    }
  }
}
