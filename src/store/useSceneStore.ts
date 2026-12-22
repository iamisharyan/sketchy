import { create } from 'zustand';
import type { LinearElement, SketchElement } from '@/types/elements';
import type { BinaryAsset, GridSettings, SketchForgeDocument, SketchPage, Viewport } from '@/types/scene';
import type { StyleDefaults } from '@/types/tools';
import { getCombinedBounds } from '@/core/geometry/bounds';
import {
  alignElements,
  bumpVersion,
  cloneElementsWithNewIds,
  distributeElements,
  flipElement,
  reorderElementIds,
  updateBoundConnectorEndpoints,
  type AlignKind,
} from '@/core/geometry/elementOps';
import { clamp, generateId } from '@/core/geometry/math';
import {
  createInitialHistory,
  jumpToHistoryIndex,
  pushHistoryEntry,
  redoHistory,
  undoHistory,
  type PageHistoryState,
} from '@/core/history/historyManager';
import { createEmptyDocument, createEmptyPage } from '@/core/serialization/sceneSchema';
import { SpatialIndex } from '@/core/spatial/rtree';
import { saveBoardToDb, writeCrashRecoverySnapshot } from '@/persistence/indexedDb';
import { renderPageToCanvas } from '@/core/export/exportPng';

export const DEFAULT_STYLE: StyleDefaults = {
  strokeColor: '#1e293b',
  fillColor: '#e0e7ff',
  fillStyle: 'hachure',
  gradient: {
    type: 'linear',
    angle: 45,
    stops: [
      { offset: 0, color: '#6366f1' },
      { offset: 1, color: '#06b6d4' },
    ],
  },
  strokeWidth: 2,
  strokeStyle: 'solid',
  roughness: 1.2,
  opacity: 100,
  cornerRadius: 8,
  shadow: {
    enabled: false,
    color: 'rgba(15, 23, 42, 0.22)',
    blur: 14,
    offsetX: 4,
    offsetY: 6,
  },
  fontFamily: 'hand',
  fontSize: 20,
  textAlign: 'center',
  verticalAlign: 'middle',
  startArrowhead: 'none',
  endArrowhead: 'arrow',
  routingMode: 'straight',
  polygonSides: 5,
  starPoints: 5,
  starInnerRatio: 0.45,
  aspectLock: false,
  pencilPreset: 'pencil-hb',
  penPreset: 'pen-fountain',
  highlighterPreset: 'highlighter-chisel',
};

interface SceneState {
  document: SketchForgeDocument;
  selectedIds: string[];
  editingElementId: string | null;
  historyByPage: Record<string, PageHistoryState>;
  styleDefaults: StyleDefaults;
  clipboard: { elements: SketchElement[]; assets: Record<string, BinaryAsset> } | null;
  spatialIndex: SpatialIndex;
  staticDirtyCounter: number;
  viewportRevision: number;

  getActivePage: () => SketchPage;
  syncSpatialIndex: () => void;
  loadDocument: (doc: SketchForgeDocument) => void;
  setBoardName: (name: string) => void;

  // Pages
  addPage: (name?: string) => void;
  renamePage: (pageId: string, name: string) => void;
  deletePage: (pageId: string) => void;
  switchPage: (pageId: string) => void;

  // Viewport & Grid
  setViewport: (viewport: Viewport, bumpRevision?: boolean) => void;
  setPageGrid: (patch: Partial<GridSettings>) => void;
  setPageBackground: (color: string) => void;
  zoomToFit: (viewportWidth: number, viewportHeight: number) => void;
  zoomToSelection: (viewportWidth: number, viewportHeight: number) => void;

  // Selection & Editing
  setSelectedIds: (ids: string[]) => void;
  selectAll: () => void;
  setEditingElementId: (id: string | null) => void;

  // Mutations
  addElement: (element: SketchElement, historyLabel?: string, selectAfter?: boolean, recordHistory?: boolean) => void;
  addElements: (elements: SketchElement[], historyLabel?: string, selectAfter?: boolean, recordHistory?: boolean) => void;
  updateElements: (elements: SketchElement[], historyLabel?: string, recordHistory?: boolean) => void;
  deleteElements: (ids: string[], historyLabel?: string, recordHistory?: boolean) => void;
  setStyleDefaults: (patch: Partial<StyleDefaults>) => void;
  applyStyleToSelection: (patch: Partial<StyleDefaults>, historyLabel?: string) => void;
  addAsset: (asset: BinaryAsset) => void;

  // Organization & Arrangement
  groupSelected: () => void;
  ungroupSelected: () => void;
  toggleLockSelected: () => void;
  toggleElementVisibility: (id: string) => void;
  toggleElementLock: (id: string) => void;
  renameElement: (id: string, name: string) => void;
  reorderSelected: (direction: 'front' | 'forward' | 'backward' | 'back') => void;
  flipSelected: (axis: 'horizontal' | 'vertical') => void;
  alignSelected: (kind: AlignKind) => void;
  distributeSelected: (axis: 'horizontal' | 'vertical') => void;
  duplicateSelected: (offsetX?: number, offsetY?: number) => void;

  // Clipboard
  copySelected: () => void;
  cutSelected: () => void;
  pasteClipboard: (offsetX?: number, offsetY?: number) => void;

  // History
  undo: () => void;
  redo: () => void;
  jumpToHistory: (index: number) => void;

  // Comments, Snapshots & Presentation
  addCommentThread: (
    elementId: string | null,
    x: number,
    y: number,
    authorName: string,
    authorColor: string,
    text: string,
    mentions?: string[],
  ) => string;
  replyToComment: (
    threadId: string,
    authorName: string,
    authorColor: string,
    text: string,
    mentions?: string[],
  ) => void;
  toggleResolveComment: (threadId: string) => void;
  createNamedSnapshot: (name: string, authorName?: string) => void;
  restoreSnapshot: (snapshotId: string) => void;
  updateFramePresentation: (
    frameId: string,
    patch: { speakerNotes?: string; transition?: 'none' | 'fade' | 'slide' | 'zoom' },
  ) => void;
  applyRemotePageState: (
    pageId: string,
    elements: Record<string, SketchElement>,
    elementOrder: string[],
    comments?: SketchForgeDocument['comments'],
    snapshots?: SketchForgeDocument['snapshots'],
  ) => void;
}

function getActivePageFromDoc(doc: SketchForgeDocument): SketchPage {
  return doc.pages.find((p) => p.id === doc.activePageId) ?? doc.pages[0];
}

function propagateConnectedArrows(
  page: SketchPage,
  changedIds: Set<string>,
): Record<string, SketchElement> {
  const nextElements = { ...page.elements };
  for (const id of page.elementOrder) {
    const el = nextElements[id];
    if (!el || el.isDeleted) continue;
    if (
      (el.type === 'arrow' || el.type === 'connector' || el.type === 'line' || el.type === 'polyline') &&
      ((el.startBinding && changedIds.has(el.startBinding.elementId)) ||
        (el.endBinding && changedIds.has(el.endBinding.elementId)))
    ) {
      nextElements[id] = updateBoundConnectorEndpoints(el, nextElements);
    }
  }
  return nextElements;
}

let autosaveTimer: ReturnType<typeof setTimeout> | null = null;
function computeThumbnail(doc: SketchForgeDocument): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const page = getActivePageFromDoc(doc);
  if (page.elementOrder.length === 0 || page.elementOrder.length > 400) return undefined;
  try {
    const srcCanvas = renderPageToCanvas(page, doc.assets, { scale: 1, padding: 24, theme: 'light' });
    const thumb = document.createElement('canvas');
    thumb.width = 280;
    thumb.height = 160;
    const tctx = thumb.getContext('2d');
    if (!tctx) return undefined;
    tctx.fillStyle = '#f8fafc';
    tctx.fillRect(0, 0, thumb.width, thumb.height);
    const scale = Math.min(thumb.width / srcCanvas.width, thumb.height / srcCanvas.height);
    const dw = srcCanvas.width * scale;
    const dh = srcCanvas.height * scale;
    tctx.drawImage(srcCanvas, (thumb.width - dw) / 2, (thumb.height - dh) / 2, dw, dh);
    return thumb.toDataURL('image/png');
  } catch {
    return undefined;
  }
}

function schedulePersist(doc: SketchForgeDocument): void {
  void writeCrashRecoverySnapshot(doc);
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    const thumb = computeThumbnail(doc);
    void saveBoardToDb(doc, thumb);
  }, 450);
}

const initialDoc = createEmptyDocument('Sketchy Board');
const initialPage = initialDoc.pages[0];
const initialSpatial = new SpatialIndex();

export const useSceneStore = create<SceneState>((set, get) => {
  const commitPageMutation = (
    mutator: (page: SketchPage) => {
      elements: Record<string, SketchElement>;
      elementOrder: string[];
      selectedIds?: string[];
    },
    historyLabel: string,
    recordHistory = true,
  ) => {
    set((state) => {
      const page = getActivePageFromDoc(state.document);
      const result = mutator(page);
      const nextSelected = result.selectedIds ?? state.selectedIds;
      const updatedPage: SketchPage = {
        ...page,
        elements: result.elements,
        elementOrder: result.elementOrder,
      };
      const nextPages = state.document.pages.map((p) => (p.id === page.id ? updatedPage : p));
      const nextDoc: SketchForgeDocument = {
        ...state.document,
        updatedAt: Date.now(),
        pages: nextPages,
      };

      const prevHistory =
        state.historyByPage[page.id] ?? createInitialHistory(page.elements, page.elementOrder);
      const nextHistory = recordHistory
        ? pushHistoryEntry(prevHistory, historyLabel, updatedPage.elements, updatedPage.elementOrder, nextSelected)
        : prevHistory;

      state.spatialIndex.rebuild(Object.values(updatedPage.elements));
      schedulePersist(nextDoc);

      return {
        document: nextDoc,
        selectedIds: nextSelected,
        historyByPage: {
          ...state.historyByPage,
          [page.id]: nextHistory,
        },
        staticDirtyCounter: state.staticDirtyCounter + 1,
      };
    });
  };

  return {
    document: initialDoc,
    selectedIds: [],
    editingElementId: null,
    historyByPage: {
      [initialPage.id]: createInitialHistory(initialPage.elements, initialPage.elementOrder),
    },
    styleDefaults: DEFAULT_STYLE,
    clipboard: null,
    spatialIndex: initialSpatial,
    staticDirtyCounter: 1,
    viewportRevision: 1,

    getActivePage: () => getActivePageFromDoc(get().document),

    syncSpatialIndex: () => {
      const { document, spatialIndex } = get();
      const page = getActivePageFromDoc(document);
      spatialIndex.rebuild(Object.values(page.elements));
    },

    loadDocument: (doc) => {
      const activePage = getActivePageFromDoc(doc);
      const historyByPage: Record<string, PageHistoryState> = {};
      for (const p of doc.pages) {
        historyByPage[p.id] = createInitialHistory(p.elements, p.elementOrder);
      }
      const spatialIndex = get().spatialIndex;
      spatialIndex.rebuild(Object.values(activePage.elements));
      schedulePersist(doc);
      set((s) => ({
        document: doc,
        selectedIds: [],
        editingElementId: null,
        historyByPage,
        staticDirtyCounter: s.staticDirtyCounter + 1,
        viewportRevision: s.viewportRevision + 1,
      }));
    },

    setBoardName: (name) =>
      set((state) => {
        const nextDoc = { ...state.document, name: name.trim() || 'Untitled Board', updatedAt: Date.now() };
        schedulePersist(nextDoc);
        return { document: nextDoc };
      }),

    addPage: (name) =>
      set((state) => {
        const newPage = createEmptyPage(name || `Page ${state.document.pages.length + 1}`);
        const nextDoc: SketchForgeDocument = {
          ...state.document,
          activePageId: newPage.id,
          pages: [...state.document.pages, newPage],
          updatedAt: Date.now(),
        };
        state.spatialIndex.clear();
        schedulePersist(nextDoc);
        return {
          document: nextDoc,
          selectedIds: [],
          editingElementId: null,
          historyByPage: {
            ...state.historyByPage,
            [newPage.id]: createInitialHistory({}, []),
          },
          staticDirtyCounter: state.staticDirtyCounter + 1,
          viewportRevision: state.viewportRevision + 1,
        };
      }),

    renamePage: (pageId, name) =>
      set((state) => {
        const nextPages = state.document.pages.map((p) =>
          p.id === pageId ? { ...p, name: name.trim() || p.name } : p,
        );
        const nextDoc = { ...state.document, pages: nextPages, updatedAt: Date.now() };
        schedulePersist(nextDoc);
        return { document: nextDoc };
      }),

    deletePage: (pageId) =>
      set((state) => {
        if (state.document.pages.length <= 1) return state;
        const nextPages = state.document.pages.filter((p) => p.id !== pageId);
        const nextActiveId =
          state.document.activePageId === pageId ? nextPages[0].id : state.document.activePageId;
        const activePage = nextPages.find((p) => p.id === nextActiveId) ?? nextPages[0];
        state.spatialIndex.rebuild(Object.values(activePage.elements));
        const nextDoc = {
          ...state.document,
          activePageId: nextActiveId,
          pages: nextPages,
          updatedAt: Date.now(),
        };
        schedulePersist(nextDoc);
        return {
          document: nextDoc,
          selectedIds: [],
          editingElementId: null,
          staticDirtyCounter: state.staticDirtyCounter + 1,
          viewportRevision: state.viewportRevision + 1,
        };
      }),

    switchPage: (pageId) =>
      set((state) => {
        const target = state.document.pages.find((p) => p.id === pageId);
        if (!target) return state;
        state.spatialIndex.rebuild(Object.values(target.elements));
        const history =
          state.historyByPage[pageId] ??
          createInitialHistory(target.elements, target.elementOrder);
        const nextDoc = { ...state.document, activePageId: pageId };
        schedulePersist(nextDoc);
        return {
          document: nextDoc,
          selectedIds: [],
          editingElementId: null,
          historyByPage: { ...state.historyByPage, [pageId]: history },
          staticDirtyCounter: state.staticDirtyCounter + 1,
          viewportRevision: state.viewportRevision + 1,
        };
      }),

    setViewport: (viewport, bumpRevision = false) =>
      set((state) => {
        const page = getActivePageFromDoc(state.document);
        const clamped: Viewport = {
          x: viewport.x,
          y: viewport.y,
          zoom: clamp(viewport.zoom, 0.05, 8),
        };
        const nextPages = state.document.pages.map((p) =>
          p.id === page.id ? { ...p, viewport: clamped } : p,
        );
        return {
          document: { ...state.document, pages: nextPages },
          viewportRevision: bumpRevision ? state.viewportRevision + 1 : state.viewportRevision,
        };
      }),

    setPageGrid: (patch) =>
      set((state) => {
        const page = getActivePageFromDoc(state.document);
        const nextPages = state.document.pages.map((p) =>
          p.id === page.id ? { ...p, grid: { ...p.grid, ...patch } } : p,
        );
        const nextDoc = { ...state.document, pages: nextPages, updatedAt: Date.now() };
        schedulePersist(nextDoc);
        return { document: nextDoc, staticDirtyCounter: state.staticDirtyCounter + 1 };
      }),

    setPageBackground: (color) =>
      set((state) => {
        const page = getActivePageFromDoc(state.document);
        const nextPages = state.document.pages.map((p) =>
          p.id === page.id ? { ...p, backgroundColor: color } : p,
        );
        const nextDoc = { ...state.document, pages: nextPages, updatedAt: Date.now() };
        schedulePersist(nextDoc);
        return { document: nextDoc, staticDirtyCounter: state.staticDirtyCounter + 1 };
      }),

    zoomToFit: (viewportWidth, viewportHeight) => {
      const page = getActivePageFromDoc(get().document);
      const visible = page.elementOrder
        .map((id) => page.elements[id])
        .filter((el): el is SketchElement => Boolean(el && !el.isDeleted && el.visible));
      const bounds = getCombinedBounds(visible);
      if (!bounds || bounds.width === 0 || bounds.height === 0) {
        get().setViewport({ x: 0, y: 0, zoom: 1 }, true);
        return;
      }
      const padLeft = viewportWidth >= 900 ? 290 : 56;
      const padRight = 72;
      const padTop = viewportWidth >= 1280 ? 96 : 132;
      const padBottom = 80;
      const availW = Math.max(200, viewportWidth - padLeft - padRight);
      const availH = Math.max(200, viewportHeight - padTop - padBottom);
      const zoom = clamp(
        Math.min(
          availW / Math.max(bounds.width, 1),
          availH / Math.max(bounds.height, 1),
        ),
        0.1,
        2.5,
      );
      const x = padLeft + availW / 2 - bounds.cx * zoom;
      const y = padTop + availH / 2 - bounds.cy * zoom;
      get().setViewport({ x, y, zoom }, true);
    },

    zoomToSelection: (viewportWidth, viewportHeight) => {
      const { document, selectedIds } = get();
      const page = getActivePageFromDoc(document);
      const targets = selectedIds
        .map((id) => page.elements[id])
        .filter((el): el is SketchElement => Boolean(el && !el.isDeleted));
      if (targets.length === 0) {
        get().zoomToFit(viewportWidth, viewportHeight);
        return;
      }
      const bounds = getCombinedBounds(targets);
      if (!bounds) return;
      const pad = 100;
      const zoom = clamp(
        Math.min(
          (viewportWidth - pad * 2) / Math.max(bounds.width, 1),
          (viewportHeight - pad * 2) / Math.max(bounds.height, 1),
        ),
        0.15,
        3,
      );
      get().setViewport(
        {
          x: viewportWidth / 2 - bounds.cx * zoom,
          y: viewportHeight / 2 - bounds.cy * zoom,
          zoom,
        },
        true,
      );
    },

    setSelectedIds: (ids) =>
      set((state) => {
        const page = getActivePageFromDoc(state.document);
        const expanded = new Set<string>();
        const groupIdsToInclude = new Set<string>();

        for (const id of ids) {
          const el = page.elements[id];
          if (!el || el.isDeleted || !el.visible) continue;
          expanded.add(id);
          for (const gid of el.groupIds) groupIdsToInclude.add(gid);
        }

        if (groupIdsToInclude.size > 0) {
          for (const id of page.elementOrder) {
            const el = page.elements[id];
            if (!el || el.isDeleted || !el.visible) continue;
            if (el.groupIds.some((gid) => groupIdsToInclude.has(gid))) {
              expanded.add(id);
            }
          }
        }

        return { selectedIds: Array.from(expanded) };
      }),

    selectAll: () =>
      set((state) => {
        const page = getActivePageFromDoc(state.document);
        const all = page.elementOrder.filter((id) => {
          const el = page.elements[id];
          return el && !el.isDeleted && el.visible && !el.locked;
        });
        return { selectedIds: all };
      }),

    setEditingElementId: (editingElementId) => set({ editingElementId }),

    addElement: (element, historyLabel, selectAfter = false, recordHistory = true) =>
      get().addElements([element], historyLabel ?? `Add ${element.type}`, selectAfter, recordHistory),

    addElements: (elementsToAdd, historyLabel = 'Add elements', selectAfter = false, recordHistory = true) => {
      if (elementsToAdd.length === 0) return;
      commitPageMutation((page) => {
        const elements = { ...page.elements };
        const elementOrder = [...page.elementOrder];
        for (const el of elementsToAdd) {
          elements[el.id] = { ...el, pageId: page.id };
          if (!elementOrder.includes(el.id)) elementOrder.push(el.id);
        }
        return {
          elements,
          elementOrder,
          selectedIds: selectAfter ? elementsToAdd.map((e) => e.id) : undefined,
        };
      }, historyLabel, recordHistory);
    },

    updateElements: (updates, historyLabel = 'Update elements', recordHistory = true) => {
      if (updates.length === 0) return;
      commitPageMutation((page) => {
        const nextElements = { ...page.elements };
        const changedIds = new Set<string>();
        for (const upd of updates) {
          if (nextElements[upd.id]) {
            nextElements[upd.id] = bumpVersion(upd);
            changedIds.add(upd.id);
          }
        }
        const propagated = propagateConnectedArrows(
          { ...page, elements: nextElements },
          changedIds,
        );
        return { elements: propagated, elementOrder: page.elementOrder };
      }, historyLabel, recordHistory);
    },

    deleteElements: (ids, historyLabel = 'Delete elements', recordHistory = true) => {
      const idSet = new Set(ids);
      if (idSet.size === 0) return;
      commitPageMutation((page) => {
        const nextElements = { ...page.elements };
        for (const id of idSet) {
          const el = nextElements[id];
          if (el && !el.locked) {
            nextElements[id] = bumpVersion({ ...el, isDeleted: true });
          }
        }
        // Clear dangling bindings on surviving arrows
        for (const id of page.elementOrder) {
          const el = nextElements[id];
          if (!el || el.isDeleted) continue;
          if (
            el.type === 'arrow' ||
            el.type === 'connector' ||
            el.type === 'line' ||
            el.type === 'polyline'
          ) {
            let changed = false;
            const copy: LinearElement = { ...el };
            if (copy.startBinding && idSet.has(copy.startBinding.elementId)) {
              copy.startBinding = null;
              changed = true;
            }
            if (copy.endBinding && idSet.has(copy.endBinding.elementId)) {
              copy.endBinding = null;
              changed = true;
            }
            if (changed) nextElements[id] = bumpVersion(copy);
          }
        }
        const nextOrder = page.elementOrder.filter((id) => !nextElements[id]?.isDeleted);
        for (const id of idSet) {
          if (nextElements[id]?.isDeleted) delete nextElements[id];
        }
        return {
          elements: nextElements,
          elementOrder: nextOrder,
          selectedIds: get().selectedIds.filter((sid) => !idSet.has(sid)),
        };
      }, historyLabel, recordHistory);
    },

    setStyleDefaults: (patch) =>
      set((state) => ({
        styleDefaults: { ...state.styleDefaults, ...patch },
      })),

    applyStyleToSelection: (patch, historyLabel = 'Update style') => {
      set((state) => ({
        styleDefaults: { ...state.styleDefaults, ...patch },
      }));
      const selected = get().selectedIds;
      if (selected.length === 0) return;
      const page = getActivePageFromDoc(get().document);
      const updates: SketchElement[] = [];
      for (const id of selected) {
        const el = page.elements[id];
        if (!el || el.isDeleted || el.locked) continue;
        const next = structuredClone(el);
        if (patch.strokeColor !== undefined) next.strokeColor = patch.strokeColor;
        if (patch.fillColor !== undefined) next.fillColor = patch.fillColor;
        if (patch.fillStyle !== undefined) next.fillStyle = patch.fillStyle;
        if (patch.gradient !== undefined) next.gradient = structuredClone(patch.gradient);
        if (patch.strokeWidth !== undefined) next.strokeWidth = patch.strokeWidth;
        if (patch.strokeStyle !== undefined) next.strokeStyle = patch.strokeStyle;
        if (patch.roughness !== undefined) next.roughness = patch.roughness;
        if (patch.opacity !== undefined) next.opacity = patch.opacity;
        if (patch.cornerRadius !== undefined) next.cornerRadius = patch.cornerRadius;
        if (patch.shadow !== undefined) next.shadow = structuredClone(patch.shadow);
        if (next.type === 'text') {
          if (patch.fontFamily !== undefined) next.fontFamily = patch.fontFamily;
          if (patch.fontSize !== undefined) next.fontSize = patch.fontSize;
          if (patch.textAlign !== undefined) next.textAlign = patch.textAlign;
          if (patch.verticalAlign !== undefined) next.verticalAlign = patch.verticalAlign;
        }
        if (next.boundText) {
          if (patch.fontFamily !== undefined) next.boundText.fontFamily = patch.fontFamily;
          if (patch.fontSize !== undefined) next.boundText.fontSize = patch.fontSize;
          if (patch.textAlign !== undefined) next.boundText.textAlign = patch.textAlign;
          if (patch.verticalAlign !== undefined) next.boundText.verticalAlign = patch.verticalAlign;
          if (patch.strokeColor !== undefined) next.boundText.textColor = patch.strokeColor;
        }
        if (
          next.type === 'arrow' ||
          next.type === 'connector' ||
          next.type === 'line' ||
          next.type === 'polyline'
        ) {
          if (patch.startArrowhead !== undefined) next.startArrowhead = patch.startArrowhead;
          if (patch.endArrowhead !== undefined) next.endArrowhead = patch.endArrowhead;
          if (patch.routingMode !== undefined) next.routingMode = patch.routingMode;
        }
        if (next.type === 'polygon' && patch.polygonSides !== undefined) {
          next.sides = patch.polygonSides;
        }
        if (next.type === 'star') {
          if (patch.starPoints !== undefined) next.pointsCount = patch.starPoints;
          if (patch.starInnerRatio !== undefined) next.innerRadiusRatio = patch.starInnerRatio;
        }
        if (next.type === 'freehand') {
          if (patch.pencilPreset !== undefined) next.strokePreset = patch.pencilPreset;
          if (patch.penPreset !== undefined) next.strokePreset = patch.penPreset;
        }
        if (next.type === 'highlighter' && patch.highlighterPreset !== undefined) {
          next.strokePreset = patch.highlighterPreset;
        }
        updates.push(next);
      }
      if (updates.length > 0) {
        get().updateElements(updates, historyLabel);
      }
    },

    addAsset: (asset) =>
      set((state) => ({
        document: {
          ...state.document,
          assets: {
            ...state.document.assets,
            [asset.id]: asset,
          },
        },
      })),

    groupSelected: () => {
      const selected = get().selectedIds;
      if (selected.length < 2) return;
      const groupId = generateId();
      commitPageMutation((page) => {
        const nextElements = { ...page.elements };
        for (const id of selected) {
          const el = nextElements[id];
          if (el && !el.locked) {
            nextElements[id] = bumpVersion({
              ...el,
              groupIds: [...el.groupIds, groupId],
            });
          }
        }
        return { elements: nextElements, elementOrder: page.elementOrder };
      }, 'Group selection');
    },

    ungroupSelected: () => {
      const selected = get().selectedIds;
      if (selected.length === 0) return;
      commitPageMutation((page) => {
        const nextElements = { ...page.elements };
        const groupIdsToRemove = new Set<string>();
        for (const id of selected) {
          const el = nextElements[id];
          if (el && el.groupIds.length > 0) {
            groupIdsToRemove.add(el.groupIds[el.groupIds.length - 1]);
          }
        }
        if (groupIdsToRemove.size === 0) {
          return { elements: page.elements, elementOrder: page.elementOrder };
        }
        for (const id of selected) {
          const el = nextElements[id];
          if (el) {
            nextElements[id] = bumpVersion({
              ...el,
              groupIds: el.groupIds.filter((gid) => !groupIdsToRemove.has(gid)),
            });
          }
        }
        return { elements: nextElements, elementOrder: page.elementOrder };
      }, 'Ungroup selection');
    },

    toggleLockSelected: () => {
      const selected = get().selectedIds;
      if (selected.length === 0) return;
      commitPageMutation((page) => {
        const nextElements = { ...page.elements };
        const anyUnlocked = selected.some((id) => !nextElements[id]?.locked);
        for (const id of selected) {
          const el = nextElements[id];
          if (el) {
            nextElements[id] = bumpVersion({ ...el, locked: anyUnlocked });
          }
        }
        return { elements: nextElements, elementOrder: page.elementOrder };
      }, 'Toggle lock');
    },

    toggleElementVisibility: (id) => {
      commitPageMutation((page) => {
        const el = page.elements[id];
        if (!el) return { elements: page.elements, elementOrder: page.elementOrder };
        return {
          elements: {
            ...page.elements,
            [id]: bumpVersion({ ...el, visible: !el.visible }),
          },
          elementOrder: page.elementOrder,
          selectedIds: el.visible ? get().selectedIds.filter((sid) => sid !== id) : get().selectedIds,
        };
      }, 'Toggle layer visibility');
    },

    toggleElementLock: (id) => {
      commitPageMutation((page) => {
        const el = page.elements[id];
        if (!el) return { elements: page.elements, elementOrder: page.elementOrder };
        return {
          elements: {
            ...page.elements,
            [id]: bumpVersion({ ...el, locked: !el.locked }),
          },
          elementOrder: page.elementOrder,
        };
      }, 'Toggle layer lock');
    },

    renameElement: (id, name) => {
      commitPageMutation((page) => {
        const el = page.elements[id];
        if (!el) return { elements: page.elements, elementOrder: page.elementOrder };
        return {
          elements: {
            ...page.elements,
            [id]: bumpVersion({ ...el, name: name.trim() || undefined }),
          },
          elementOrder: page.elementOrder,
        };
      }, 'Rename layer');
    },

    reorderSelected: (direction) => {
      const selected = get().selectedIds;
      if (selected.length === 0) return;
      commitPageMutation(
        (page) => ({
          elements: page.elements,
          elementOrder: reorderElementIds(page.elementOrder, new Set(selected), direction),
        }),
        `Reorder (${direction})`,
      );
    },

    flipSelected: (axis) => {
      const selected = get().selectedIds;
      if (selected.length === 0) return;
      commitPageMutation((page) => {
        const targets = selected
          .map((id) => page.elements[id])
          .filter((el): el is SketchElement => Boolean(el && !el.locked));
        const bounds = getCombinedBounds(targets);
        const pivot = bounds ? { x: bounds.cx, y: bounds.cy } : undefined;
        const nextElements = { ...page.elements };
        for (const el of targets) {
          nextElements[el.id] = flipElement(el, axis, pivot);
        }
        return {
          elements: propagateConnectedArrows({ ...page, elements: nextElements }, new Set(selected)),
          elementOrder: page.elementOrder,
        };
      }, `Flip ${axis}`);
    },

    alignSelected: (kind) => {
      const selected = get().selectedIds;
      if (selected.length < 2) return;
      commitPageMutation((page) => {
        const targets = selected
          .map((id) => page.elements[id])
          .filter((el): el is SketchElement => Boolean(el));
        const aligned = alignElements(targets, kind);
        const nextElements = { ...page.elements };
        for (const el of aligned) nextElements[el.id] = el;
        return {
          elements: propagateConnectedArrows({ ...page, elements: nextElements }, new Set(selected)),
          elementOrder: page.elementOrder,
        };
      }, `Align ${kind}`);
    },

    distributeSelected: (axis) => {
      const selected = get().selectedIds;
      if (selected.length < 3) return;
      commitPageMutation((page) => {
        const targets = selected
          .map((id) => page.elements[id])
          .filter((el): el is SketchElement => Boolean(el));
        const distributed = distributeElements(targets, axis);
        const nextElements = { ...page.elements };
        for (const el of distributed) nextElements[el.id] = el;
        return {
          elements: propagateConnectedArrows({ ...page, elements: nextElements }, new Set(selected)),
          elementOrder: page.elementOrder,
        };
      }, `Distribute ${axis}`);
    },

    duplicateSelected: (offsetX = 24, offsetY = 24) => {
      const selected = get().selectedIds;
      if (selected.length === 0) return;
      commitPageMutation((page) => {
        const targets = page.elementOrder
          .filter((id) => selected.includes(id))
          .map((id) => page.elements[id])
          .filter((el): el is SketchElement => Boolean(el && !el.isDeleted));
        const { cloned } = cloneElementsWithNewIds(targets, page.id, offsetX, offsetY);
        const nextElements = { ...page.elements };
        const nextOrder = [...page.elementOrder];
        for (const el of cloned) {
          nextElements[el.id] = el;
          nextOrder.push(el.id);
        }
        return {
          elements: nextElements,
          elementOrder: nextOrder,
          selectedIds: cloned.map((c) => c.id),
        };
      }, 'Duplicate');
    },

    copySelected: () => {
      const { document, selectedIds } = get();
      if (selectedIds.length === 0) return;
      const page = getActivePageFromDoc(document);
      const copiedEls = page.elementOrder
        .filter((id) => selectedIds.includes(id))
        .map((id) => page.elements[id])
        .filter((el): el is SketchElement => Boolean(el && !el.isDeleted))
        .map((el) => structuredClone(el));
      const assets: Record<string, BinaryAsset> = {};
      for (const el of copiedEls) {
        if (el.type === 'image' && document.assets[el.assetId]) {
          assets[el.assetId] = structuredClone(document.assets[el.assetId]);
        }
      }
      set({ clipboard: { elements: copiedEls, assets } });
    },

    cutSelected: () => {
      const selected = get().selectedIds;
      if (selected.length === 0) return;
      get().copySelected();
      get().deleteElements(selected, 'Cut');
    },

    pasteClipboard: (offsetX = 24, offsetY = 24) => {
      const clip = get().clipboard;
      if (!clip || clip.elements.length === 0) return;
      set((state) => ({
        document: {
          ...state.document,
          assets: { ...state.document.assets, ...clip.assets },
        },
      }));
      commitPageMutation((page) => {
        const { cloned } = cloneElementsWithNewIds(clip.elements, page.id, offsetX, offsetY);
        const nextElements = { ...page.elements };
        const nextOrder = [...page.elementOrder];
        for (const el of cloned) {
          nextElements[el.id] = el;
          nextOrder.push(el.id);
        }
        return {
          elements: nextElements,
          elementOrder: nextOrder,
          selectedIds: cloned.map((c) => c.id),
        };
      }, 'Paste');
    },

    undo: () =>
      set((state) => {
        const page = getActivePageFromDoc(state.document);
        const pageHistory = state.historyByPage[page.id];
        if (!pageHistory) return state;
        const { nextState, entry } = undoHistory(pageHistory);
        if (!entry) return state;
        const updatedPage: SketchPage = {
          ...page,
          elements: structuredClone(entry.elements),
          elementOrder: [...entry.elementOrder],
        };
        const nextDoc: SketchForgeDocument = {
          ...state.document,
          updatedAt: Date.now(),
          pages: state.document.pages.map((p) => (p.id === page.id ? updatedPage : p)),
        };
        state.spatialIndex.rebuild(Object.values(updatedPage.elements));
        schedulePersist(nextDoc);
        return {
          document: nextDoc,
          selectedIds: entry.selectedIds.filter((id) => Boolean(updatedPage.elements[id])),
          editingElementId: null,
          historyByPage: { ...state.historyByPage, [page.id]: nextState },
          staticDirtyCounter: state.staticDirtyCounter + 1,
        };
      }),

    redo: () =>
      set((state) => {
        const page = getActivePageFromDoc(state.document);
        const pageHistory = state.historyByPage[page.id];
        if (!pageHistory) return state;
        const { nextState, entry } = redoHistory(pageHistory);
        if (!entry) return state;
        const updatedPage: SketchPage = {
          ...page,
          elements: structuredClone(entry.elements),
          elementOrder: [...entry.elementOrder],
        };
        const nextDoc: SketchForgeDocument = {
          ...state.document,
          updatedAt: Date.now(),
          pages: state.document.pages.map((p) => (p.id === page.id ? updatedPage : p)),
        };
        state.spatialIndex.rebuild(Object.values(updatedPage.elements));
        schedulePersist(nextDoc);
        return {
          document: nextDoc,
          selectedIds: entry.selectedIds.filter((id) => Boolean(updatedPage.elements[id])),
          editingElementId: null,
          historyByPage: { ...state.historyByPage, [page.id]: nextState },
          staticDirtyCounter: state.staticDirtyCounter + 1,
        };
      }),

    jumpToHistory: (index) =>
      set((state) => {
        const page = getActivePageFromDoc(state.document);
        const pageHistory = state.historyByPage[page.id];
        if (!pageHistory) return state;
        const { nextState, entry } = jumpToHistoryIndex(pageHistory, index);
        if (!entry) return state;
        const updatedPage: SketchPage = {
          ...page,
          elements: structuredClone(entry.elements),
          elementOrder: [...entry.elementOrder],
        };
        const nextDoc: SketchForgeDocument = {
          ...state.document,
          updatedAt: Date.now(),
          pages: state.document.pages.map((p) => (p.id === page.id ? updatedPage : p)),
        };
        state.spatialIndex.rebuild(Object.values(updatedPage.elements));
        schedulePersist(nextDoc);
        return {
          document: nextDoc,
          selectedIds: entry.selectedIds.filter((id) => Boolean(updatedPage.elements[id])),
          editingElementId: null,
          historyByPage: { ...state.historyByPage, [page.id]: nextState },
          staticDirtyCounter: state.staticDirtyCounter + 1,
        };
      }),

    addCommentThread: (elementId, x, y, authorName, authorColor, text, mentions = []) => {
      const threadId = generateId();
      set((state) => {
        const page = getActivePageFromDoc(state.document);
        const now = Date.now();
        const thread = {
          id: threadId,
          pageId: page.id,
          elementId,
          x,
          y,
          resolved: false,
          createdAt: now,
          replies: [
            {
              id: generateId(),
              authorId: authorName.toLowerCase().replace(/\s+/g, '-'),
              authorName,
              authorColor,
              text,
              mentions,
              createdAt: now,
            },
          ],
        };
        const nextDoc: SketchForgeDocument = {
          ...state.document,
          updatedAt: now,
          comments: [...state.document.comments, thread],
        };
        schedulePersist(nextDoc);
        return { document: nextDoc };
      });
      return threadId;
    },

    replyToComment: (threadId, authorName, authorColor, text, mentions = []) =>
      set((state) => {
        const now = Date.now();
        const nextComments = state.document.comments.map((t) =>
          t.id === threadId
            ? {
                ...t,
                replies: [
                  ...t.replies,
                  {
                    id: generateId(),
                    authorId: authorName.toLowerCase().replace(/\s+/g, '-'),
                    authorName,
                    authorColor,
                    text,
                    mentions,
                    createdAt: now,
                  },
                ],
              }
            : t,
        );
        const nextDoc = { ...state.document, updatedAt: now, comments: nextComments };
        schedulePersist(nextDoc);
        return { document: nextDoc };
      }),

    toggleResolveComment: (threadId) =>
      set((state) => {
        const nextComments = state.document.comments.map((t) =>
          t.id === threadId ? { ...t, resolved: !t.resolved } : t,
        );
        const nextDoc = { ...state.document, updatedAt: Date.now(), comments: nextComments };
        schedulePersist(nextDoc);
        return { document: nextDoc };
      }),

    createNamedSnapshot: (name, authorName = 'You') =>
      set((state) => {
        const page = getActivePageFromDoc(state.document);
        const snap = {
          id: generateId(),
          name: name.trim() || `Snapshot ${state.document.snapshots.length + 1}`,
          createdAt: Date.now(),
          authorName,
          pageId: page.id,
          elements: structuredClone(page.elements),
          elementOrder: [...page.elementOrder],
        };
        const nextDoc = {
          ...state.document,
          updatedAt: Date.now(),
          snapshots: [snap, ...state.document.snapshots],
        };
        schedulePersist(nextDoc);
        return { document: nextDoc };
      }),

    restoreSnapshot: (snapshotId) => {
      const snap = get().document.snapshots.find((s) => s.id === snapshotId);
      if (!snap) return;
      commitPageMutation(
        () => ({
          elements: structuredClone(snap.elements),
          elementOrder: [...snap.elementOrder],
          selectedIds: [],
        }),
        `Restore "${snap.name}"`,
        true,
      );
    },

    updateFramePresentation: (frameId, patch) =>
      set((state) => {
        const page = getActivePageFromDoc(state.document);
        const el = page.elements[frameId];
        if (!el || el.type !== 'frame') return state;
        const updated = bumpVersion({ ...el, ...patch });
        const updatedPage: SketchPage = {
          ...page,
          elements: { ...page.elements, [frameId]: updated },
        };
        const nextDoc = {
          ...state.document,
          updatedAt: Date.now(),
          pages: state.document.pages.map((p) => (p.id === page.id ? updatedPage : p)),
        };
        schedulePersist(nextDoc);
        return { document: nextDoc, staticDirtyCounter: state.staticDirtyCounter + 1 };
      }),

    applyRemotePageState: (pageId, elements, elementOrder, comments, snapshots) =>
      set((state) => {
        let targetExists = false;
        let nextPages = state.document.pages.map((p) => {
          if (p.id !== pageId) return p;
          targetExists = true;
          return { ...p, elements, elementOrder };
        });
        let nextActivePageId = state.document.activePageId;
        if (!targetExists) {
          // If local board only has a blank default page, adopt the remote page ID directly
          const first = nextPages[0];
          if (nextPages.length === 1 && first && first.elementOrder.length === 0) {
            nextPages = [{ ...first, id: pageId, elements, elementOrder }];
            nextActivePageId = pageId;
          } else {
            const newPage = createEmptyPage(`Shared Page`, pageId);
            newPage.elements = elements;
            newPage.elementOrder = elementOrder;
            nextPages = [...nextPages, newPage];
          }
        }
        const activePage =
          nextPages.find((p) => p.id === nextActivePageId) ?? nextPages[0];
        state.spatialIndex.rebuild(Object.values(activePage.elements));
        const nextDoc: SketchForgeDocument = {
          ...state.document,
          activePageId: nextActivePageId,
          updatedAt: Date.now(),
          pages: nextPages,
          comments: comments ?? state.document.comments,
          snapshots: snapshots ?? state.document.snapshots,
        };
        schedulePersist(nextDoc);
        return {
          document: nextDoc,
          staticDirtyCounter: state.staticDirtyCounter + 1,
        };
      }),
  };
});
