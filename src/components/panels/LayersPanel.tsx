import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Search, Unlock, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export const LayersPanel: React.FC = () => {
  const showLayersPanel = useAppStore((s) => s.showLayersPanel);
  const toggleLayersPanel = useAppStore((s) => s.toggleLayersPanel);

  const activePage = useSceneStore((s) =>
    s.document.pages.find((p) => p.id === s.document.activePageId) ?? s.document.pages[0],
  );
  const selectedIds = useSceneStore((s) => s.selectedIds);
  const setSelectedIds = useSceneStore((s) => s.setSelectedIds);
  const toggleElementVisibility = useSceneStore((s) => s.toggleElementVisibility);
  const toggleElementLock = useSceneStore((s) => s.toggleElementLock);
  const renameElement = useSceneStore((s) => s.renameElement);

  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  if (!showLayersPanel) return null;

  const layers = [...activePage.elementOrder]
    .reverse()
    .map((id) => activePage.elements[id])
    .filter((el): el is NonNullable<typeof el> => Boolean(el && !el.isDeleted))
    .filter((el) => {
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      const label = (el.name || el.boundText?.text || el.type).toLowerCase();
      return label.includes(q);
    });

  return (
    <aside
      data-testid="layers-panel"
      aria-label="Layers"
      className="sf-panel pointer-events-auto fixed top-16 right-2.5 bottom-24 z-30 flex w-[calc(100vw-20px)] flex-col rounded-2xl p-3 text-xs sm:top-20 sm:right-3 sm:bottom-52 sm:z-20 sm:w-64"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold text-[var(--sf-text)]">Layers ({activePage.elementOrder.length})</h2>
        <button
          type="button"
          onClick={toggleLayersPanel}
          aria-label="Close layers panel"
          className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="relative mb-2">
        <Search className="pointer-events-none absolute top-2 left-2 h-3.5 w-3.5 text-[var(--sf-text-muted)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter layers..."
          className="w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] py-1.5 pr-2 pl-7 text-xs outline-none focus:border-[var(--sf-accent)]"
        />
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto pr-1">
        {layers.length === 0 ? (
          <div className="py-6 text-center text-[var(--sf-text-muted)]">No layers yet</div>
        ) : (
          layers.slice(0, 300).map((el) => {
            const isSelected = selectedIds.includes(el.id);
            const displayName =
              el.name ||
              (el.type === 'text' ? el.text.slice(0, 22) : el.boundText?.text?.slice(0, 22)) ||
              el.type;

            return (
              <div
                key={el.id}
                onClick={(e) => {
                  if (e.shiftKey) {
                    setSelectedIds(
                      isSelected ? selectedIds.filter((sid) => sid !== el.id) : [...selectedIds, el.id],
                    );
                  } else {
                    setSelectedIds([el.id]);
                  }
                }}
                onDoubleClick={() => {
                  setEditingId(el.id);
                  setDraftName(el.name || displayName);
                }}
                className={`flex cursor-pointer items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 ${
                  isSelected
                    ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                    : 'hover:bg-[var(--sf-surface-muted)]'
                }`}
              >
                <div className="min-w-0 flex-1 truncate">
                  {editingId === el.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onBlur={() => {
                        renameElement(el.id, draftName);
                        setEditingId(null);
                      }}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') {
                          renameElement(el.id, draftName);
                          setEditingId(null);
                        }
                      }}
                      className="w-full rounded bg-white px-1 text-slate-900 outline-none"
                    />
                  ) : (
                    <span className={!el.visible ? 'line-through opacity-50' : ''}>{displayName}</span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    aria-label={el.visible ? 'Hide layer' : 'Show layer'}
                    onClick={() => toggleElementVisibility(el.id)}
                    className="rounded p-1 hover:bg-black/10"
                  >
                    {el.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3 opacity-60" />}
                  </button>
                  <button
                    type="button"
                    aria-label={el.locked ? 'Unlock layer' : 'Lock layer'}
                    onClick={() => toggleElementLock(el.id)}
                    className="rounded p-1 hover:bg-black/10"
                  >
                    {el.locked ? <Lock className="h-3 w-3 text-amber-500" /> : <Unlock className="h-3 w-3 opacity-50" />}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
