import { describe, expect, it } from 'vitest';
import type { ShapeElement } from '@/types/elements';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { SpatialIndex } from '@/core/spatial/rtree';
import { DEFAULT_STYLE } from '@/store/useSceneStore';

describe('SpatialIndex R-tree', () => {
  it('indexes 10,000 elements and culls viewport queries rapidly', () => {
    const elements: ShapeElement[] = [];
    for (let i = 0; i < 10000; i++) {
      const col = i % 100;
      const row = Math.floor(i / 100);
      elements.push({
        ...createBaseElementProps('p1', DEFAULT_STYLE, {
          id: `el-${i}`,
          x: col * 120,
          y: row * 120,
          width: 80,
          height: 60,
        }),
        type: 'rectangle',
      });
    }

    const idx = new SpatialIndex();
    const t0 = performance.now();
    idx.rebuild(elements);
    const rebuildMs = performance.now() - t0;

    expect(idx.size).toBe(10000);
    expect(rebuildMs).toBeLessThan(500);

    const q0 = performance.now();
    const visible = idx.queryRect(0, 0, 500, 500);
    const queryMs = performance.now() - q0;
    expect(visible.length).toBeGreaterThan(0);
    expect(visible.length).toBeLessThan(40);
    expect(queryMs).toBeLessThan(20);

    idx.remove('el-0');
    expect(idx.size).toBe(9999);
    idx.upsert(elements[0]);
    expect(idx.size).toBe(10000);
  });
});
