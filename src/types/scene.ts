import type { SketchElement } from './elements';

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface GridSettings {
  enabled: boolean;
  type: 'dots' | 'lines';
  size: number;
  snap: boolean;
}

export interface SketchPage {
  id: string;
  name: string;
  backgroundColor: string;
  grid: GridSettings;
  viewport: Viewport;
  elements: Record<string, SketchElement>;
  elementOrder: string[];
}

export interface BinaryAsset {
  id: string;
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
  createdAt: number;
}

export interface CommentReply {
  id: string;
  authorId: string;
  authorName: string;
  authorColor: string;
  text: string;
  mentions: string[];
  createdAt: number;
}

export interface CommentThread {
  id: string;
  pageId: string;
  elementId: string | null;
  x: number;
  y: number;
  resolved: boolean;
  createdAt: number;
  replies: CommentReply[];
}

export interface NamedSnapshot {
  id: string;
  name: string;
  createdAt: number;
  authorName: string;
  pageId: string;
  elements: Record<string, SketchElement>;
  elementOrder: string[];
}

export interface SketchForgeDocument {
  type: 'sketchforge';
  version: number;
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  activePageId: string;
  pages: SketchPage[];
  assets: Record<string, BinaryAsset>;
  comments: CommentThread[];
  snapshots: NamedSnapshot[];
}

export interface HistoryEntry {
  id: string;
  label: string;
  timestamp: number;
  elements: Record<string, SketchElement>;
  elementOrder: string[];
  selectedIds: string[];
}
