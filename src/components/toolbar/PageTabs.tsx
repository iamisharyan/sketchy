import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useSceneStore } from '@/store/useSceneStore';

export const PageTabs: React.FC = () => {
  useSceneStore((s) => s.document.pages.map((p) => `${p.id}:${p.name}`).join('|'));
  const pages = useSceneStore.getState().document.pages;
  const activePageId = useSceneStore((s) => s.document.activePageId);
  const switchPage = useSceneStore((s) => s.switchPage);
  const addPage = useSceneStore((s) => s.addPage);
  const renamePage = useSceneStore((s) => s.renamePage);
  const deletePage = useSceneStore((s) => s.deletePage);

  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  return (
    <div
      data-testid="page-tabs"
      className="sf-panel pointer-events-auto fixed bottom-[62px] left-2.5 z-20 flex h-8 max-w-[144px] items-center gap-1 overflow-x-auto rounded-xl px-1.5 py-1 sm:max-w-[190px] md:bottom-4 md:left-4 md:h-9 xl:max-w-[230px]"
    >
      <div role="tablist" aria-label="Pages" className="flex items-center gap-1">
        {pages.map((page) => {
        const active = page.id === activePageId;
        const isEditing = editingPageId === page.id;
        return (
          <div
            key={page.id}
            role="tab"
            aria-selected={active}
            className={`group flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              active
                ? 'bg-[var(--sf-accent)] text-white'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)] hover:text-[var(--sf-text)]'
            }`}
          >
            {isEditing ? (
              <input
                type="text"
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={() => {
                  renamePage(page.id, draftName);
                  setEditingPageId(null);
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') {
                    renamePage(page.id, draftName);
                    setEditingPageId(null);
                  } else if (e.key === 'Escape') {
                    setEditingPageId(null);
                  }
                }}
                className="w-24 rounded bg-white/90 px-1 text-slate-900 outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => switchPage(page.id)}
                onDoubleClick={() => {
                  setEditingPageId(page.id);
                  setDraftName(page.name);
                }}
                className="cursor-pointer outline-none"
              >
                {page.name}
              </button>
            )}
            {pages.length > 1 && (
              <button
                type="button"
                aria-label={`Close ${page.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  deletePage(page.id);
                }}
                className={`rounded p-0.5 opacity-60 hover:opacity-100 ${
                  active ? 'hover:bg-white/20' : 'hover:bg-black/10'
                }`}
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}
      </div>
      <button
        type="button"
        data-testid="add-page-btn"
        aria-label="Add new page"
        title="Add page"
        onClick={() => addPage()}
        className="sf-btn flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)] hover:text-[var(--sf-text)]"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
