import React, { useState } from 'react';
import { BookmarkPlus, History, RotateCcw, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useCollabStore } from '@/store/useCollabStore';
import { useSceneStore } from '@/store/useSceneStore';

export const VersionHistoryPanel: React.FC = () => {
  const showSnapshotsPanel = useAppStore((s) => s.showSnapshotsPanel);
  const toggleSnapshotsPanel = useAppStore((s) => s.toggleSnapshotsPanel);
  const showToast = useAppStore((s) => s.showToast);

  const snapshots = useSceneStore((s) => s.document.snapshots);
  const createNamedSnapshot = useSceneStore((s) => s.createNamedSnapshot);
  const restoreSnapshot = useSceneStore((s) => s.restoreSnapshot);
  const userName = useCollabStore((s) => s.userName);

  const [name, setName] = useState('');

  if (!showSnapshotsPanel) return null;

  return (
    <aside
      data-testid="snapshots-panel"
      aria-label="Version History"
      className="sf-panel pointer-events-auto fixed top-16 right-2.5 bottom-24 z-30 flex w-[calc(100vw-20px)] flex-col rounded-2xl p-3 text-xs sm:top-20 sm:right-3 sm:bottom-52 sm:z-20 sm:w-72"
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-semibold">
          <History className="h-4 w-4 text-[var(--sf-accent)]" />
          <span>Version Snapshots</span>
        </div>
        <button
          type="button"
          onClick={toggleSnapshotsPanel}
          aria-label="Close snapshots"
          className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createNamedSnapshot(name || `Milestone ${snapshots.length + 1}`, userName);
          setName('');
          showToast('Saved named version snapshot');
        }}
        className="mb-3 flex gap-1.5"
      >
        <input
          type="text"
          data-testid="snapshot-name-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder="Snapshot name..."
          className="flex-1 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2.5 py-1.5 outline-none"
        />
        <button
          type="submit"
          data-testid="save-snapshot-btn"
          className="sf-btn flex items-center gap-1 rounded-xl bg-[var(--sf-accent)] px-2.5 py-1.5 font-semibold text-white"
        >
          <BookmarkPlus className="h-3.5 w-3.5" />
        </button>
      </form>

      <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
        {snapshots.length === 0 ? (
          <div className="py-8 text-center text-[var(--sf-text-muted)]">
            No named snapshots yet. Save checkpoints before big edits.
          </div>
        ) : (
          snapshots.map((snap) => (
            <div
              key={snap.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{snap.name}</div>
                <div className="text-[10px] text-[var(--sf-text-muted)]">
                  {snap.authorName} · {snap.elementOrder.length} elements ·{' '}
                  {new Date(snap.createdAt).toLocaleTimeString()}
                </div>
              </div>
              <button
                type="button"
                data-testid={`restore-snapshot-${snap.name}`}
                onClick={() => {
                  restoreSnapshot(snap.id);
                  showToast(`Restored "${snap.name}"`);
                }}
                className="sf-btn flex shrink-0 items-center gap-1 rounded-lg border border-[var(--sf-border)] px-2 py-1 text-[11px] font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                <RotateCcw className="h-3 w-3" /> Restore
              </button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
