import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Clock,
  Copy,
  Download,
  Folder,
  FolderPlus,
  Layers,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { generateId } from '@/core/geometry/math';
import { importExcalidrawDocument, isExcalidrawJson } from '@/core/serialization/excalidraw';
import { migrateDocument } from '@/core/serialization/migrate';
import { createEmptyDocument, serializeDocument } from '@/core/serialization/sceneSchema';
import { getTranslations } from '@/i18n';
import {
  deleteBoardFromDb,
  deleteFolder,
  listBoardMetas,
  listFolders,
  loadBoardFromDb,
  saveBoardToDb,
  saveFolder,
  updateBoardMeta,
} from '@/persistence/indexedDb';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';
import type { BoardFolder, BoardMeta } from '@/types/tools';

type FilterTab = 'all' | 'starred' | 'recent' | string;

function formatRelative(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return new Date(ts).toLocaleDateString();
}

export const BoardsDashboard: React.FC = () => {
  const open = useAppStore((s) => s.dashboardOpen);
  const setOpen = useAppStore((s) => s.setDashboardOpen);
  const setWelcomeOpen = useAppStore((s) => s.setWelcomeModalOpen);
  const language = useAppStore((s) => s.language);
  const showToast = useAppStore((s) => s.showToast);

  const currentDoc = useSceneStore((s) => s.document);
  const loadDocument = useSceneStore((s) => s.loadDocument);
  const setBoardName = useSceneStore((s) => s.setBoardName);

  const t = getTranslations(language);

  const [boards, setBoards] = useState<BoardMeta[]>([]);
  const [folders, setFolders] = useState<BoardFolder[]>([]);
  const [tab, setTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    await saveBoardToDb(useSceneStore.getState().document);
    const [bList, fList] = await Promise.all([listBoardMetas(), listFolders()]);
    setBoards(bList);
    setFolders(fList);
  }, []);

  useEffect(() => {
    if (open) {
      void refresh();
    }
  }, [open, refresh]);

  const filteredBoards = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sevenDaysAgo = Date.now() - 7 * 86_400_000;
    return boards.filter((b) => {
      if (tab === 'starred' && !b.starred) return false;
      if (tab === 'recent' && b.updatedAt < sevenDaysAgo) return false;
      if (tab !== 'all' && tab !== 'starred' && tab !== 'recent' && b.folderId !== tab) return false;
      if (q && !b.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [boards, search, tab]);

  const handleOpenBoard = async (id: string) => {
    await saveBoardToDb(useSceneStore.getState().document);
    const loaded = await loadBoardFromDb(id);
    if (!loaded) {
      showToast('Could not find saved board');
      return;
    }
    loadDocument(loaded);
    setOpen(false);
    showToast(`Opened "${loaded.name}"`);
  };

  const handleNewBoard = async () => {
    await saveBoardToDb(useSceneStore.getState().document);
    const doc = createEmptyDocument(`Board ${boards.length + 1}`);
    const folderId = tab !== 'all' && tab !== 'starred' && tab !== 'recent' ? tab : null;
    await saveBoardToDb(doc);
    if (folderId) {
      await updateBoardMeta(doc.id, { folderId });
    }
    loadDocument(doc);
    setOpen(false);
    showToast(`Created "${doc.name}"`);
  };

  const handleDuplicate = async (meta: BoardMeta) => {
    const src = await loadBoardFromDb(meta.id);
    if (!src) return;
    const now = Date.now();
    const clone = {
      ...structuredClone(src),
      id: `board-${generateId()}`,
      name: `${src.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    await saveBoardToDb(clone, meta.thumbnail);
    await refresh();
    showToast(`Duplicated "${meta.name}"`);
  };

  const handleExport = async (meta: BoardMeta) => {
    const src = await loadBoardFromDb(meta.id);
    if (!src) return;
    const blob = new Blob([serializeDocument(src)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${src.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'board'}.sketchy.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteBoard = async (id: string) => {
    await deleteBoardFromDb(id);
    setConfirmDeleteId(null);
    const remaining = await listBoardMetas();
    setBoards(remaining);
    if (currentDoc.id === id) {
      if (remaining.length > 0) {
        const nextDoc = await loadBoardFromDb(remaining[0].id);
        if (nextDoc) loadDocument(nextDoc);
      } else {
        const fresh = createEmptyDocument('Sketchy Board');
        await saveBoardToDb(fresh);
        loadDocument(fresh);
      }
    }
    showToast('Board deleted');
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    const folder: BoardFolder = {
      id: `folder-${generateId()}`,
      name: trimmed,
      createdAt: Date.now(),
    };
    await saveFolder(folder);
    setNewFolderName('');
    setFolders((prev) => [...prev, folder]);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const doc = isExcalidrawJson(parsed)
        ? importExcalidrawDocument(parsed, file.name.replace(/\.excalidraw$/i, ''))
        : migrateDocument(parsed);
      await saveBoardToDb(doc);
      loadDocument(doc);
      await refresh();
      showToast(`Imported "${doc.name}"`);
    } catch (err) {
      showToast(`Import error: ${err instanceof Error ? err.message : 'Invalid file'}`);
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs" />
        <Dialog.Content
          data-testid="boards-dashboard-modal"
          aria-describedby={undefined}
          className="sf-panel sf-animate fixed top-1/2 left-1/2 z-50 flex h-[86vh] w-[95vw] max-w-5xl -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl text-xs"
        >
          {/* Sidebar */}
          <aside className="flex w-56 shrink-0 flex-col border-r border-[var(--sf-border)] bg-[var(--sf-surface-muted)]/50 p-3">
            <Dialog.Title className="mb-3 flex items-center gap-2 px-2 text-sm font-bold">
              <Layers className="h-4 w-4 text-[var(--sf-accent)]" />
              {t.dashboard}
            </Dialog.Title>

            <nav className="space-y-1" aria-label="Board filters">
              <button
                type="button"
                onClick={() => setTab('all')}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium ${
                  tab === 'all' ? 'bg-[var(--sf-accent)] text-white' : 'hover:bg-[var(--sf-surface-muted)]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5" />
                  {t.allBoards}
                </span>
                <span className="text-[10px] opacity-80">{boards.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('starred')}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium ${
                  tab === 'starred' ? 'bg-[var(--sf-accent)] text-white' : 'hover:bg-[var(--sf-surface-muted)]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Star className="h-3.5 w-3.5" />
                  {t.starred}
                </span>
                <span className="text-[10px] opacity-80">{boards.filter((b) => b.starred).length}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('recent')}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium ${
                  tab === 'recent' ? 'bg-[var(--sf-accent)] text-white' : 'hover:bg-[var(--sf-surface-muted)]'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {t.recent}
              </button>
            </nav>

            <div className="mt-4 mb-1.5 flex items-center justify-between px-2 text-[10px] font-bold tracking-wider text-[var(--sf-text-muted)] uppercase">
              <span>{t.folders}</span>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto">
              {folders.map((f) => (
                <div key={f.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setTab(f.id)}
                    className={`flex flex-1 items-center gap-2 truncate rounded-lg px-2.5 py-1.5 text-left font-medium ${
                      tab === f.id ? 'bg-[var(--sf-accent)] text-white' : 'hover:bg-[var(--sf-surface-muted)]'
                    }`}
                  >
                    <Folder className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{f.name}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete folder ${f.name}`}
                    onClick={async () => {
                      await deleteFolder(f.id);
                      if (tab === f.id) setTab('all');
                      await refresh();
                    }}
                    className="hidden rounded p-1 text-[var(--sf-text-muted)] group-hover:block hover:text-[var(--sf-danger)]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={(e) => void handleCreateFolder(e)} className="mt-2 flex gap-1">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={t.newFolder}
                aria-label={t.newFolder}
                className="min-w-0 flex-1 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2 py-1 text-[11px] outline-none"
              />
              <button
                type="submit"
                aria-label={t.newFolder}
                className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-1.5 hover:bg-[var(--sf-surface-muted)]"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            </form>
          </aside>

          {/* Main Area */}
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sf-border)] px-5 py-3">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sf-text-muted)]" />
                <input
                  type="search"
                  data-testid="dashboard-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.searchBoards}
                  aria-label={t.searchBoards}
                  className="w-full max-w-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[var(--sf-accent)]"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setWelcomeOpen(true);
                  }}
                  className="sf-btn rounded-lg border border-[var(--sf-border)] px-3 py-1.5 font-medium hover:bg-[var(--sf-surface-muted)]"
                >
                  {t.templates}
                </button>
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="sf-btn flex items-center gap-1 rounded-lg border border-[var(--sf-border)] px-3 py-1.5 font-medium hover:bg-[var(--sf-surface-muted)]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {t.importFile}
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept=".sketchy,.sketchforge,.json,.excalidraw"
                  className="hidden"
                  onChange={(e) => void handleImport(e)}
                />
                <button
                  type="button"
                  data-testid="dashboard-new-board"
                  onClick={() => void handleNewBoard()}
                  className="sf-btn flex items-center gap-1 rounded-lg bg-[var(--sf-accent)] px-3 py-1.5 font-semibold text-white hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.newBoard}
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

            {/* Cards */}
            <div className="flex-1 overflow-y-auto p-5">
              {filteredBoards.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-[var(--sf-text-muted)]">
                  <p className="text-sm font-medium">No matching boards found.</p>
                  <button
                    type="button"
                    onClick={() => void handleNewBoard()}
                    className="mt-3 rounded-lg bg-[var(--sf-accent)] px-4 py-1.5 font-semibold text-white"
                  >
                    {t.newBoard}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredBoards.map((meta) => {
                    const isCurrent = meta.id === currentDoc.id;
                    return (
                      <div
                        key={meta.id}
                        data-testid={`board-card-${meta.id}`}
                        className={`flex flex-col overflow-hidden rounded-xl border bg-[var(--sf-surface-solid)] transition hover:shadow-md ${
                          isCurrent ? 'border-[var(--sf-accent)] ring-1 ring-[var(--sf-accent)]/40' : 'border-[var(--sf-border)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void handleOpenBoard(meta.id)}
                          className="relative flex h-32 w-full items-center justify-center overflow-hidden border-b border-[var(--sf-border)] bg-[#f8fafc] p-2"
                        >
                          {meta.thumbnail ? (
                            <img
                              src={meta.thumbnail}
                              alt={`${meta.name} preview`}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <span className="text-[11px] text-[var(--sf-text-muted)]">
                              {meta.elementCount} elements • {meta.pageCount} page(s)
                            </span>
                          )}
                          {isCurrent && (
                            <span className="absolute top-2 left-2 rounded-full bg-[var(--sf-accent)] px-2 py-0.5 text-[10px] font-semibold text-white">
                              Active
                            </span>
                          )}
                        </button>

                        <div className="flex flex-1 flex-col gap-2 p-3">
                          <div className="flex items-start justify-between gap-2">
                            {renamingId === meta.id ? (
                              <form
                                className="flex flex-1 gap-1"
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  const nextName = renameValue.trim();
                                  if (nextName) {
                                    await updateBoardMeta(meta.id, { name: nextName });
                                    if (meta.id === currentDoc.id) setBoardName(nextName);
                                    await refresh();
                                  }
                                  setRenamingId(null);
                                }}
                              >
                                <input
                                  autoFocus
                                  type="text"
                                  value={renameValue}
                                  onChange={(e) => setRenameValue(e.target.value)}
                                  className="min-w-0 flex-1 rounded border border-[var(--sf-accent)] px-1.5 py-0.5 text-xs outline-none"
                                />
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleOpenBoard(meta.id)}
                                className="truncate text-left text-sm font-semibold hover:text-[var(--sf-accent)]"
                              >
                                {meta.name}
                              </button>
                            )}

                            <button
                              type="button"
                              aria-label={meta.starred ? `Unstar ${meta.name}` : `Star ${meta.name}`}
                              onClick={async () => {
                                await updateBoardMeta(meta.id, { starred: !meta.starred });
                                await refresh();
                              }}
                              className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${
                                  meta.starred ? 'fill-amber-400 text-amber-500' : 'text-[var(--sf-text-muted)]'
                                }`}
                              />
                            </button>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-[var(--sf-text-muted)]">
                            <span>
                              {meta.elementCount} items • {formatRelative(meta.updatedAt)}
                            </span>
                            {folders.length > 0 && (
                              <select
                                aria-label={`Folder for ${meta.name}`}
                                value={meta.folderId ?? ''}
                                onChange={async (e) => {
                                  await updateBoardMeta(meta.id, {
                                    folderId: e.target.value || null,
                                  });
                                  await refresh();
                                }}
                                className="max-w-[100px] truncate rounded border border-[var(--sf-border)] bg-transparent px-1 py-0.5 text-[10px]"
                              >
                                <option value="">No folder</option>
                                {folders.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>

                          <div className="mt-auto flex items-center justify-between border-t border-[var(--sf-border)] pt-2">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                title="Rename"
                                aria-label={`Rename ${meta.name}`}
                                onClick={() => {
                                  setRenamingId(meta.id);
                                  setRenameValue(meta.name);
                                }}
                                className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title={t.duplicate}
                                aria-label={`Duplicate ${meta.name}`}
                                onClick={() => void handleDuplicate(meta)}
                                className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Export JSON"
                                aria-label={`Export ${meta.name}`}
                                onClick={() => void handleExport(meta)}
                                className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {confirmDeleteId === meta.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteBoard(meta.id)}
                                  className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded px-1.5 py-0.5 text-[10px] hover:bg-[var(--sf-surface-muted)]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                title={t.delete}
                                aria-label={`Delete ${meta.name}`}
                                onClick={() => setConfirmDeleteId(meta.id)}
                                className="rounded p-1 text-[var(--sf-danger)] hover:bg-red-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
