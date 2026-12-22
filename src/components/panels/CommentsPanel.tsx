import React, { useState } from 'react';
import { CheckCircle2, MessageSquarePlus, RotateCcw, Send, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useCollabStore } from '@/store/useCollabStore';
import { useSceneStore } from '@/store/useSceneStore';

export const CommentsPanel: React.FC = () => {
  const showCommentsPanel = useAppStore((s) => s.showCommentsPanel);
  const toggleCommentsPanel = useAppStore((s) => s.toggleCommentsPanel);

  const collab = useCollabStore();
  const doc = useSceneStore((s) => s.document);
  const selectedIds = useSceneStore((s) => s.selectedIds);
  const addCommentThread = useSceneStore((s) => s.addCommentThread);
  const replyToComment = useSceneStore((s) => s.replyToComment);
  const toggleResolveComment = useSceneStore((s) => s.toggleResolveComment);

  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const [newCommentText, setNewCommentText] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  if (!showCommentsPanel) return null;

  const activePage = doc.pages.find((p) => p.id === doc.activePageId) ?? doc.pages[0];
  const threads = doc.comments
    .filter((c) => c.pageId === activePage.id)
    .filter((c) => (filter === 'all' ? true : filter === 'resolved' ? c.resolved : !c.resolved));

  const extractMentions = (text: string): string[] => {
    const matches = text.match(/@([A-Za-z0-9_-]+)/g) ?? [];
    return matches.map((m) => m.slice(1));
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCommentText.trim();
    if (!trimmed) return;
    const selId = selectedIds[0] ?? null;
    const target = selId ? activePage.elements[selId] : null;
    const x = target ? target.x + target.width : (window.innerWidth / 2 - activePage.viewport.x) / activePage.viewport.zoom;
    const y = target ? target.y : (window.innerHeight / 2 - activePage.viewport.y) / activePage.viewport.zoom;

    addCommentThread(
      selId,
      x,
      y,
      collab.userName,
      collab.userColor,
      trimmed,
      extractMentions(trimmed),
    );
    setNewCommentText('');
  };

  return (
    <aside
      data-testid="comments-panel"
      aria-label="Comments"
      className="sf-panel pointer-events-auto fixed top-16 right-2.5 bottom-24 z-30 flex w-[calc(100vw-20px)] flex-col rounded-2xl p-3 text-xs sm:top-20 sm:right-3 sm:bottom-52 sm:z-20 sm:w-80"
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-semibold">
          <MessageSquarePlus className="h-4 w-4 text-[var(--sf-accent)]" />
          <span>Comments ({threads.length})</span>
        </div>
        <button
          type="button"
          onClick={toggleCommentsPanel}
          aria-label="Close comments"
          className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Filter & Pin Mode */}
      <div className="mb-2 flex items-center justify-between gap-1">
        <div className="grid flex-1 grid-cols-3 gap-1 rounded-lg bg-[var(--sf-surface-muted)] p-0.5">
          {(['open', 'resolved', 'all'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-md py-1 capitalize ${
                filter === f ? 'bg-[var(--sf-surface-solid)] font-semibold shadow-xs' : 'text-[var(--sf-text-muted)]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => collab.setCommentMode(!collab.commentMode)}
          className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
            collab.commentMode
              ? 'border-[var(--sf-accent)] bg-[var(--sf-accent)] text-white'
              : 'border-[var(--sf-border)] hover:bg-[var(--sf-surface-muted)]'
          }`}
        >
          {collab.commentMode ? 'Click Canvas...' : 'Pin Mode'}
        </button>
      </div>

      {/* New Comment Form */}
      <form onSubmit={handleAddComment} className="mb-2 flex gap-1.5">
        <input
          type="text"
          data-testid="new-comment-input"
          value={newCommentText}
          onChange={(e) => setNewCommentText(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder={
            selectedIds.length > 0
              ? 'Comment on selected element (@mention)...'
              : 'Add board comment (@mention)...'
          }
          className="flex-1 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2.5 py-1.5 outline-none"
        />
        <button
          type="submit"
          data-testid="submit-comment-btn"
          disabled={!newCommentText.trim()}
          className="sf-btn rounded-xl bg-[var(--sf-accent)] px-2.5 text-white disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>

      {/* Mention Quick Chips when peers online */}
      {collab.peers.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {collab.peers.map((p) => (
            <button
              key={p.clientId}
              type="button"
              onClick={() => setNewCommentText((prev) => `${prev} @${p.name.replace(/\s+/g, '')} `)}
              className="rounded-full bg-[var(--sf-surface-muted)] px-2 py-0.5 text-[10px] hover:opacity-80"
            >
              @{p.name.replace(/\s+/g, '')}
            </button>
          ))}
        </div>
      )}

      {/* Thread List */}
      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {threads.length === 0 ? (
          <div className="py-8 text-center text-[var(--sf-text-muted)]">No {filter} comments</div>
        ) : (
          threads.map((t) => (
            <div
              key={t.id}
              data-testid={`comment-thread-${t.id}`}
              className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-2.5"
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10px] font-medium text-[var(--sf-text-muted)]">
                  {t.elementId ? 'Pinned to element' : 'Pinned on canvas'}
                </span>
                <button
                  type="button"
                  onClick={() => toggleResolveComment(t.id)}
                  className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium hover:bg-[var(--sf-surface-muted)]"
                >
                  {t.resolved ? (
                    <>
                      <RotateCcw className="h-3 w-3" /> Reopen
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" /> Resolve
                    </>
                  )}
                </button>
              </div>
              <div className="space-y-1.5">
                {t.replies.map((r) => (
                  <div key={r.id} className="rounded-lg bg-[var(--sf-surface-muted)]/60 px-2 py-1.5">
                    <div className="mb-0.5 flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: r.authorColor }}
                      />
                      <span className="font-semibold">{r.authorName}</span>
                    </div>
                    <p className="text-[11px]">{r.text}</p>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const reply = (replyDrafts[t.id] ?? '').trim();
                  if (!reply) return;
                  replyToComment(
                    t.id,
                    collab.userName,
                    collab.userColor,
                    reply,
                    extractMentions(reply),
                  );
                  setReplyDrafts((prev) => ({ ...prev, [t.id]: '' }));
                }}
                className="mt-2 flex gap-1"
              >
                <input
                  type="text"
                  value={replyDrafts[t.id] ?? ''}
                  onChange={(e) =>
                    setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                  }
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="Reply..."
                  className="flex-1 rounded-lg border border-[var(--sf-border)] bg-transparent px-2 py-1 text-[11px] outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--sf-surface-muted)] px-2 py-1 text-[11px] font-medium hover:opacity-80"
                >
                  Send
                </button>
              </form>
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
