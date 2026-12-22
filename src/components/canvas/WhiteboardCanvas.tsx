import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Point } from '@/types/elements';
import { getElementBounds } from '@/core/geometry/bounds';
import { createMindMapChildAndEdge } from '@/core/diagram/mindMapOps';
import { createTableFromMatrix, parseSpreadsheetText } from '@/core/diagram/tableOps';
import { SHAPE_LIBRARY_ITEMS } from '@/core/libraries/shapeLibraries';
import {
  createImageElementFromBlob,
  parseExternalTextToElements,
} from '@/core/serialization/clipboard';
import { isExcalidrawJson, importExcalidrawDocument } from '@/core/serialization/excalidraw';
import { migrateDocument } from '@/core/serialization/migrate';
import { createImageElementFromPdfPage, renderPdfPages } from '@/core/serialization/pdfImport';
import { createVectorElementFromSvg } from '@/core/serialization/svgImport';
import { CanvasEngine } from '@/engine/CanvasEngine';
import { PointerController } from '@/engine/interaction/PointerController';
import { renderElement } from '@/engine/renderers/shapeRenderer';
import { useAIStore } from '@/store/useAIStore';
import { useAppStore } from '@/store/useAppStore';
import { useCollabStore } from '@/store/useCollabStore';
import { useSceneStore } from '@/store/useSceneStore';
import { EmbedMediaOverlay } from './EmbedMediaOverlay';
import { Minimap } from './Minimap';
import { Rulers } from './Rulers';
import { TableCellOverlay } from './TableCellOverlay';
import { TextEditorOverlay } from './TextEditorOverlay';

declare global {
  interface Window {
    __SKETCHFORGE__?: {
      engine: CanvasEngine;
      getMetrics: () => CanvasEngine['metrics'];
      getSceneStore: typeof useSceneStore;
      getAppStore: typeof useAppStore;
    };
  }
}

export const WhiteboardCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const engineRef = useRef<CanvasEngine | null>(null);
  const controllerRef = useRef<PointerController | null>(null);
  const pendingImagePointRef = useRef<Point | null>(null);

  const presentationMode = useAppStore((s) => s.presentationMode);
  const embedMode = useAppStore((s) => s.embedMode);
  const [size, setSize] = useState({ width: 1200, height: 800 });
  const [cursorScreen, setCursorScreen] = useState<{ x: number; y: number } | null>(null);

  const insertImageFile = useCallback(async (file: File, atPoint?: Point) => {
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const vp = page.viewport;
    const centerWorld = atPoint ?? {
      x: (size.width / 2 - vp.x) / vp.zoom,
      y: (size.height / 2 - vp.y) / vp.zoom,
    };
    const { element, asset } = await createImageElementFromBlob(
      file,
      page.id,
      scene.styleDefaults,
      centerWorld,
    );
    scene.addAsset(asset);
    scene.addElement(element, 'Insert image', true);
    useAppStore.getState().setActiveTool('select');
  }, [size.height, size.width]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new CanvasEngine(canvas, () => {
      const scene = useSceneStore.getState();
      const app = useAppStore.getState();
      return {
        page: scene.getActivePage(),
        assets: scene.document.assets,
        spatialIndex: scene.spatialIndex,
        selectedIds: scene.selectedIds,
        editingElementId: scene.editingElementId,
        staticDirtyCounter: scene.staticDirtyCounter,
        theme: app.resolvedTheme,
      };
    });
    engineRef.current = engine;

    const controller = new PointerController(canvas, engine, (worldPt) => {
      pendingImagePointRef.current = worldPt;
      fileInputRef.current?.click();
    });
    controllerRef.current = controller;

    window.__SKETCHFORGE__ = {
      engine,
      getMetrics: () => ({ ...engine.metrics }),
      getSceneStore: useSceneStore,
      getAppStore: useAppStore,
    };

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      setSize({ width: rect.width, height: rect.height });
      engine.resize(rect.width, rect.height, window.devicePixelRatio || 1);
    };
    updateSize();

    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    const unsubScene = useSceneStore.subscribe(() => {
      engine.requestRender();
    });
    const unsubApp = useAppStore.subscribe(() => {
      engine.requestRender();
    });
    const unsubAI = useAIStore.subscribe(() => {
      engine.requestRender();
    });
    const unsubCollab = useCollabStore.subscribe(() => {
      engine.requestRender();
    });

    engine.overlay.customOverlayRenderer = (ctx, vp) => {
      const scene = useSceneStore.getState();
      const page = scene.getActivePage();
      const theme = useAppStore.getState().resolvedTheme;
      const proposal = useAIStore.getState().pendingProposal;
      const collab = useCollabStore.getState();

      if (proposal) {
        ctx.save();
        ctx.translate(vp.x, vp.y);
        ctx.scale(vp.zoom, vp.zoom);

        for (const delId of proposal.deletions) {
          const el = page.elements[delId];
          if (!el) continue;
          const b = getElementBounds(el);
          ctx.save();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2 / vp.zoom;
          ctx.setLineDash([6 / vp.zoom, 4 / vp.zoom]);
          ctx.strokeRect(b.minX - 4, b.minY - 4, b.width + 8, b.height + 8);
          ctx.restore();
        }

        for (const upd of proposal.updates) {
          ctx.save();
          ctx.globalAlpha = 0.7;
          renderElement(ctx, upd, { assets: scene.document.assets, theme, elements: page.elements });
          const b = getElementBounds(upd);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2 / vp.zoom;
          ctx.setLineDash([5 / vp.zoom, 4 / vp.zoom]);
          ctx.strokeRect(b.minX - 4, b.minY - 4, b.width + 8, b.height + 8);
          ctx.restore();
        }

        for (const addEl of proposal.additions) {
          ctx.save();
          ctx.globalAlpha = 0.75;
          renderElement(ctx, addEl, { assets: scene.document.assets, theme, elements: page.elements });
          const b = getElementBounds(addEl);
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 2 / vp.zoom;
          ctx.setLineDash([5 / vp.zoom, 4 / vp.zoom]);
          ctx.strokeRect(b.minX - 4, b.minY - 4, b.width + 8, b.height + 8);
          ctx.restore();
        }
        ctx.restore();
      }

      // Render Pinned Comment Pins
      const comments = scene.document.comments.filter((c) => c.pageId === page.id && !c.resolved);
      for (const c of comments) {
        const sx = c.x * vp.zoom + vp.x;
        const sy = c.y * vp.zoom + vp.y;
        ctx.save();
        ctx.fillStyle = c.replies[0]?.authorColor ?? '#4f46e5';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(c.replies.length), sx, sy + 0.5);
        ctx.restore();
      }

      // Render Live Collaborator Cursors
      for (const peer of collab.peers) {
        if (!peer.cursor || peer.activePageId !== page.id) continue;
        const sx = peer.cursor.x * vp.zoom + vp.x;
        const sy = peer.cursor.y * vp.zoom + vp.y;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = peer.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 14);
        ctx.lineTo(4, 11);
        ctx.lineTo(9, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.font = '600 11px Inter, sans-serif';
        const tw = ctx.measureText(peer.name).width + 12;
        ctx.fillStyle = peer.color;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(10, 10, tw, 20, 6);
        else ctx.rect(10, 10, tw, 20);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'middle';
        ctx.fillText(peer.name, 16, 20);
        ctx.restore();
      }
    };

    canvas.addEventListener('pointerdown', controller.handlePointerDown);
    window.addEventListener('pointermove', controller.handlePointerMove);
    window.addEventListener('pointerup', controller.handlePointerUp);
    canvas.addEventListener('dblclick', controller.handleDoubleClick);
    canvas.addEventListener('wheel', controller.handleWheel, { passive: false });

    return () => {
      ro.disconnect();
      unsubScene();
      unsubApp();
      unsubAI();
      unsubCollab();
      canvas.removeEventListener('pointerdown', controller.handlePointerDown);
      window.removeEventListener('pointermove', controller.handlePointerMove);
      window.removeEventListener('pointerup', controller.handlePointerUp);
      canvas.removeEventListener('dblclick', controller.handleDoubleClick);
      canvas.removeEventListener('wheel', controller.handleWheel);
      engine.destroy();
    };
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const isTypingInInput = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTypingInInput(e.target)) {
        e.preventDefault();
        controllerRef.current?.setSpacePressed(true);
        return;
      }

      const app = useAppStore.getState();
      const scene = useSceneStore.getState();
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        app.setCommandPaletteOpen(!app.commandPaletteOpen);
        return;
      }

      if (isTypingInInput(e.target)) return;

      if (e.key === '?' || (mod && e.key === '/')) {
        e.preventDefault();
        app.setShortcutsModalOpen(!app.shortcutsModalOpen);
        return;
      }

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) scene.redo();
        else scene.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        scene.redo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        scene.selectAll();
        return;
      }
      if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        scene.copySelected();
        const page = scene.getActivePage();
        const els = scene.selectedIds.map((id) => page.elements[id]).filter(Boolean);
        if (els.length > 0 && navigator.clipboard?.writeText) {
          void navigator.clipboard
            .writeText(JSON.stringify({ type: 'sketchforge-clipboard', elements: els }))
            .catch(() => undefined);
        }
        app.showToast(`Copied ${scene.selectedIds.length} item(s)`);
        return;
      }
      if (mod && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        scene.cutSelected();
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        scene.duplicateSelected();
        return;
      }
      if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (e.shiftKey) scene.ungroupSelected();
        else scene.groupSelected();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        scene.toggleLockSelected();
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        const vp = scene.getActivePage().viewport;
        scene.setViewport({ ...vp, zoom: 1 }, true);
        return;
      }
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        const vp = scene.getActivePage().viewport;
        scene.setViewport({ ...vp, zoom: Math.min(8, vp.zoom * 1.2) }, true);
        return;
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        const vp = scene.getActivePage().viewport;
        scene.setViewport({ ...vp, zoom: Math.max(0.05, vp.zoom / 1.2) }, true);
        return;
      }
      if (e.shiftKey && (e.key === '1' || e.key === '!')) {
        e.preventDefault();
        scene.zoomToFit(size.width, size.height);
        return;
      }
      if (e.shiftKey && (e.key === '2' || e.key === '@')) {
        e.preventDefault();
        scene.zoomToSelection(size.width, size.height);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (scene.selectedIds.length > 0) {
          e.preventDefault();
          scene.deleteElements(scene.selectedIds, 'Delete selection');
        }
        return;
      }

      if (e.key === 'Tab' && scene.selectedIds.length === 1) {
        const page = scene.getActivePage();
        const sel = page.elements[scene.selectedIds[0]];
        if (sel && !sel.isDeleted && !sel.locked && sel.type !== 'arrow' && sel.type !== 'connector' && sel.type !== 'line' && sel.type !== 'table') {
          e.preventDefault();
          const { child, connector, allUpdated } = createMindMapChildAndEdge(
            page,
            sel,
            scene.styleDefaults,
            'Branch',
          );
          if (allUpdated.length > 0) scene.updateElements(allUpdated, 'Mind map layout', false);
          scene.addElements([child, connector], 'Add mind-map child', true);
          scene.setSelectedIds([child.id]);
          return;
        }
      }

      if (e.key === 'Enter') {
        controllerRef.current?.finishPolyline();
        if (scene.selectedIds.length === 1) {
          const page = scene.getActivePage();
          const sel = page.elements[scene.selectedIds[0]];
          if (sel?.mindMap?.parentId) {
            const parent = page.elements[sel.mindMap.parentId];
            if (parent && !parent.isDeleted) {
              e.preventDefault();
              const { child, connector, allUpdated } = createMindMapChildAndEdge(
                page,
                parent,
                scene.styleDefaults,
                'Sibling',
              );
              if (allUpdated.length > 0) scene.updateElements(allUpdated, 'Mind map layout', false);
              scene.addElements([child, connector], 'Add mind-map sibling', true);
              scene.setSelectedIds([child.id]);
              return;
            }
          }
          if (sel?.type === 'table') {
            app.setEditingTableCell({ elementId: sel.id, row: 0, col: 0 });
            return;
          }
          if (sel?.type === 'code' || sel?.type === 'math') {
            app.setMathCodeEditElementId(sel.id);
            return;
          }
          scene.setEditingElementId(scene.selectedIds[0]);
        }
        return;
      }

      if (e.key === 'F2' && scene.selectedIds.length === 1) {
        scene.setEditingElementId(scene.selectedIds[0]);
        return;
      }

      if (e.key === 'Escape') {
        controllerRef.current?.finishPolyline();
        scene.setSelectedIds([]);
        app.setActiveTool('select');
        return;
      }

      // Single-letter tool shortcuts
      if (!mod && !e.altKey) {
        switch (e.key.toLowerCase()) {
          case 'v':
            app.setActiveTool('select');
            break;
          case 'h':
            app.setActiveTool('hand');
            break;
          case 'r':
            app.setActiveTool(e.shiftKey ? 'rounded-rectangle' : 'rectangle');
            break;
          case 'o':
            app.setActiveTool('ellipse');
            break;
          case 'd':
            app.setActiveTool('diamond');
            break;
          case 'y':
            app.setActiveTool('triangle');
            break;
          case 'g':
            app.setActiveTool('polygon');
            break;
          case 's':
            app.setActiveTool('star');
            break;
          case 'l':
            app.setActiveTool('line');
            break;
          case 'a':
            app.setActiveTool('arrow');
            break;
          case 'c':
            app.setActiveTool('connector');
            break;
          case 'p':
            app.setActiveTool(e.shiftKey ? 'pencil' : 'pen');
            break;
          case 'm':
            app.setActiveTool('highlighter');
            break;
          case 't':
            app.setActiveTool('text');
            break;
          case 'e':
            app.setActiveTool('eraser');
            break;
          case 'k':
            app.setActiveTool('laser');
            break;
          case 'f':
            app.setActiveTool('frame');
            break;
          case 'i':
            app.setActiveTool('image');
            break;
          case 'n':
            app.setActiveTool('sticky-note');
            break;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        controllerRef.current?.setSpacePressed(false);
      }
    };

    const handlePaste = async (e: ClipboardEvent) => {
      if (isTypingInInput(e.target)) return;
      const items = e.clipboardData?.items;
      if (items) {
        for (const item of items) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              await insertImageFile(file);
              return;
            }
          }
        }
      }

      const text = e.clipboardData?.getData('text/plain');
      const scene = useSceneStore.getState();
      if (text) {
        const page = scene.getActivePage();
        const centerWorld = {
          x: (size.width / 2 - page.viewport.x) / page.viewport.zoom,
          y: (size.height / 2 - page.viewport.y) / page.viewport.zoom,
        };

        // 1. Pasted SVG -> Editable VectorElement
        if (text.trim().startsWith('<svg')) {
          e.preventDefault();
          const vecEl = createVectorElementFromSvg(
            text,
            page.id,
            scene.styleDefaults,
            centerWorld,
            { size: 160, name: 'Pasted SVG' },
          );
          scene.addElement(vecEl, 'Paste SVG vector', true);
          return;
        }

        // 2. Pasted Excel / Google Sheets TSV / CSV -> Real Table
        const matrix = parseSpreadsheetText(text);
        if (matrix) {
          e.preventDefault();
          const tableEl = createTableFromMatrix(
            matrix,
            page.id,
            scene.styleDefaults,
            centerWorld.x - 160,
            centerWorld.y - 80,
          );
          scene.addElement(tableEl, 'Paste table from spreadsheet', true);
          useAppStore.getState().showToast(`Pasted ${matrix.length}×${matrix[0].length} table`);
          return;
        }

        const parsed = parseExternalTextToElements(text, page.id, scene.styleDefaults, centerWorld);
        if (parsed && parsed.elements.length > 0) {
          e.preventDefault();
          for (const asset of Object.values(parsed.assets)) scene.addAsset(asset);
          scene.addElements(parsed.elements, 'Paste from clipboard', true);
          return;
        }
      }
      if (scene.clipboard) {
        e.preventDefault();
        scene.pasteClipboard();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('paste', handlePaste);
    };
  }, [insertImageFile, size.height, size.width]);

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    const vp = useSceneStore.getState().getActivePage().viewport;
    const dropWorld = rect
      ? {
          x: (e.clientX - rect.left - vp.x) / vp.zoom,
          y: (e.clientY - rect.top - vp.y) / vp.zoom,
        }
      : { x: 200, y: 200 };

    // Handle drag from Shape/Icon Library Panel
    const libPayload = e.dataTransfer.getData('application/x-sketchforge-library');
    if (libPayload) {
      try {
        const data = JSON.parse(libPayload) as {
          kind: 'shape' | 'icon';
          id?: string;
          name?: string;
          iconId?: string;
          width?: number;
          height?: number;
          body?: string;
        };
        const scene = useSceneStore.getState();
        const page = scene.getActivePage();
        if (data.kind === 'shape' && data.id) {
          const item = SHAPE_LIBRARY_ITEMS.find((s) => s.id === data.id);
          if (item) {
            scene.addElements(
              item.instantiate(page.id, scene.styleDefaults, dropWorld),
              `Drop ${item.name}`,
              true,
            );
          }
        } else if (data.kind === 'icon' && data.body) {
          const svg = `<svg viewBox="0 0 ${data.width ?? 24} ${data.height ?? 24}">${data.body}</svg>`;
          const el = createVectorElementFromSvg(svg, page.id, scene.styleDefaults, dropWorld, {
            size: 72,
            name: data.name,
            iconId: data.iconId,
          });
          scene.addElement(el, `Drop icon ${data.name ?? ''}`, true);
        }
      } catch {
        // Ignore malformed library drag
      }
      return;
    }

    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.name.toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml') {
        const svgText = await file.text();
        const scene = useSceneStore.getState();
        const el = createVectorElementFromSvg(
          svgText,
          scene.getActivePage().id,
          scene.styleDefaults,
          { x: dropWorld.x + i * 24, y: dropWorld.y + i * 24 },
          { size: 160, name: file.name },
        );
        scene.addElement(el, 'Import SVG vector', true);
      } else if (file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf') {
        const scene = useSceneStore.getState();
        const page = scene.getActivePage();
        const res = await renderPdfPages(file);
        const els = res.rendered.map((p, idx) => {
          const { element, asset } = createImageElementFromPdfPage(p, page.id, scene.styleDefaults, {
            x: dropWorld.x + idx * 540,
            y: dropWorld.y,
          });
          scene.addAsset(asset);
          return element;
        });
        if (els.length > 0) scene.addElements(els, 'Import PDF pages', true);
      } else if (file.type.startsWith('image/')) {
        await insertImageFile(file, { x: dropWorld.x + i * 24, y: dropWorld.y + i * 24 });
      } else if (file.name.endsWith('.excalidraw') || file.name.endsWith('.json')) {
        const text = await file.text();
        try {
          const parsed: unknown = JSON.parse(text);
          if (isExcalidrawJson(parsed)) {
            const doc = importExcalidrawDocument(parsed, file.name.replace(/\.[^.]+$/, ''));
            useSceneStore.getState().loadDocument(doc);
            useAppStore.getState().showToast('Imported .excalidraw file');
          } else {
            const doc = migrateDocument(parsed);
            useSceneStore.getState().loadDocument(doc);
            useAppStore.getState().showToast('Imported Sketchy file');
          }
        } catch {
          useAppStore.getState().showToast('Invalid JSON file');
        }
      }
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid="canvas-container"
      className="relative h-full w-full overflow-hidden touch-none"
      onPointerMove={(e) => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          setCursorScreen({ x: sx, y: sy });
          const collab = useCollabStore.getState();
          if (collab.client && controllerRef.current) {
            collab.updateCursor(controllerRef.current.screenToWorld(e.clientX, e.clientY));
          }
        }
      }}
      onPointerDown={(e) => {
        const collab = useCollabStore.getState();
        if (collab.commentMode && controllerRef.current && e.button === 0) {
          const worldPt = controllerRef.current.screenToWorld(e.clientX, e.clientY);
          const scene = useSceneStore.getState();
          const selId = scene.selectedIds[0] ?? null;
          scene.addCommentThread(
            selId,
            worldPt.x,
            worldPt.y,
            collab.userName,
            collab.userColor,
            'Pinned note',
          );
          collab.setCommentMode(false);
          if (!useAppStore.getState().showCommentsPanel) {
            useAppStore.getState().toggleCommentsPanel();
          }
        }
      }}
      onPointerLeave={() => {
        setCursorScreen(null);
        useCollabStore.getState().updateCursor(null);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <canvas
        ref={canvasRef}
        data-testid="whiteboard-canvas"
        aria-label="Sketchy interactive drawing canvas"
        className="block h-full w-full touch-none"
      />
      {!presentationMode && !embedMode && (
        <>
          <Rulers width={size.width} height={size.height} cursorScreen={cursorScreen} />
          <Minimap canvasWidth={size.width} canvasHeight={size.height} />
        </>
      )}
      <TextEditorOverlay />
      <TableCellOverlay />
      <EmbedMediaOverlay />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          for (let i = 0; i < files.length; i++) {
            const pt = pendingImagePointRef.current
              ? {
                  x: pendingImagePointRef.current.x + i * 24,
                  y: pendingImagePointRef.current.y + i * 24,
                }
              : undefined;
            await insertImageFile(files[i], pt);
          }
          pendingImagePointRef.current = null;
          e.target.value = '';
        }}
      />
    </div>
  );
};
