import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Switch from '@radix-ui/react-switch';
import {
  Copy,
  Eye,
  Link2,
  Lock,
  Radio,
  Shield,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { CollabRole } from '@/types/collab';
import { compressDocumentToToken } from '@/collab/crypto';
import { useAppStore } from '@/store/useAppStore';
import { useCollabStore } from '@/store/useCollabStore';
import { useSceneStore } from '@/store/useSceneStore';

export const ShareModal: React.FC = () => {
  const open = useAppStore((s) => s.shareModalOpen);
  const setOpen = useAppStore((s) => s.setShareModalOpen);
  const showToast = useAppStore((s) => s.showToast);

  const collab = useCollabStore();
  const doc = useSceneStore((s) => s.document);

  const [password, setPassword] = useState('');
  const [e2eeEnabled, setE2eeEnabled] = useState(true);
  const [linkRole, setLinkRole] = useState<CollabRole>('editor');
  const [joinRoomId, setJoinRoomId] = useState('');

  const buildShareLink = (overrideRole?: CollabRole) => {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    if (collab.roomId) {
      url.searchParams.set('room', collab.roomId);
      url.searchParams.set('role', overrideRole ?? linkRole);
      url.searchParams.set('ws', collab.serverUrl);
      if (collab.passwordHash) url.searchParams.set('pwProtected', '1');
      if (collab.e2eeKey) url.hash = `key=${collab.e2eeKey}`;
    }
    return url.toString();
  };

  const buildReadOnlySnapshotLink = () => {
    const token = compressDocumentToToken(doc);
    const url = new URL(window.location.href);
    url.search = '?view=readonly';
    url.hash = `scene=${token}`;
    return url.toString();
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}`);
    } catch {
      showToast(`Ready: ${label}`);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs" />
        <Dialog.Content
          data-testid="share-modal"
          aria-describedby={undefined}
          className="sf-panel fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-5 text-xs"
        >
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="flex items-center gap-2 text-sm font-bold">
              <Users className="h-4 w-4 text-[var(--sf-accent)]" />
              Live Collaboration &amp; Sharing
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded p-1 hover:bg-[var(--sf-surface-muted)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="space-y-4">
            {/* Identity & Server */}
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">Display Name</span>
                <input
                  type="text"
                  data-testid="collab-name-input"
                  value={collab.userName}
                  onChange={(e) => collab.setUserName(e.target.value)}
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-1.5 outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">Collab Server WS</span>
                <input
                  type="text"
                  value={collab.serverUrl}
                  onChange={(e) => collab.setServerUrl(e.target.value)}
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-1.5 outline-none"
                />
              </label>
            </div>

            {!collab.roomId ? (
              <div className="space-y-3 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-muted)]/40 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-emerald-600" />
                    <div>
                      <div className="font-semibold">End-to-End Encryption (AES-GCM)</div>
                      <div className="text-[10px] text-[var(--sf-text-muted)]">
                        Key stays in URL #fragment; server never sees plaintext
                      </div>
                    </div>
                  </div>
                  <Switch.Root
                    checked={e2eeEnabled}
                    onCheckedChange={setE2eeEnabled}
                    className="relative h-5 w-9 rounded-full bg-slate-300 data-[state=checked]:bg-emerald-600"
                  >
                    <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-4" />
                  </Switch.Root>
                </div>

                <label className="block space-y-1">
                  <span className="flex items-center gap-1 font-semibold text-[var(--sf-text-muted)]">
                    <Lock className="h-3 w-3" /> Optional Room Password
                  </span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Leave blank for open link"
                    className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-1.5 outline-none"
                  />
                </label>

                <button
                  type="button"
                  data-testid="start-collab-btn"
                  onClick={() =>
                    void collab.startRoom({
                      role: 'owner',
                      password: password.trim() || undefined,
                      e2ee: e2eeEnabled,
                    })
                  }
                  className="sf-btn flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--sf-accent)] py-2 font-semibold text-white hover:bg-[var(--sf-accent-hover)]"
                >
                  <Radio className="h-4 w-4" /> Start Live Session
                </button>

                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={joinRoomId}
                    onChange={(e) => setJoinRoomId(e.target.value)}
                    placeholder="Or enter existing room ID..."
                    className="flex-1 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-1.5 outline-none"
                  />
                  <button
                    type="button"
                    disabled={!joinRoomId.trim()}
                    onClick={() =>
                      void collab.startRoom({
                        roomId: joinRoomId.trim(),
                        role: 'editor',
                        password: password.trim() || undefined,
                      })
                    }
                    className="rounded-xl border border-[var(--sf-border)] px-3 py-1.5 font-medium hover:bg-[var(--sf-surface-muted)] disabled:opacity-40"
                  >
                    Join
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-50/60 p-3 dark:bg-emerald-950/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-200">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    Room: {collab.roomId} ({collab.status})
                  </div>
                  <button
                    type="button"
                    onClick={() => collab.leaveRoom()}
                    className="rounded-lg border border-red-300 px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
                  >
                    Leave
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Share link role"
                    value={linkRole}
                    onChange={(e) => setLinkRole(e.target.value as CollabRole)}
                    className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2 py-1.5"
                  >
                    <option value="editor">Can Edit</option>
                    <option value="commenter">Can Comment</option>
                    <option value="viewer">View Only</option>
                  </select>
                  <button
                    type="button"
                    data-testid="copy-collab-link-btn"
                    onClick={() => void copyText(buildShareLink(), 'collaboration invite link')}
                    className="sf-btn flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--sf-accent)] py-1.5 font-semibold text-white hover:bg-[var(--sf-accent-hover)]"
                  >
                    <Link2 className="h-3.5 w-3.5" /> Copy Room Link
                  </button>
                </div>

                {/* Active Peers & Follow Mode */}
                <div className="space-y-1">
                  <div className="font-semibold text-[var(--sf-text-muted)]">
                    Active Peers ({collab.peers.length + 1})
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-[var(--sf-surface-solid)] px-2.5 py-1.5">
                    <span className="flex items-center gap-1.5 font-medium">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: collab.userColor }} />
                      {collab.userName} (You)
                    </span>
                    <span className="rounded bg-[var(--sf-surface-muted)] px-1.5 py-0.5 text-[10px] capitalize">
                      {collab.role}
                    </span>
                  </div>
                  {collab.peers.map((peer) => {
                    const following = collab.followPeerId === peer.clientId;
                    return (
                      <div
                        key={peer.clientId}
                        className="flex items-center justify-between rounded-lg bg-[var(--sf-surface-solid)] px-2.5 py-1.5"
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: peer.color }} />
                          <span>{peer.name}</span>
                          <span className="text-[10px] text-[var(--sf-text-muted)]">({peer.role})</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => collab.setFollowPeerId(following ? null : peer.clientId)}
                          className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium ${
                            following
                              ? 'bg-[var(--sf-accent)] text-white'
                              : 'bg-[var(--sf-surface-muted)] hover:opacity-80'
                          }`}
                        >
                          <UserCheck className="h-3 w-3" />
                          {following ? 'Following' : 'Follow'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Static Read-Only Share Link */}
            <div className="rounded-xl border border-[var(--sf-border)] p-3">
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold">
                <Eye className="h-3.5 w-3.5 text-[var(--sf-accent)]" />
                Shareable Read-Only Snapshot Link
              </div>
              <p className="mb-2 text-[11px] text-[var(--sf-text-muted)]">
                Encodes the entire board into the URL hash—works serverless with zero backend required.
              </p>
              <button
                type="button"
                data-testid="copy-readonly-link-btn"
                onClick={() => void copyText(buildReadOnlySnapshotLink(), 'read-only snapshot link')}
                className="sf-btn flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--sf-border)] py-1.5 font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                <Copy className="h-3.5 w-3.5" /> Copy Read-Only View Link
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
