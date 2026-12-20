import { describe, expect, it } from 'vitest';
import type { ShapeElement } from '@/types/elements';
import { getElementBounds, getCombinedBounds } from '@/core/geometry/bounds';
import { alignElements, createBaseElementProps, distributeElements, flipElement } from '@/core/geometry/elementOps';
import { getRegularPolygonVertices, getStarVertices, rotatePoint } from '@/core/geometry/math';
import { computeSmartGuides } from '@/core/geometry/snap';
import { SpatialIndex } from '@/core/spatial/rtree';
import { DEFAULT_STYLE } from '@/store/useSceneStore';

function makeRect(id: string, x: number, y: number, width: number, height: number, angle = 0): ShapeElement {
  return {
    ...createBaseElementProps('page-1', DEFAULT_STYLE, { id, x, y, width, height, angle }),
    type: 'rectangle',
  };
}

describe('geometry & element ops', () => {
  it('computes rotated bounding boxes accurately', () => {
    const rect = makeRect('r1', 0, 0, 100, 40, Math.PI / 2);
    const b = getElementBounds(rect);
    expect(b.width).toBeCloseTo(40, 3);
    expect(b.height).toBeCloseTo(100, 3);
    expect(b.cx).toBeCloseTo(50, 3);
    expect(b.cy).toBeCloseTo(20, 3);
  });

  it('generates regular polygon and star vertices', () => {
    const pentagon = getRegularPolygonVertices(0, 0, 100, 100, 5);
    expect(pentagon).toHaveLength(5);
    const star = getStarVertices(0, 0, 100, 100, 5, 0.45);
    expect(star).toHaveLength(10);
  });

  it('rotates a point around center', () => {
    const p = rotatePoint({ x: 10, y: 0 }, { x: 0, y: 0 }, Math.PI / 2);
    expect(p.x).toBeCloseTo(0, 5);
    expect(p.y).toBeCloseTo(10, 5);
  });

  it('aligns and distributes elements correctly', () => {
    const a = makeRect('a', 0, 0, 40, 40);
    const b = makeRect('b', 100, 30, 40, 40);
    const c = makeRect('c', 300, 60, 40, 40);

    const alignedTop = alignElements([a, b, c], 'top');
    expect(alignedTop.map((e) => e.y)).toEqual([0, 0, 0]);

    const distH = distributeElements([a, b, c], 'horizontal');
    expect(distH[0].x).toBe(0);
    expect(distH[1].x).toBe(150);
    expect(distH[2].x).toBe(300);
  });

  it('flips elements around a shared pivot', () => {
    const r = makeRect('r', 10, 20, 40, 30);
    const flipped = flipElement(r, 'horizontal', { x: 100, y: 35 });
    expect(flipped.x).toBe(150);
  });

  it('computes smart alignment guides with distance label', () => {
    const anchor = makeRect('anchor', 100, 100, 80, 60);
    const moving = makeRect('moving', 103, 220, 80, 60);
    const idx = new SpatialIndex();
    idx.rebuild([anchor, moving]);

    const res = computeSmartGuides(
      getCombinedBounds([moving])!,
      new Set(['moving']),
      { anchor, moving },
      idx,
      1,
    );
    expect(res.dx).toBeCloseTo(-3, 5);
    expect(res.guides.some((g) => g.orientation === 'vertical' && g.distanceLabel === '60px')).toBe(true);
  });
});
