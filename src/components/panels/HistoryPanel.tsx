import React from 'react';
import { History, Redo2, Undo2, X } from 'lucide-react';
import { canRedo, canUndo } from '@/core/history/historyManager';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export const HistoryPanel: React.FC = () => {
  const showHistoryPanel = useAppStore((s) => s.showHistoryPanel);
  const toggleHistoryPanel = useAppStore((s) => s.toggleHistoryPanel);

  const activePageId = useSceneStore((s) => s.document.activePageId);
  const historyByPage = useSceneStore((s) => s.historyByPage);
  const undo = useSceneStore((s) => s.undo);
  const redo = useSceneStore((s) => s.redo);
  const jumpToHistory = useSceneStore((s) => s.jumpToHistory);

  if (!showHistoryPanel) return null;

  const pageHistory = historyByPage[activePageId];
  const entries = pageHistory?.entries ?? [];
  const cursor = pageHistory?.cursor ?? 0;

  return (
    <aside
      data-testid="history-panel"
      aria-label="Visual History"
      className="sf-panel pointer-events-auto fixed top-16 right-2.5 bottom-24 z-30 flex w-[calc(100vw-20px)] flex-col rounded-2xl p-3 text-xs sm:top-20 sm:right-3 sm:bottom-52 sm:z-20 sm:w-64"
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-semibold text-[var(--sf-text)]">
          <History className="h-3.5 w-3.5" />
          <span>History</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canUndo(pageHistory)}
            onClick={undo}
            aria-label="Undo step"
            className="rounded p-1 hover:bg-[var(--sf-surface-muted)] disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo(pageHistory)}
            onClick={redo}
            aria-label="Redo step"
            className="rounded p-1 hover:bg-[var(--sf-surface-muted)] disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleHistoryPanel}
            aria-label="Close history panel"
            className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto pr-1">
        {entries
          .map((entry, idx) => ({ entry, idx }))
          .reverse()
          .map(({ entry, idx }) => {
            const isCurrent = idx === cursor;
            const isFuture = idx > cursor;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => jumpToHistory(idx)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                  isCurrent
                    ? 'bg-[var(--sf-accent)] text-white'
                    : isFuture
                      ? 'text-[var(--sf-text-muted)] opacity-55 hover:bg-[var(--sf-surface-muted)]'
                      : 'text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
                }`}
              >
                <span className="truncate font-medium">{entry.label}</span>
                <span className={`shrink-0 text-[10px] ${isCurrent ? 'text-white/80' : 'text-[var(--sf-text-muted)]'}`}>
                  {entry.elementOrder.length} el
                </span>
              </button>
            );
          })}
      </div>
    </aside>
  );
};
