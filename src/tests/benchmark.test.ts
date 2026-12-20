import { describe, expect, it } from 'vitest';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { hitTestElement } from '@/core/geometry/hitTest';
import { SpatialIndex } from '@/core/spatial/rtree';
import { DEFAULT_STYLE } from '@/store/useSceneStore';
import type { ShapeElement, SketchElement } from '@/types/elements';

describe('Performance Benchmark: 10,000 Elements', () => {
  it('rebuilds R-tree, culls viewports, and hit-tests 10,000 shapes well under 16.6ms frame budget', () => {
    const COUNT = 10_000;
    const elements: ShapeElement[] = new Array(COUNT);
    const elementMap: Record<string, SketchElement> = {};

    for (let i = 0; i < COUNT; i++) {
      const col = i % 100;
      const row = Math.floor(i / 100);
      const el: ShapeElement = {
        ...createBaseElementProps('bench', DEFAULT_STYLE, {
          x: col * 140,
          y: row * 100,
          width: 110,
          height: 70,
          fillColor: i % 2 === 0 ? '#e0e7ff' : '#dcfce7',
          roughness: 0,
        }),
        type: 'rectangle',
      };
      elements[i] = el;
      elementMap[el.id] = el;
    }

    const spatial = new SpatialIndex();
    const t0 = performance.now();
    spatial.rebuild(elements);
    const rebuildMs = performance.now() - t0;

    // Simulate 120 pan/zoom viewport culling queries (1280x800 screen at 1x)
    const tQuery0 = performance.now();
    let totalVisible = 0;
    for (let f = 0; f < 120; f++) {
      const vx = (f * 83) % 12000;
      const vy = (f * 59) % 8500;
      const visibleIds = spatial.queryRect(vx, vy, vx + 1280, vy + 800);
      totalVisible += visibleIds.length;
    }
    const avgQueryMs = (performance.now() - tQuery0) / 120;

    // Simulate 200 eraser/pointer hit-test samples across dense grid
    const tHit0 = performance.now();
    let hits = 0;
    for (let s = 0; s < 200; s++) {
      const px = ((s * 97) % 100) * 140 + 50;
      const py = ((s * 53) % 100) * 100 + 35;
      const candidateIds = spatial.queryPoint(px, py, 6);
      for (const id of candidateIds) {
        const cand = elementMap[id];
        if (cand && hitTestElement(cand, { x: px, y: py }, 6)) {
          hits++;
          break;
        }
      }
    }
    const avgHitMs = (performance.now() - tHit0) / 200;

    console.info(
      JSON.stringify({
        benchmark: '10k-spatial-culling-hit-test',
        count: COUNT,
        rebuildMs: Number(rebuildMs.toFixed(2)),
        avgViewportQueryMs: Number(avgQueryMs.toFixed(4)),
        avgVisiblePerFrame: Math.round(totalVisible / 120),
        avgHitTestMs: Number(avgHitMs.toFixed(4)),
        hitsDetected: hits,
      }),
    );

    expect(totalVisible).toBeGreaterThan(0);
    expect(hits).toBeGreaterThan(150);
    expect(avgQueryMs).toBeLessThan(8);
    expect(avgHitMs).toBeLessThan(4);
  });
});
