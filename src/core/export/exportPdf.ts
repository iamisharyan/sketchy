import { jsPDF } from 'jspdf';
import type { FrameElement, SketchElement } from '@/types/elements';
import type { SketchForgeDocument, SketchPage } from '@/types/scene';
import { renderPageToCanvas } from './exportPng';

export function exportDocumentToPdf(
  doc: SketchForgeDocument,
  options: { mode?: 'pages' | 'frames'; theme?: 'light' | 'dark' } = {},
): Blob {
  const mode = options.mode ?? 'pages';
  const theme = options.theme ?? 'light';
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: 'a4' });
  let firstPage = true;

  const addCanvasPage = (canvas: HTMLCanvasElement) => {
    const w = canvas.width;
    const h = canvas.height;
    const orient = w >= h ? 'landscape' : 'portrait';
    if (!firstPage) {
      pdf.addPage([w, h], orient);
    } else {
      pdf.deletePage(1);
      pdf.addPage([w, h], orient);
      firstPage = false;
    }
    const imgData = canvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', 0, 0, w, h, undefined, 'FAST');
  };

  if (mode === 'frames') {
    for (const page of doc.pages) {
      const frames = page.elementOrder
        .map((id) => page.elements[id])
        .filter((el): el is FrameElement => Boolean(el && !el.isDeleted && el.type === 'frame'));
      if (frames.length === 0) {
        addCanvasPage(renderPageToCanvas(page, doc.assets, { scale: 2, theme }));
        continue;
      }
      for (const frame of frames) {
        const insideIds = page.elementOrder.filter((id) => {
          const el = page.elements[id];
          if (!el || el.isDeleted) return false;
          if (el.id === frame.id) return true;
          const cx = el.x + el.width / 2;
          const cy = el.y + el.height / 2;
          return cx >= frame.x && cx <= frame.x + frame.width && cy >= frame.y && cy <= frame.y + frame.height;
        });
        const framePage: SketchPage = {
          ...page,
          elementOrder: insideIds,
        };
        addCanvasPage(
          renderPageToCanvas(framePage, doc.assets, { scale: 2, theme, padding: 16 }),
        );
      }
    }
  } else {
    for (const page of doc.pages) {
      const activeIds = page.elementOrder.filter((id) => {
        const el: SketchElement | undefined = page.elements[id];
        return Boolean(el && !el.isDeleted && el.visible);
      });
      const cleanPage: SketchPage = { ...page, elementOrder: activeIds };
      addCanvasPage(renderPageToCanvas(cleanPage, doc.assets, { scale: 2, theme }));
    }
  }

  return pdf.output('blob');
}
