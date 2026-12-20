import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ImageElement, Point } from '@/types/elements';
import type { BinaryAsset } from '@/types/scene';
import type { StyleDefaults } from '@/types/tools';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { generateId } from '@/core/geometry/math';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfRenderedPage {
  pageNumber: number;
  width: number;
  height: number;
  dataUrl: string;
}

export async function renderPdfPages(
  file: File,
  pageNumbers?: number[],
  scale = 1.6,
): Promise<{ totalPages: number; rendered: PdfRenderedPage[] }> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const totalPages = pdf.numPages;
  const targets =
    pageNumbers && pageNumbers.length > 0
      ? pageNumbers.filter((n) => n >= 1 && n <= totalPages)
      : Array.from({ length: Math.min(totalPages, 10) }, (_, i) => i + 1);

  const rendered: PdfRenderedPage[] = [];
  for (const num of targets) {
    const page = await pdf.getPage(num);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    rendered.push({
      pageNumber: num,
      width: canvas.width,
      height: canvas.height,
      dataUrl: canvas.toDataURL('image/png'),
    });
  }

  return { totalPages, rendered };
}

export function createImageElementFromPdfPage(
  rendered: PdfRenderedPage,
  pageId: string,
  style: StyleDefaults,
  origin: Point,
  titlePrefix = 'PDF Page',
): { element: ImageElement; asset: BinaryAsset } {
  const assetId = generateId();
  const displayW = Math.min(520, rendered.width);
  const displayH = Math.round((displayW / Math.max(1, rendered.width)) * rendered.height);
  const asset: BinaryAsset = {
    id: assetId,
    mimeType: 'image/png',
    dataUrl: rendered.dataUrl,
    width: rendered.width,
    height: rendered.height,
    createdAt: Date.now(),
  };
  const element: ImageElement = {
    ...createBaseElementProps(pageId, style, {
      x: origin.x,
      y: origin.y,
      width: displayW,
      height: displayH,
      fillColor: 'transparent',
      fillStyle: 'none',
      strokeColor: '#cbd5e1',
      strokeWidth: 1,
      roughness: 0,
      name: `${titlePrefix} ${rendered.pageNumber}`,
    }),
    type: 'image',
    assetId,
    naturalWidth: rendered.width,
    naturalHeight: rendered.height,
    maskShape: 'rounded',
    cornerRadius: 6,
  };
  return { element, asset };
}
