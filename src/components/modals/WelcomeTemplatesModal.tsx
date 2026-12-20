import React, { useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Compass,
  FolderOpen,
  LayoutTemplate,
  Plus,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { BOARD_TEMPLATES } from '@/core/templates/templates';
import { importExcalidrawDocument, isExcalidrawJson } from '@/core/serialization/excalidraw';
import { migrateDocument } from '@/core/serialization/migrate';
import { getTranslations } from '@/i18n';
import { saveBoardToDb } from '@/persistence/indexedDb';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export const WelcomeTemplatesModal: React.FC = () => {
  const open = useAppStore((s) => s.welcomeModalOpen);
  const setOpen = useAppStore((s) => s.setWelcomeModalOpen);
  const setDashboardOpen = useAppStore((s) => s.setDashboardOpen);
  const startTour = useAppStore((s) => s.startTour);
  const language = useAppStore((s) => s.language);
  const showToast = useAppStore((s) => s.showToast);

  const loadDocument = useSceneStore((s) => s.loadDocument);
  const zoomToFit = useSceneStore((s) => s.zoomToFit);

  const t = getTranslations(language);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const fileRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(BOARD_TEMPLATES.map((tpl) => tpl.category)))],
    [],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BOARD_TEMPLATES.filter((tpl) => {
      if (category !== 'All' && tpl.category !== category) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const applyTemplate = async (id: string) => {
    const tpl = BOARD_TEMPLATES.find((item) => item.id === id);
    if (!tpl) return;
    const doc = tpl.build();
    loadDocument(doc);
    await saveBoardToDb(doc);
    zoomToFit(window.innerWidth, window.innerHeight);
    setOpen(false);
    showToast(`Created "${tpl.name}"`);
  };

  const handleBlankBoard = async () => {
    const { createEmptyDocument } = await import('@/core/serialization/sceneSchema');
    const doc = createEmptyDocument('Untitled Board');
    loadDocument(doc);
    await saveBoardToDb(doc);
    setOpen(false);
    showToast(t.blankBoard);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const doc = isExcalidrawJson(parsed)
        ? importExcalidrawDocument(parsed, file.name.replace(/\.excalidraw$/i, ''))
        : migrateDocument(parsed);
      loadDocument(doc);
      await saveBoardToDb(doc);
      zoomToFit(window.innerWidth, window.innerHeight);
      setOpen(false);
      showToast(`Imported ${doc.name}`);
    } catch (err) {
      showToast(`Import failed: ${err instanceof Error ? err.message : 'Invalid file'}`);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs" />
        <Dialog.Content
          data-testid="welcome-templates-modal"
          aria-describedby={undefined}
          className="sf-panel sf-animate fixed top-1/2 left-1/2 z-50 flex max-h-[88vh] w-[94vw] max-w-4xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl text-xs"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sf-border)] px-6 py-4">
            <div>
              <Dialog.Title className="flex items-center gap-2 text-base font-bold">
                <Sparkles className="h-4 w-4 text-[var(--sf-accent)]" />
                {t.welcomeTitle}
              </Dialog.Title>
              <p className="mt-0.5 text-xs text-[var(--sf-text-muted)]">{t.welcomeSubtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="btn-start-tour"
                onClick={() => startTour()}
                className="sf-btn flex items-center gap-1.5 rounded-lg border border-[var(--sf-border)] px-3 py-1.5 font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                <Compass className="h-3.5 w-3.5 text-[var(--sf-accent)]" />
                {t.startTour}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setDashboardOpen(true);
                }}
                className="sf-btn flex items-center gap-1.5 rounded-lg border border-[var(--sf-border)] px-3 py-1.5 font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {t.dashboard}
              </button>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close"
                  className="rounded-lg p-1.5 hover:bg-[var(--sf-surface-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>
          </div>

          {/* Filters + Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sf-border)] bg-[var(--sf-surface-muted)]/40 px-6 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                    category === cat
                      ? 'bg-[var(--sf-accent)] text-white'
                      : 'border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] hover:bg-[var(--sf-surface-muted)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sf-text-muted)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter templates..."
                  aria-label="Filter templates"
                  className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[var(--sf-accent)]"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleBlankBoard()}
                className="sf-btn flex items-center gap-1 rounded-lg bg-[var(--sf-accent)] px-3 py-1.5 font-semibold text-white hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                {t.blankBoard}
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="sf-btn flex items-center gap-1 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-1.5 font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                <Upload className="h-3.5 w-3.5" />
                {t.importFile}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".sketchy,.sketchforge,.json,.excalidraw"
                className="hidden"
                onChange={(e) => void handleImportFile(e)}
              />
            </div>
          </div>

          {/* Template Grid */}
          <div className="grid grid-cols-1 gap-3 overflow-y-auto p-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                data-testid={`template-card-${tpl.id}`}
                onClick={() => void applyTemplate(tpl.id)}
                className="sf-btn group flex flex-col items-start rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-4 text-left hover:border-[var(--sf-accent)] hover:shadow-md"
              >
                <div className="mb-2.5 flex w-full items-center justify-between">
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white shadow-xs"
                    style={{ backgroundColor: tpl.accent }}
                  >
                    <LayoutTemplate className="h-4 w-4" />
                  </span>
                  <span className="rounded-full bg-[var(--sf-surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--sf-text-muted)]">
                    {tpl.category}
                  </span>
                </div>
                <div className="text-sm font-semibold group-hover:text-[var(--sf-accent)]">
                  {tpl.name}
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-[var(--sf-text-muted)]">
                  {tpl.description}
                </p>
              </button>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
