import { create } from 'zustand';
import type { CollabPeer, CollabRole, RoomConnectionConfig } from '@/types/collab';
import { CollabClient } from '@/collab/CollabClient';
import { generateE2EEKey, sha256Hex } from '@/collab/crypto';
import { generateId } from '@/core/geometry/math';
import { useSceneStore } from './useSceneStore';

const PEER_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

interface CollabState {
  status: 'disconnected' | 'connecting' | 'connected';
  roomId: string | null;
  serverUrl: string;
  userName: string;
  userColor: string;
  role: CollabRole;
  e2eeKey: string | null;
  passwordHash: string | null;
  peers: CollabPeer[];
  followPeerId: number | null;
  commentMode: boolean;
  activeThreadId: string | null;
  client: CollabClient | null;

  setUserName: (name: string) => void;
  setServerUrl: (url: string) => void;
  setRole: (role: CollabRole) => void;
  setCommentMode: (active: boolean) => void;
  setActiveThreadId: (id: string | null) => void;
  setFollowPeerId: (clientId: number | null) => void;
  updateCursor: (cursor: { x: number; y: number } | null) => void;
  startRoom: (options?: {
    roomId?: string;
    role?: CollabRole;
    password?: string;
    passwordHash?: string;
    e2ee?: boolean;
    e2eeKey?: string;
    serverUrl?: string;
  }) => Promise<string>;
  leaveRoom: () => void;
}

function getDefaultCollabServerUrl(): string {
  if (
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}`;
  }
  return 'ws://127.0.0.1:1234';
}

export const useCollabStore = create<CollabState>((set, get) => ({
  status: 'disconnected',
  roomId: null,
  serverUrl: getDefaultCollabServerUrl(),
  userName: `Designer ${Math.floor(Math.random() * 90 + 10)}`,
  userColor: PEER_COLORS[Math.floor(Math.random() * PEER_COLORS.length)],
  role: 'owner',
  e2eeKey: null,
  passwordHash: null,
  peers: [],
  followPeerId: null,
  commentMode: false,
  activeThreadId: null,
  client: null,

  setUserName: (userName) => set({ userName }),
  setServerUrl: (serverUrl) => set({ serverUrl }),
  setRole: (role) => set({ role }),
  setCommentMode: (commentMode) => set({ commentMode }),
  setActiveThreadId: (activeThreadId) => set({ activeThreadId }),

  setFollowPeerId: (followPeerId) => {
    get().client?.setFollowPeerId(followPeerId);
    set({ followPeerId });
  },

  updateCursor: (cursor) => {
    get().client?.updateLocalCursor(cursor);
  },

  startRoom: async (options = {}) => {
    get().client?.disconnect();
    const roomId = options.roomId || `sf-${generateId().slice(0, 8)}`;
    const role = options.role ?? get().role;
    const serverUrl = options.serverUrl || get().serverUrl;
    const passwordHash =
      options.passwordHash ??
      (options.password ? await sha256Hex(options.password) : undefined);
    const e2eeKey =
      options.e2eeKey ?? (options.e2ee ? await generateE2EEKey() : undefined);

    const cfg: RoomConnectionConfig = {
      roomId,
      serverUrl,
      userName: get().userName,
      userColor: get().userColor,
      role,
      passwordHash,
      e2eeKey,
    };

    const client = new CollabClient(cfg, {
      onStatusChange: (status) => set({ status }),
      onPeersChange: (peers) => set({ peers }),
      onFollowUpdate: (viewport, activePageId) => {
        const scene = useSceneStore.getState();
        if (scene.document.activePageId !== activePageId) {
          scene.switchPage(activePageId);
        }
        scene.setViewport(viewport, true);
      },
    });

    set({
      client,
      roomId,
      role,
      serverUrl,
      passwordHash: passwordHash ?? null,
      e2eeKey: e2eeKey ?? null,
      status: 'connecting',
    });

    await client.connect();
    return roomId;
  },

  leaveRoom: () => {
    get().client?.disconnect();
    set({
      client: null,
      roomId: null,
      status: 'disconnected',
      peers: [],
      followPeerId: null,
      e2eeKey: null,
      passwordHash: null,
    });
  },
}));
