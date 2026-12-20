export type CollabRole = 'owner' | 'editor' | 'commenter' | 'viewer';

export interface CollabPeer {
  clientId: number;
  name: string;
  color: string;
  role: CollabRole;
  cursor: { x: number; y: number } | null;
  viewport: { x: number; y: number; zoom: number } | null;
  activePageId: string;
  lastActive: number;
}

export interface RoomConnectionConfig {
  roomId: string;
  serverUrl: string;
  userName: string;
  userColor: string;
  role: CollabRole;
  passwordHash?: string;
  e2eeKey?: string;
}
