import type { SketchElement } from '@/types/elements';
import type { BinaryAsset, SketchPage } from '@/types/scene';
import { getCombinedBounds } from '@/core/geometry/bounds';
import { renderElement } from '@/engine/renderers/shapeRenderer';

export interface PngExportOptions {
  scale?: 1 | 2 | 3 | 4;
  transparent?: boolean;
  selectionIds?: string[];
  theme?: 'light' | 'dark';
  padding?: number;
}

export function renderPageToCanvas(
  page: SketchPage,
  assets: Record<string, BinaryAsset>,
  options: PngExportOptions = {},
): HTMLCanvasElement {
  const scale = options.scale ?? 2;
  const pad = options.padding ?? 32;
  const theme = options.theme ?? 'light';
  const selSet = options.selectionIds && options.selectionIds.length > 0 ? new Set(options.selectionIds) : null;

  const elements = page.elementOrder
    .map((id) => page.elements[id])
    .filter((el): el is SketchElement => Boolean(el && !el.isDeleted && el.visible && (!selSet || selSet.has(el.id))));

  const bounds = getCombinedBounds(elements) ?? {
    minX: 0,
    minY: 0,
    maxX: 800,
    maxY: 600,
    width: 800,
    height: 600,
    cx: 400,
    cy: 300,
  };

  const w = Math.max(100, Math.ceil(bounds.width + pad * 2));
  const h = Math.max(100, Math.ceil(bounds.height + pad * 2));

  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(w * scale);
  canvas.height = Math.floor(h * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  if (!options.transparent) {
    ctx.fillStyle =
      theme === 'dark' && page.backgroundColor === '#ffffff' ? '#0f172a' : page.backgroundColor;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.translate(pad - bounds.minX, pad - bounds.minY);
  for (const el of elements) {
    renderElement(ctx, el, { assets, theme, elements: page.elements });
  }

  return canvas;
}

export async function exportPageToPngBlob(
  page: SketchPage,
  assets: Record<string, BinaryAsset>,
  options: PngExportOptions = {},
): Promise<Blob> {
  const canvas = renderPageToCanvas(page, assets, options);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG'));
    }, 'image/png');
  });
}

export async function copySelectionAsPng(
  page: SketchPage,
  assets: Record<string, BinaryAsset>,
  options: PngExportOptions = {},
): Promise<void> {
  const blob = await exportPageToPngBlob(page, assets, options);
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  }
}
