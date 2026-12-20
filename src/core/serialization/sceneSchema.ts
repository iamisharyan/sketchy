import type { SketchElement } from '@/types/elements';
import type { SketchForgeDocument, SketchPage } from '@/types/scene';
import { generateId } from '@/core/geometry/math';

export const CURRENT_SCENE_VERSION = 1;

export function createEmptyPage(name = 'Page 1', id = generateId()): SketchPage {
  return {
    id,
    name,
    backgroundColor: '#ffffff',
    grid: {
      enabled: true,
      type: 'dots',
      size: 20,
      snap: false,
    },
    viewport: {
      x: 0,
      y: 0,
      zoom: 1,
    },
    elements: {},
    elementOrder: [],
  };
}

export function createEmptyDocument(name = 'Untitled Board', id = generateId()): SketchForgeDocument {
  const firstPage = createEmptyPage('Page 1');
  const now = Date.now();
  return {
    type: 'sketchforge',
    version: CURRENT_SCENE_VERSION,
    id,
    name,
    createdAt: now,
    updatedAt: now,
    activePageId: firstPage.id,
    pages: [firstPage],
    assets: {},
    comments: [],
    snapshots: [],
  };
}

export function cloneDocument(doc: SketchForgeDocument): SketchForgeDocument {
  return structuredClone(doc);
}

export function serializeDocument(doc: SketchForgeDocument): string {
  return JSON.stringify(doc, null, 2);
}

export function validateSketchElement(el: unknown): el is SketchElement {
  if (!el || typeof el !== 'object') return false;
  const candidate = el as Partial<SketchElement>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.type === 'string' &&
    typeof candidate.x === 'number' &&
    typeof candidate.y === 'number'
  );
}
