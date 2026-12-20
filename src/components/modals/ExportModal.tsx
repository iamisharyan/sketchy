import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  ClipboardCopy,
  Code,
  Download,
  FileCode2,
  FileImage,
  FileText,
  X,
} from 'lucide-react';
import { compressDocumentToToken } from '@/collab/crypto';
import { exportDocumentToMarkdown } from '@/core/export/exportMarkdown';
import { copySelectionAsPng, exportPageToPngBlob } from '@/core/export/exportPng';
import { exportPageToSvg } from '@/core/export/exportSvg';
import { exportToExcalidrawJson } from '@/core/serialization/excalidraw';
import { serializeDocument } from '@/core/serialization/sceneSchema';
import { pluginRegistry } from '@/plugins/PluginRegistry';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

function triggerDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ExportModal: React.FC = () => {
  const open = useAppStore((s) => s.exportModalOpen);
  const setOpen = useAppStore((s) => s.setExportModalOpen);
  const resolvedTheme = useAppStore((s) => s.resolvedTheme);
  const showToast = useAppStore((s) => s.showToast);

  const doc = useSceneStore((s) => s.document);
  const selectedIds = useSceneStore((s) => s.selectedIds);
  const activePage = doc.pages.find((p) => p.id === doc.activePageId) ?? doc.pages[0];

  const [scale, setScale] = useState<1 | 2 | 3 | 4>(2);
  const [transparent, setTransparent] = useState(false);
  const [selectionOnly, setSelectionOnly] = useState(false);
  const [pdfMode, setPdfMode] = useState<'pages' | 'frames'>('pages');

  const safeSlug = doc.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'sketchforge';
  const selIds = selectionOnly && selectedIds.length > 0 ? selectedIds : undefined;

  const embedCode = (() => {
    if (!open) return '';
    const token = compressDocumentToToken(doc);
    const src = `${window.location.origin}${window.location.pathname}?view=readonly&embed=1#scene=${token}`;
    return `<iframe src="${src}" width="800" height="520" style="border:1px solid #e2e8f0;border-radius:12px;" allowfullscreen loading="lazy"></iframe>`;
  })();

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs" />
        <Dialog.Content
          data-testid="export-modal"
          aria-describedby={undefined}
          className="sf-panel fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-5 text-xs"
        >
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="flex items-center gap-2 text-sm font-bold">
              <Download className="h-4 w-4 text-[var(--sf-accent)]" />
              Export &amp; Embed
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded p-1 hover:bg-[var(--sf-surface-muted)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="space-y-4">
            {/* Export Options */}
            <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[var(--sf-surface-muted)]/60 p-3">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={transparent}
                  onChange={(e) => setTransparent(e.target.checked)}
                />
                Transparent background
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  disabled={selectedIds.length === 0}
                  checked={selectionOnly && selectedIds.length > 0}
                  onChange={(e) => setSelectionOnly(e.target.checked)}
                />
                Selection only ({selectedIds.length})
              </label>
              <div className="flex items-center gap-1">
                <span>Scale:</span>
                {([1, 2, 3, 4] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setScale(sc)}
                    className={`rounded px-2 py-0.5 font-mono ${
                      scale === sc
                        ? 'bg-[var(--sf-accent)] text-white'
                        : 'bg-[var(--sf-surface-solid)] text-[var(--sf-text)]'
                    }`}
                  >
                    {sc}x
                  </button>
                ))}
              </div>
            </div>

            {/* Export Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="export-png-btn"
                onClick={async () => {
                  const blob = await exportPageToPngBlob(activePage, doc.assets, {
                    scale,
                    transparent,
                    selectionIds: selIds,
                    theme: resolvedTheme,
                  });
                  triggerDownload(`${safeSlug}.png`, blob);
                  showToast(`Exported ${scale}x PNG`);
                }}
                className="sf-btn flex items-center justify-center gap-2 rounded-xl bg-[var(--sf-accent)] py-2.5 font-semibold text-white hover:bg-[var(--sf-accent-hover)]"
              >
                <FileImage className="h-4 w-4" /> PNG ({scale}x)
              </button>

              <button
                type="button"
                data-testid="copy-png-btn"
                onClick={async () => {
                  await copySelectionAsPng(activePage, doc.assets, {
                    scale,
                    transparent,
                    selectionIds: selIds,
                    theme: resolvedTheme,
                  });
                  showToast('Copied PNG to clipboard');
                }}
                className="sf-btn flex items-center justify-center gap-2 rounded-xl border border-[var(--sf-border)] py-2.5 font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                <ClipboardCopy className="h-4 w-4" /> Copy as Image
              </button>

              <button
                type="button"
                data-testid="export-svg-btn"
                onClick={() => {
                  const svg = exportPageToSvg(activePage, doc.assets, {
                    transparent,
                    selectionIds: selIds,
                    theme: resolvedTheme,
                  });
                  triggerDownload(`${safeSlug}.svg`, new Blob([svg], { type: 'image/svg+xml' }));
                  showToast('Exported SVG');
                }}
                className="sf-btn flex items-center justify-center gap-2 rounded-xl border border-[var(--sf-border)] py-2.5 font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                <FileCode2 className="h-4 w-4" /> Export SVG
              </button>

              <button
                type="button"
                data-testid="export-md-btn"
                onClick={() => {
                  const md = exportDocumentToMarkdown(doc);
                  triggerDownload(`${safeSlug}.md`, new Blob([md], { type: 'text/markdown' }));
                  showToast('Exported Markdown / Mermaid');
                }}
                className="sf-btn flex items-center justify-center gap-2 rounded-xl border border-[var(--sf-border)] py-2.5 font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                <FileText className="h-4 w-4" /> Markdown + Mermaid
              </button>

              <button
                type="button"
                data-testid="export-json-btn"
                onClick={() => {
                  triggerDownload(
                    `${safeSlug}.sketchforge.json`,
                    new Blob([serializeDocument(doc)], { type: 'application/json' }),
                  );
                  showToast('Exported .sketchforge.json');
                }}
                className="sf-btn flex items-center justify-center gap-2 rounded-xl border border-[var(--sf-border)] py-2 font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                JSON (.sketchforge)
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerDownload(
                    `${safeSlug}.excalidraw`,
                    new Blob([exportToExcalidrawJson(doc)], { type: 'application/json' }),
                  );
                  showToast('Exported .excalidraw');
                }}
                className="sf-btn flex items-center justify-center gap-2 rounded-xl border border-[var(--sf-border)] py-2 font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                .excalidraw
              </button>

              {pluginRegistry.getExporters().map((exp) => (
                <button
                  key={exp.id}
                  type="button"
                  data-testid={`export-plugin-${exp.id}`}
                  onClick={() => {
                    const out = exp.exportDoc(doc);
                    triggerDownload(`${safeSlug}.${exp.extension}`, new Blob([out], { type: exp.mimeType }));
                    showToast(`Exported ${exp.label}`);
                  }}
                  className="sf-btn col-span-2 flex items-center justify-center gap-2 rounded-xl border border-[var(--sf-border)] py-2 font-medium hover:bg-[var(--sf-surface-muted)]"
                >
                  {exp.label}
                </button>
              ))}
            </div>

            {/* Multi-page PDF */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--sf-border)] p-3">
              <div>
                <div className="font-semibold">Multi-Page PDF</div>
                <select
                  aria-label="PDF export mode"
                  value={pdfMode}
                  onChange={(e) => setPdfMode(e.target.value as 'pages' | 'frames')}
                  className="mt-1 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2 py-1 text-[11px]"
                >
                  <option value="pages">All Document Pages ({doc.pages.length})</option>
                  <option value="frames">Frames as Slides</option>
                </select>
              </div>
              <button
                type="button"
                data-testid="export-pdf-btn"
                onClick={async () => {
                  const { exportDocumentToPdf } = await import('@/core/export/exportPdf');
                  const blob = exportDocumentToPdf(doc, { mode: pdfMode, theme: resolvedTheme });
                  triggerDownload(`${safeSlug}.pdf`, blob);
                  showToast('Exported multi-page PDF');
                }}
                className="sf-btn rounded-xl bg-[var(--sf-accent)] px-4 py-2 font-semibold text-white hover:bg-[var(--sf-accent-hover)]"
              >
                Export PDF
              </button>
            </div>

            {/* Embed Snippet */}
            <div className="space-y-1.5 rounded-xl border border-[var(--sf-border)] p-3">
              <div className="flex items-center justify-between font-semibold">
                <span className="flex items-center gap-1.5">
                  <Code className="h-3.5 w-3.5 text-[var(--sf-accent)]" /> Website Embed Code
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(embedCode);
                    showToast('Copied iframe embed HTML');
                  }}
                  className="text-[11px] text-[var(--sf-accent)] hover:underline"
                >
                  Copy HTML
                </button>
              </div>
              <textarea
                readOnly
                rows={3}
                value={embedCode}
                className="w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-muted)] p-2 font-mono text-[10px]"
              />
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
