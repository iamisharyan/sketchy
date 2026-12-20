import React, { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Slider from '@radix-ui/react-slider';
import { FileUp, Scissors, Sparkles, Wand2, X } from 'lucide-react';
import type { ImageElement, ImageFilters, ImageMaskShape } from '@/types/elements';
import { generateId } from '@/core/geometry/math';
import { removeImageBackground } from '@/core/media/imageTools';
import { getImageDimensions, readFileAsDataUrl } from '@/core/serialization/clipboard';
import { createImageElementFromPdfPage, renderPdfPages, type PdfRenderedPage } from '@/core/serialization/pdfImport';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

const MASKS: { id: ImageMaskShape; label: string }[] = [
  { id: 'none', label: 'Original' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'star', label: 'Star' },
  { id: 'hexagon', label: 'Hexagon' },
];

const DEFAULT_FILTERS: ImageFilters = {
  grayscale: 0,
  sepia: 0,
  brightness: 100,
  contrast: 100,
  blur: 0,
  invert: 0,
};

export const ImageEditModal: React.FC = () => {
  const elementId = useAppStore((s) => s.imageEditElementId);
  const setElementId = useAppStore((s) => s.setImageEditElementId);
  const showToast = useAppStore((s) => s.showToast);

  const doc = useSceneStore((s) => s.document);
  const updateElements = useSceneStore((s) => s.updateElements);
  const addAsset = useSceneStore((s) => s.addAsset);
  const activePage = doc.pages.find((p) => p.id === doc.activePageId) ?? doc.pages[0];
  const el =
    elementId && activePage.elements[elementId]?.type === 'image'
      ? (activePage.elements[elementId] as ImageElement)
      : null;

  const [busyBg, setBusyBg] = useState(false);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  if (!el) return null;
  const asset = doc.assets[el.assetId];
  const filters = el.filters ?? DEFAULT_FILTERS;
  const crop = el.crop ?? { x: 0, y: 0, width: el.naturalWidth, height: el.naturalHeight };

  const updateFilter = (key: keyof ImageFilters, val: number) => {
    updateElements(
      [{ ...el, filters: { ...filters, [key]: val } }],
      'Update image filter',
    );
  };

  const handleRemoveBg = async () => {
    if (!asset) return;
    setBusyBg(true);
    try {
      const cleanedDataUrl = await removeImageBackground(asset.dataUrl, 38);
      const newAssetId = generateId();
      addAsset({
        id: newAssetId,
        mimeType: 'image/png',
        dataUrl: cleanedDataUrl,
        width: asset.width,
        height: asset.height,
        createdAt: Date.now(),
      });
      updateElements([{ ...el, assetId: newAssetId }], 'Remove image background');
      showToast('Background removed locally in Web Worker');
    } catch {
      showToast('Could not process image background');
    } finally {
      setBusyBg(false);
    }
  };

  return (
    <Dialog.Root open={Boolean(el)} onOpenChange={(o) => !o && setElementId(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs" />
        <Dialog.Content
          aria-describedby={undefined}
          className="sf-panel fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-5 text-xs"
        >
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="flex items-center gap-2 text-sm font-bold">
              <Wand2 className="h-4 w-4 text-[var(--sf-accent)]" />
              Image Studio
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded p-1 hover:bg-[var(--sf-surface-muted)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="space-y-4">
            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => replaceInputRef.current?.click()}
                className="sf-btn flex items-center gap-1.5 rounded-xl border border-[var(--sf-border)] px-3 py-1.5 font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                <FileUp className="h-3.5 w-3.5" />
                Replace Image
              </button>
              <button
                type="button"
                disabled={busyBg}
                onClick={handleRemoveBg}
                className="sf-btn flex items-center gap-1.5 rounded-xl bg-[var(--sf-accent)] px-3 py-1.5 font-semibold text-white hover:bg-[var(--sf-accent-hover)] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {busyBg ? 'Removing Background...' : 'Remove Background'}
              </button>
            </div>

            {/* Mask Shape */}
            <div>
              <div className="mb-1.5 font-semibold text-[var(--sf-text-muted)]">Mask to Shape</div>
              <div className="grid grid-cols-3 gap-1.5">
                {MASKS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateElements([{ ...el, maskShape: m.id }], `Mask ${m.label}`)}
                    className={`rounded-xl border py-1.5 font-medium ${
                      el.maskShape === m.id
                        ? 'border-[var(--sf-accent)] bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                        : 'border-[var(--sf-border)] hover:bg-[var(--sf-surface-muted)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Crop Region */}
            <div>
              <div className="mb-1.5 flex items-center justify-between font-semibold text-[var(--sf-text-muted)]">
                <span className="flex items-center gap-1">
                  <Scissors className="h-3.5 w-3.5" /> Crop (Source Pixels)
                </span>
                <button
                  type="button"
                  onClick={() => updateElements([{ ...el, crop: undefined }], 'Reset crop')}
                  className="text-[11px] text-[var(--sf-accent)] hover:underline"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(['x', 'y', 'width', 'height'] as const).map((field) => (
                  <label key={field} className="space-y-1">
                    <span className="block text-[10px] uppercase text-[var(--sf-text-muted)]">{field}</span>
                    <input
                      type="number"
                      value={Math.round(crop[field])}
                      onChange={(e) => {
                        const v = Math.max(field === 'width' || field === 'height' ? 10 : 0, Number(e.target.value) || 0);
                        updateElements([{ ...el, crop: { ...crop, [field]: v } }], 'Crop image');
                      }}
                      className="w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2 py-1"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Filters */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between font-semibold text-[var(--sf-text-muted)]">
                <span>Filters</span>
                <button
                  type="button"
                  onClick={() => updateElements([{ ...el, filters: undefined }], 'Reset filters')}
                  className="text-[11px] text-[var(--sf-accent)] hover:underline"
                >
                  Reset Filters
                </button>
              </div>
              {(
                [
                  ['brightness', 'Brightness', 20, 200, '%'],
                  ['contrast', 'Contrast', 20, 200, '%'],
                  ['grayscale', 'Grayscale', 0, 100, '%'],
                  ['sepia', 'Sepia', 0, 100, '%'],
                  ['blur', 'Blur', 0, 16, 'px'],
                  ['invert', 'Invert', 0, 100, '%'],
                ] as const
              ).map(([key, label, min, max, unit]) => (
                <div key={key}>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span>{label}</span>
                    <span className="font-mono">
                      {filters[key]}
                      {unit}
                    </span>
                  </div>
                  <Slider.Root
                    value={[filters[key]]}
                    min={min}
                    max={max}
                    step={1}
                    onValueChange={([v]) => updateFilter(key, v)}
                    className="relative flex h-4 w-full touch-none items-center select-none"
                  >
                    <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--sf-surface-muted)]">
                      <Slider.Range className="absolute h-full rounded-full bg-[var(--sf-accent)]" />
                    </Slider.Track>
                    <Slider.Thumb className="block h-3.5 w-3.5 rounded-full border border-[var(--sf-accent)] bg-white shadow" />
                  </Slider.Root>
                </div>
              ))}
            </div>
          </div>

          <input
            ref={replaceInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const dataUrl = await readFileAsDataUrl(file);
              const dims = await getImageDimensions(dataUrl);
              const newAssetId = generateId();
              addAsset({
                id: newAssetId,
                mimeType: file.type || 'image/png',
                dataUrl,
                width: dims.width,
                height: dims.height,
                createdAt: Date.now(),
              });
              updateElements(
                [{ ...el, assetId: newAssetId, naturalWidth: dims.width, naturalHeight: dims.height, crop: undefined }],
                'Replace image',
              );
              e.target.value = '';
              showToast('Image replaced');
            }}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export const PdfImportModal: React.FC = () => {
  const open = useAppStore((s) => s.pdfImportOpen);
  const setOpen = useAppStore((s) => s.setPdfImportOpen);
  const showToast = useAppStore((s) => s.showToast);
  const [pages, setPages] = useState<PdfRenderedPage[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [selectedPageNums, setSelectedPageNums] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const res = await renderPdfPages(file);
      setTotalPages(res.totalPages);
      setPages(res.rendered);
      setSelectedPageNums(new Set(res.rendered.map((p) => p.pageNumber)));
    } catch {
      showToast('Failed to parse PDF file');
    } finally {
      setLoading(false);
    }
  };

  const insertSelected = () => {
    const scene = useSceneStore.getState();
    const activePage = scene.getActivePage();
    const vp = activePage.viewport;
    const baseX = (window.innerWidth / 2 - vp.x) / vp.zoom - 260;
    const baseY = (window.innerHeight / 2 - vp.y) / vp.zoom - 180;

    const toInsert = pages.filter((p) => selectedPageNums.has(p.pageNumber));
    const els = toInsert.map((p, idx) => {
      const { element, asset } = createImageElementFromPdfPage(p, activePage.id, scene.styleDefaults, {
        x: baseX + idx * 540,
        y: baseY,
      });
      scene.addAsset(asset);
      return element;
    });
    if (els.length > 0) {
      scene.addElements(els, `Import ${els.length} PDF page(s)`, true);
      showToast(`Imported ${els.length} PDF page(s)`);
    }
    setOpen(false);
    setPages([]);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs" />
        <Dialog.Content
          aria-describedby={undefined}
          className="sf-panel fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[92vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-5 text-xs"
        >
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="text-sm font-bold">Import PDF Pages</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded p-1 hover:bg-[var(--sf-surface-muted)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFile}
            className="mb-4 block w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-2"
          />

          {loading && <div className="py-6 text-center text-[var(--sf-text-muted)]">Rendering PDF pages...</div>}

          {pages.length > 0 && (
            <>
              <div className="mb-2 text-[var(--sf-text-muted)]">
                Showing {pages.length} of {totalPages} page(s). Select pages to place on canvas:
              </div>
              <div className="mb-4 grid grid-cols-3 gap-3">
                {pages.map((p) => {
                  const checked = selectedPageNums.has(p.pageNumber);
                  return (
                    <button
                      key={p.pageNumber}
                      type="button"
                      onClick={() => {
                        const next = new Set(selectedPageNums);
                        if (checked) next.delete(p.pageNumber);
                        else next.add(p.pageNumber);
                        setSelectedPageNums(next);
                      }}
                      className={`overflow-hidden rounded-xl border p-1.5 text-left ${
                        checked ? 'border-[var(--sf-accent)] ring-2 ring-[var(--sf-accent)]/30' : 'border-[var(--sf-border)]'
                      }`}
                    >
                      <img src={p.dataUrl} alt={`Page ${p.pageNumber}`} className="mb-1 h-28 w-full rounded object-contain bg-white" />
                      <div className="text-center font-medium">Page {p.pageNumber}</div>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={insertSelected}
                  className="sf-btn rounded-xl bg-[var(--sf-accent)] px-4 py-2 font-semibold text-white hover:bg-[var(--sf-accent-hover)]"
                >
                  Insert Selected ({selectedPageNums.size})
                </button>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
