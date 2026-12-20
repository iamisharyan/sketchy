import { describe, expect, it } from 'vitest';
import type { ShapeElement } from '@/types/elements';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import {
  canRedo,
  canUndo,
  createInitialHistory,
  jumpToHistoryIndex,
  pushHistoryEntry,
  redoHistory,
  undoHistory,
} from '@/core/history/historyManager';
import { DEFAULT_STYLE } from '@/store/useSceneStore';

function rect(id: string): ShapeElement {
  return {
    ...createBaseElementProps('p1', DEFAULT_STYLE, { id, x: 0, y: 0, width: 50, height: 50 }),
    type: 'rectangle',
  };
}

describe('historyManager', () => {
  it('supports undo, redo, branch truncation, and direct jump', () => {
    let h = createInitialHistory({}, []);
    expect(canUndo(h)).toBe(false);

    const r1 = rect('r1');
    const r2 = rect('r2');
    h = pushHistoryEntry(h, 'Add r1', { r1 }, ['r1'], ['r1']);
    h = pushHistoryEntry(h, 'Add r2', { r1, r2 }, ['r1', 'r2'], ['r2']);
    expect(canUndo(h)).toBe(true);
    expect(canRedo(h)).toBe(false);

    const u1 = undoHistory(h);
    h = u1.nextState;
    expect(u1.entry?.elementOrder).toEqual(['r1']);
    expect(canRedo(h)).toBe(true);

    const re1 = redoHistory(h);
    h = re1.nextState;
    expect(re1.entry?.elementOrder).toEqual(['r1', 'r2']);

    const jumped = jumpToHistoryIndex(h, 0);
    h = jumped.nextState;
    expect(jumped.entry?.elementOrder).toEqual([]);

    const r3 = rect('r3');
    h = pushHistoryEntry(h, 'Add r3', { r3 }, ['r3'], ['r3']);
    expect(h.entries).toHaveLength(2);
    expect(canRedo(h)).toBe(false);
  });
});
