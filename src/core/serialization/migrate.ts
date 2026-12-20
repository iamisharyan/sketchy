import type { SketchForgeDocument } from '@/types/scene';
import {
  CURRENT_SCENE_VERSION,
  createEmptyDocument,
  createEmptyPage,
  validateSketchElement,
} from './sceneSchema';

export function migrateDocument(raw: unknown): SketchForgeDocument {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid SketchForge document: expected JSON object');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.type !== 'sketchforge') {
    throw new Error('Invalid SketchForge document: unexpected type');
  }

  const version = typeof obj.version === 'number' ? obj.version : 1;
  const fallback = createEmptyDocument(typeof obj.name === 'string' ? obj.name : 'Imported Board');

  const rawPages = Array.isArray(obj.pages) ? obj.pages : [];
  const pages = rawPages
    .map((rawPage, idx) => {
      if (!rawPage || typeof rawPage !== 'object') return null;
      const p = rawPage as Record<string, unknown>;
      const page = createEmptyPage(
        typeof p.name === 'string' ? p.name : `Page ${idx + 1}`,
        typeof p.id === 'string' ? p.id : undefined,
      );
      if (typeof p.backgroundColor === 'string') page.backgroundColor = p.backgroundColor;
      if (p.grid && typeof p.grid === 'object') {
        const g = p.grid as Record<string, unknown>;
        page.grid = {
          enabled: typeof g.enabled === 'boolean' ? g.enabled : true,
          type: g.type === 'lines' ? 'lines' : 'dots',
          size: typeof g.size === 'number' && g.size > 2 ? g.size : 20,
          snap: typeof g.snap === 'boolean' ? g.snap : false,
        };
      }
      if (p.viewport && typeof p.viewport === 'object') {
        const v = p.viewport as Record<string, unknown>;
        page.viewport = {
          x: typeof v.x === 'number' ? v.x : 0,
          y: typeof v.y === 'number' ? v.y : 0,
          zoom: typeof v.zoom === 'number' && v.zoom > 0 ? v.zoom : 1,
        };
      }
      if (p.elements && typeof p.elements === 'object') {
        const rawEls = p.elements as Record<string, unknown>;
        for (const [id, el] of Object.entries(rawEls)) {
          if (validateSketchElement(el)) {
            page.elements[id] = {
              ...el,
              pageId: page.id,
              visible: el.visible ?? true,
              locked: el.locked ?? false,
              isDeleted: el.isDeleted ?? false,
              groupIds: Array.isArray(el.groupIds) ? el.groupIds : [],
              frameId: el.frameId ?? null,
            };
          }
        }
      }
      if (Array.isArray(p.elementOrder)) {
        page.elementOrder = p.elementOrder.filter(
          (id): id is string => typeof id === 'string' && Boolean(page.elements[id]),
        );
      } else {
        page.elementOrder = Object.keys(page.elements);
      }
      // Ensure every element exists in elementOrder
      for (const id of Object.keys(page.elements)) {
        if (!page.elementOrder.includes(id)) {
          page.elementOrder.push(id);
        }
      }
      return page;
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  if (pages.length === 0) {
    pages.push(fallback.pages[0]);
  }

  const activePageId =
    typeof obj.activePageId === 'string' && pages.some((p) => p.id === obj.activePageId)
      ? obj.activePageId
      : pages[0].id;

  const doc: SketchForgeDocument = {
    type: 'sketchforge',
    version: Math.max(version, CURRENT_SCENE_VERSION),
    id: typeof obj.id === 'string' ? obj.id : fallback.id,
    name: typeof obj.name === 'string' ? obj.name : fallback.name,
    createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : fallback.createdAt,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
    activePageId,
    pages,
    assets:
      obj.assets && typeof obj.assets === 'object'
        ? (obj.assets as SketchForgeDocument['assets'])
        : {},
    comments: Array.isArray(obj.comments)
      ? (obj.comments as SketchForgeDocument['comments'])
      : [],
    snapshots: Array.isArray(obj.snapshots)
      ? (obj.snapshots as SketchForgeDocument['snapshots'])
      : [],
  };

  return doc;
}

export function parseDocumentJson(jsonString: string): SketchForgeDocument {
  const parsed: unknown = JSON.parse(jsonString);
  return migrateDocument(parsed);
}
