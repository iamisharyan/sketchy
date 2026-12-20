import type { ImageElement, Point, SketchElement, TextElement } from '@/types/elements';
import type { BinaryAsset } from '@/types/scene';
import type { StyleDefaults } from '@/types/tools';
import { cloneElementsWithNewIds, createBaseElementProps } from '@/core/geometry/elementOps';
import { generateId } from '@/core/geometry/math';
import { isExcalidrawJson, importExcalidrawDocument } from './excalidraw';

export interface ParsedPastePayload {
  elements: SketchElement[];
  assets: Record<string, BinaryAsset>;
}

export async function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve({ width: 320, height: 240 });
      return;
    }
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 320, height: img.naturalHeight || 240 });
    img.onerror = () => resolve({ width: 320, height: 240 });
    img.src = dataUrl;
  });
}

export async function createImageElementFromBlob(
  blob: Blob,
  pageId: string,
  style: StyleDefaults,
  centerWorld: Point,
): Promise<{ element: ImageElement; asset: BinaryAsset }> {
  const dataUrl = await readFileAsDataUrl(blob);
  const dims = await getImageDimensions(dataUrl);
  const maxInitial = 480;
  const scale = Math.min(1, maxInitial / Math.max(dims.width, dims.height, 1));
  const w = Math.round(dims.width * scale);
  const h = Math.round(dims.height * scale);
  const assetId = generateId();
  const asset: BinaryAsset = {
    id: assetId,
    mimeType: blob.type || 'image/png',
    dataUrl,
    width: dims.width,
    height: dims.height,
    createdAt: Date.now(),
  };
  const element: ImageElement = {
    ...createBaseElementProps(pageId, style, {
      x: centerWorld.x - w / 2,
      y: centerWorld.y - h / 2,
      width: w,
      height: h,
      fillColor: 'transparent',
      fillStyle: 'none',
      strokeColor: 'transparent',
      roughness: 0,
    }),
    type: 'image',
    assetId,
    naturalWidth: dims.width,
    naturalHeight: dims.height,
    maskShape: style.cornerRadius > 0 ? 'rounded' : 'none',
  };
  return { element, asset };
}

export function parseExternalTextToElements(
  text: string,
  pageId: string,
  style: StyleDefaults,
  centerWorld: Point,
): ParsedPastePayload | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Check if SketchForge internal clipboard JSON or Excalidraw JSON
  if (trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        if (obj.type === 'sketchforge-clipboard' && Array.isArray(obj.elements)) {
          const rawEls = obj.elements as SketchElement[];
          const { cloned } = cloneElementsWithNewIds(rawEls, pageId, 24, 24);
          return {
            elements: cloned,
            assets: (obj.assets as Record<string, BinaryAsset>) ?? {},
          };
        }
        if (isExcalidrawJson(parsed)) {
          const doc = importExcalidrawDocument(parsed);
          const p = doc.pages[0];
          const els = p.elementOrder.map((id) => p.elements[id]).filter(Boolean);
          const { cloned } = cloneElementsWithNewIds(els, pageId, 0, 0);
          return { elements: cloned, assets: doc.assets };
        }
      }
    } catch {
      // Fall through to plain text
    }
  }

  // Plain text from another app
  const lines = trimmed.split('\n');
  const longestLine = Math.max(...lines.map((l) => l.length), 8);
  const w = Math.min(520, Math.max(160, longestLine * (style.fontSize * 0.58) + 24));
  const h = Math.max(40, lines.length * style.fontSize * 1.35 + 16);
  const el: TextElement = {
    ...createBaseElementProps(pageId, style, {
      x: centerWorld.x - w / 2,
      y: centerWorld.y - h / 2,
      width: w,
      height: h,
      fillColor: 'transparent',
      fillStyle: 'none',
    }),
    type: 'text',
    text: trimmed,
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    textAlign: 'left',
    verticalAlign: 'top',
    lineHeight: 1.3,
    autoResize: true,
    direction: 'auto',
  };
  return { elements: [el], assets: {} };
}
