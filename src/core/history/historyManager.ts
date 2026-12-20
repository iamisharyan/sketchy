import type { SketchElement } from '@/types/elements';
import type { HistoryEntry } from '@/types/scene';
import { generateId } from '@/core/geometry/math';

export interface PageHistoryState {
  entries: HistoryEntry[];
  cursor: number;
}

const MAX_HISTORY_ENTRIES = 80;

export function createInitialHistory(
  elements: Record<string, SketchElement>,
  elementOrder: string[],
  selectedIds: string[] = [],
  label = 'Initial state',
): PageHistoryState {
  return {
    entries: [
      {
        id: generateId(),
        label,
        timestamp: Date.now(),
        elements: { ...elements },
        elementOrder: [...elementOrder],
        selectedIds: [...selectedIds],
      },
    ],
    cursor: 0,
  };
}

export function pushHistoryEntry(
  state: PageHistoryState,
  label: string,
  elements: Record<string, SketchElement>,
  elementOrder: string[],
  selectedIds: string[],
): PageHistoryState {
  const truncated = state.entries.slice(0, state.cursor + 1);
  const nextEntry: HistoryEntry = {
    id: generateId(),
    label,
    timestamp: Date.now(),
    elements: { ...elements },
    elementOrder: [...elementOrder],
    selectedIds: [...selectedIds],
  };
  let nextEntries = [...truncated, nextEntry];
  if (nextEntries.length > MAX_HISTORY_ENTRIES) {
    nextEntries = nextEntries.slice(nextEntries.length - MAX_HISTORY_ENTRIES);
  }
  return {
    entries: nextEntries,
    cursor: nextEntries.length - 1,
  };
}

export function canUndo(state: PageHistoryState | undefined): boolean {
  return !!state && state.cursor > 0;
}

export function canRedo(state: PageHistoryState | undefined): boolean {
  return !!state && state.cursor < state.entries.length - 1;
}

export function undoHistory(state: PageHistoryState): {
  nextState: PageHistoryState;
  entry: HistoryEntry | null;
} {
  if (!canUndo(state)) return { nextState: state, entry: null };
  const nextCursor = state.cursor - 1;
  return {
    nextState: { ...state, cursor: nextCursor },
    entry: state.entries[nextCursor] ?? null,
  };
}

export function redoHistory(state: PageHistoryState): {
  nextState: PageHistoryState;
  entry: HistoryEntry | null;
} {
  if (!canRedo(state)) return { nextState: state, entry: null };
  const nextCursor = state.cursor + 1;
  return {
    nextState: { ...state, cursor: nextCursor },
    entry: state.entries[nextCursor] ?? null,
  };
}

export function jumpToHistoryIndex(
  state: PageHistoryState,
  index: number,
): {
  nextState: PageHistoryState;
  entry: HistoryEntry | null;
} {
  if (index < 0 || index >= state.entries.length) {
    return { nextState: state, entry: null };
  }
  return {
    nextState: { ...state, cursor: index },
    entry: state.entries[index] ?? null,
  };
}
