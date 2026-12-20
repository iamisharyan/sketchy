import { IndexeddbPersistence } from 'y-indexeddb';
import { WebsocketProvider } from 'y-websocket';
import * as Y from 'yjs';
import type { CollabPeer, CollabRole, RoomConnectionConfig } from '@/types/collab';
import type { SketchElement } from '@/types/elements';
import type { CommentThread, NamedSnapshot, Viewport } from '@/types/scene';
import { useSceneStore } from '@/store/useSceneStore';
import {
  decryptJsonPayload,
  encryptJsonPayload,
  type EncryptedEnvelope,
} from './crypto';

export interface CollabCallbacks {
  onStatusChange: (status: 'disconnected' | 'connecting' | 'connected') => void;
  onPeersChange: (peers: CollabPeer[]) => void;
  onFollowUpdate: (viewport: Viewport, activePageId: string) => void;
}

function isEncryptedEnvelope(v: unknown): v is EncryptedEnvelope {
  return Boolean(v && typeof v === 'object' && (v as { e2ee?: number }).e2ee === 1);
}

export class CollabClient {
  private ydoc: Y.Doc;
  private idb: IndexeddbPersistence | null = null;
  private wsProvider: WebsocketProvider | null = null;
  private yElements: Y.Map<string>;
  private yOrder: Y.Map<string>;
  private yComments: Y.Map<string>;
  private ySnapshots: Y.Map<string>;
  private unsubScene: (() => void) | null = null;
  private isApplyingRemote = false;
  private config: RoomConnectionConfig;
  private callbacks: CollabCallbacks;
  private followPeerId: number | null = null;
  private lastSyncedCounter = -1;

  constructor(config: RoomConnectionConfig, callbacks: CollabCallbacks) {
    this.config = config;
    this.callbacks = callbacks;
    this.ydoc = new Y.Doc();
    this.yElements = this.ydoc.getMap<string>('elements');
    this.yOrder = this.ydoc.getMap<string>('order');
    this.yComments = this.ydoc.getMap<string>('comments');
    this.ySnapshots = this.ydoc.getMap<string>('snapshots');
  }

  public setFollowPeerId(clientId: number | null): void {
    this.followPeerId = clientId;
  }

  private async encodeValue(obj: unknown): Promise<string> {
    const json = JSON.stringify(obj);
    if (!this.config.e2eeKey) return json;
    const env = await encryptJsonPayload(this.config.e2eeKey, json);
    return JSON.stringify(env);
  }

  private async decodeValue<T>(raw: string): Promise<T | null> {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isEncryptedEnvelope(parsed)) {
        if (!this.config.e2eeKey) return null;
        const plain = await decryptJsonPayload(this.config.e2eeKey, parsed);
        return JSON.parse(plain) as T;
      }
      return parsed as T;
    } catch {
      return null;
    }
  }

  public async connect(): Promise<void> {
    this.callbacks.onStatusChange('connecting');

    if (typeof indexedDB !== 'undefined') {
      this.idb = new IndexeddbPersistence(`sketchforge-room-${this.config.roomId}`, this.ydoc);
      await this.idb.whenSynced;
    }

    const params: Record<string, string> = {
      role: this.config.role,
    };
    if (this.config.passwordHash) params.pw = this.config.passwordHash;

    this.wsProvider = new WebsocketProvider(
      this.config.serverUrl,
      this.config.roomId,
      this.ydoc,
      { params },
    );

    this.wsProvider.on('status', (ev: { status: 'connected' | 'disconnected' | 'connecting' }) => {
      this.callbacks.onStatusChange(ev.status);
    });

    // Publish initial awareness
    const page = useSceneStore.getState().getActivePage();
    this.wsProvider.awareness.setLocalStateField('user', {
      name: this.config.userName,
      color: this.config.userColor,
      role: this.config.role,
      cursor: null,
      viewport: page.viewport,
      activePageId: page.id,
      lastActive: Date.now(),
    });

    this.wsProvider.awareness.on('change', () => {
      if (!this.wsProvider) return;
      const peers: CollabPeer[] = [];
      const selfId = this.ydoc.clientID;
      for (const [cid, state] of this.wsProvider.awareness.getStates().entries()) {
        const u = (state as { user?: Partial<CollabPeer> }).user;
        if (!u) continue;
        const peer: CollabPeer = {
          clientId: cid,
          name: u.name || 'Guest',
          color: u.color || '#4f46e5',
          role: (u.role as CollabRole) || 'editor',
          cursor: u.cursor ?? null,
          viewport: u.viewport ?? null,
          activePageId: u.activePageId || page.id,
          lastActive: u.lastActive ?? Date.now(),
        };
        if (cid !== selfId) {
          peers.push(peer);
          if (this.followPeerId === cid && peer.viewport) {
            this.callbacks.onFollowUpdate(peer.viewport, peer.activePageId);
          }
        }
      }
      this.callbacks.onPeersChange(peers);
    });

    // Apply incoming Yjs updates to Zustand scene store
    const syncRemoteToStore = async () => {
      if (this.isApplyingRemote) return;
      const remotePageIds = Array.from(this.yOrder.keys());
      if (remotePageIds.length === 0) return;

      const comments: CommentThread[] = [];
      for (const rawC of this.yComments.values()) {
        const c = await this.decodeValue<CommentThread>(rawC);
        if (c) comments.push(c);
      }

      const snapshots: NamedSnapshot[] = [];
      for (const rawS of this.ySnapshots.values()) {
        const s = await this.decodeValue<NamedSnapshot>(rawS);
        if (s) snapshots.push(s);
      }

      this.isApplyingRemote = true;
      try {
        const scene = useSceneStore.getState();
        for (const pageId of remotePageIds) {
          const orderRaw = this.yOrder.get(pageId);
          const nextOrder = orderRaw ? await this.decodeValue<string[]>(orderRaw) : null;
          if (!nextOrder) continue;

          const nextElements: Record<string, SketchElement> = {};
          for (const elId of nextOrder) {
            const raw = this.yElements.get(`${pageId}:${elId}`);
            if (!raw) continue;
            const decoded = await this.decodeValue<SketchElement>(raw);
            if (decoded) nextElements[elId] = decoded;
          }

          scene.applyRemotePageState(
            pageId,
            nextElements,
            nextOrder,
            comments.length > 0 ? comments : undefined,
            snapshots.length > 0 ? snapshots : undefined,
          );
        }
      } finally {
        this.isApplyingRemote = false;
      }
    };

    this.ydoc.on('afterTransaction', (tr) => {
      if (tr.origin !== 'local') {
        void syncRemoteToStore();
      }
    });

    this.wsProvider.on('sync', (isSynced: boolean) => {
      if (!isSynced) return;
      if (this.yOrder.size === 0 && this.config.role === 'owner') {
        void this.pushLocalSceneToYjs().then(() => this.pushCommentsAndSnapshotsToYjs());
      } else if (this.yOrder.size > 0) {
        void syncRemoteToStore();
      }
    });

    // If owner already has local elements before WS finishes initial sync, seed immediately too
    if (this.yOrder.size === 0 && this.config.role === 'owner') {
      await this.pushLocalSceneToYjs();
      await this.pushCommentsAndSnapshotsToYjs();
    } else if (this.yOrder.size > 0) {
      await syncRemoteToStore();
    }

    // Watch local store mutations and broadcast to Yjs
    this.unsubScene = useSceneStore.subscribe((state) => {
      if (this.isApplyingRemote) return;
      if (state.staticDirtyCounter !== this.lastSyncedCounter) {
        this.lastSyncedCounter = state.staticDirtyCounter;
        if (this.config.role === 'owner' || this.config.role === 'editor') {
          void this.pushLocalSceneToYjs();
        }
      }
      void this.pushCommentsAndSnapshotsToYjs();
      // Update viewport awareness for follow mode
      if (this.wsProvider) {
        const curPage = state.getActivePage();
        const prev = (this.wsProvider.awareness.getLocalState() as { user?: CollabPeer })?.user;
        if (prev) {
          this.wsProvider.awareness.setLocalStateField('user', {
            ...prev,
            viewport: curPage.viewport,
            activePageId: curPage.id,
          });
        }
      }
    });
  }

  public updateLocalCursor(cursor: { x: number; y: number } | null): void {
    if (!this.wsProvider) return;
    const prev = (this.wsProvider.awareness.getLocalState() as { user?: CollabPeer })?.user;
    if (!prev) return;
    this.wsProvider.awareness.setLocalStateField('user', {
      ...prev,
      cursor,
      lastActive: Date.now(),
    });
  }

  public async pushLocalSceneToYjs(): Promise<void> {
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const encodedEntries: [string, string][] = [];
    for (const id of page.elementOrder) {
      const el = page.elements[id];
      if (!el) continue;
      encodedEntries.push([`${page.id}:${id}`, await this.encodeValue(el)]);
    }
    const orderEnc = await this.encodeValue(page.elementOrder);

    this.ydoc.transact(() => {
      for (const [k, v] of encodedEntries) {
        if (this.yElements.get(k) !== v) this.yElements.set(k, v);
      }
      if (this.yOrder.get(page.id) !== orderEnc) this.yOrder.set(page.id, orderEnc);
    }, 'local');
  }

  public async pushCommentsAndSnapshotsToYjs(): Promise<void> {
    const doc = useSceneStore.getState().document;
    const commentEntries: [string, string][] = [];
    for (const c of doc.comments) {
      commentEntries.push([c.id, await this.encodeValue(c)]);
    }
    const snapEntries: [string, string][] = [];
    for (const s of doc.snapshots) {
      snapEntries.push([s.id, await this.encodeValue(s)]);
    }

    this.ydoc.transact(() => {
      if (this.config.role !== 'viewer') {
        for (const [k, v] of commentEntries) {
          if (this.yComments.get(k) !== v) this.yComments.set(k, v);
        }
      }
      if (this.config.role === 'owner' || this.config.role === 'editor') {
        for (const [k, v] of snapEntries) {
          if (this.ySnapshots.get(k) !== v) this.ySnapshots.set(k, v);
        }
      }
    }, 'local');
  }

  public disconnect(): void {
    this.unsubScene?.();
    this.unsubScene = null;
    this.wsProvider?.destroy();
    this.wsProvider = null;
    void this.idb?.destroy();
    this.idb = null;
    this.ydoc.destroy();
    this.callbacks.onStatusChange('disconnected');
    this.callbacks.onPeersChange([]);
  }
}
