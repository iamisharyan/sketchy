import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { SketchForgeDocument } from '@/types/scene';
import type { BoardFolder, BoardMeta } from '@/types/tools';

interface SketchForgeDB extends DBSchema {
  boards: {
    key: string;
    value: SketchForgeDocument;
  };
  boardMeta: {
    key: string;
    value: BoardMeta;
    indexes: { 'by-updated': number; 'by-folder': string };
  };
  folders: {
    key: string;
    value: BoardFolder;
  };
  recovery: {
    key: string;
    value: {
      id: string;
      boardId: string;
      timestamp: number;
      document: SketchForgeDocument;
      dirty: boolean;
    };
  };
  preferences: {
    key: string;
    value: { key: string; value: unknown };
  };
}

const DB_NAME = 'sketchforge-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<SketchForgeDB>> | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

async function getDb(): Promise<IDBPDatabase<SketchForgeDB> | null> {
  if (!hasIndexedDb()) return null;
  if (!dbPromise) {
    dbPromise = openDB<SketchForgeDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('boards')) {
          db.createObjectStore('boards', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('boardMeta')) {
          const metaStore = db.createObjectStore('boardMeta', { keyPath: 'id' });
          metaStore.createIndex('by-updated', 'updatedAt');
          metaStore.createIndex('by-folder', 'folderId');
        }
        if (!db.objectStoreNames.contains('folders')) {
          db.createObjectStore('folders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('recovery')) {
          db.createObjectStore('recovery', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('preferences')) {
          db.createObjectStore('preferences', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export function extractBoardMeta(
  doc: SketchForgeDocument,
  existing?: Partial<BoardMeta>,
): BoardMeta {
  let elementCount = 0;
  for (const page of doc.pages) {
    for (const id of page.elementOrder) {
      if (page.elements[id] && !page.elements[id].isDeleted) {
        elementCount++;
      }
    }
  }
  return {
    id: doc.id,
    name: doc.name,
    folderId: existing?.folderId ?? null,
    starred: existing?.starred ?? false,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    thumbnail: existing?.thumbnail,
    elementCount,
    pageCount: doc.pages.length,
  };
}

export async function saveBoardToDb(
  doc: SketchForgeDocument,
  thumbnail?: string,
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const existingMeta = await db.get('boardMeta', doc.id);
  const meta = extractBoardMeta(doc, {
    folderId: existingMeta?.folderId ?? null,
    starred: existingMeta?.starred ?? false,
    thumbnail: thumbnail ?? existingMeta?.thumbnail,
  });
  const tx = db.transaction(['boards', 'boardMeta', 'recovery'], 'readwrite');
  await tx.objectStore('boards').put(doc);
  await tx.objectStore('boardMeta').put(meta);
  await tx.objectStore('recovery').put({
    id: 'latest',
    boardId: doc.id,
    timestamp: Date.now(),
    document: doc,
    dirty: false,
  });
  await tx.done;
}

export async function writeCrashRecoverySnapshot(doc: SketchForgeDocument): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put('recovery', {
    id: 'latest',
    boardId: doc.id,
    timestamp: Date.now(),
    document: doc,
    dirty: true,
  });
}

export async function readCrashRecoverySnapshot(): Promise<{
  boardId: string;
  timestamp: number;
  document: SketchForgeDocument;
  dirty: boolean;
} | null> {
  const db = await getDb();
  if (!db) return null;
  const rec = await db.get('recovery', 'latest');
  return rec ?? null;
}

export async function loadBoardFromDb(boardId: string): Promise<SketchForgeDocument | null> {
  const db = await getDb();
  if (!db) return null;
  return (await db.get('boards', boardId)) ?? null;
}

export async function listBoardMetas(): Promise<BoardMeta[]> {
  const db = await getDb();
  if (!db) return [];
  const all = await db.getAll('boardMeta');
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function updateBoardMeta(
  boardId: string,
  patch: Partial<Pick<BoardMeta, 'name' | 'folderId' | 'starred' | 'thumbnail'>>,
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const existing = await db.get('boardMeta', boardId);
  if (!existing) return;
  await db.put('boardMeta', { ...existing, ...patch });
  if (patch.name) {
    const doc = await db.get('boards', boardId);
    if (doc) {
      await db.put('boards', { ...doc, name: patch.name, updatedAt: Date.now() });
    }
  }
}

export async function deleteBoardFromDb(boardId: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const tx = db.transaction(['boards', 'boardMeta'], 'readwrite');
  await tx.objectStore('boards').delete(boardId);
  await tx.objectStore('boardMeta').delete(boardId);
  await tx.done;
}

export async function listFolders(): Promise<BoardFolder[]> {
  const db = await getDb();
  if (!db) return [];
  return db.getAll('folders');
}

export async function saveFolder(folder: BoardFolder): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put('folders', folder);
}

export async function deleteFolder(folderId: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const metas = await db.getAll('boardMeta');
  const tx = db.transaction(['folders', 'boardMeta'], 'readwrite');
  await tx.objectStore('folders').delete(folderId);
  for (const m of metas) {
    if (m.folderId === folderId) {
      await tx.objectStore('boardMeta').put({ ...m, folderId: null });
    }
  }
  await tx.done;
}

export async function savePreference<T>(key: string, value: T): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put('preferences', { key, value });
}

export async function loadPreference<T>(key: string): Promise<T | null> {
  const db = await getDb();
  if (!db) return null;
  const row = await db.get('preferences', key);
  return row ? (row.value as T) : null;
}
