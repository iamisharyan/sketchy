import { describe, expect, it } from 'vitest';
import type { FreehandElement, LinearElement, ShapeElement } from '@/types/elements';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import {
  elementIntersectsSegment,
  hitTestElement,
  hitTestTopElement,
  queryLassoElements,
} from '@/core/geometry/hitTest';
import { SpatialIndex } from '@/core/spatial/rtree';
import { DEFAULT_STYLE } from '@/store/useSceneStore';

describe('hit testing & lasso & eraser intersection', () => {
  it('hit-tests filled and unfilled shapes including rotation', () => {
    const filledEllipse: ShapeElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, {
        id: 'e1',
        x: 100,
        y: 100,
        width: 120,
        height: 80,
        fillColor: '#bfdbfe',
        fillStyle: 'solid',
      }),
      type: 'ellipse',
    };
    expect(hitTestElement(filledEllipse, { x: 160, y: 140 })).toBe(true);
    expect(hitTestElement(filledEllipse, { x: 102, y: 102 })).toBe(false);

    const rotatedRect: ShapeElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, {
        id: 'r1',
        x: 0,
        y: 0,
        width: 100,
        height: 20,
        angle: Math.PI / 2,
        fillColor: '#e0e7ff',
        fillStyle: 'solid',
      }),
      type: 'rectangle',
    };
    // Center is (50, 10). When rotated 90 deg, extends vertically around x=50, y=-40..60
    expect(hitTestElement(rotatedRect, { x: 50, y: 50 })).toBe(true);
    expect(hitTestElement(rotatedRect, { x: 95, y: 10 })).toBe(false);
  });

  it('hit-tests elbow connectors and freehand strokes', () => {
    const conn: LinearElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, {
        id: 'c1',
        x: 0,
        y: 0,
        width: 200,
        height: 100,
        fillStyle: 'none',
        fillColor: 'transparent',
      }),
      type: 'connector',
      points: [
        { x: 0, y: 0 },
        { x: 200, y: 100 },
      ],
      routingMode: 'elbow',
      startArrowhead: 'none',
      endArrowhead: 'arrow',
    };
    // Elbow goes (0,0) -> (100,0) -> (100,100) -> (200,100)
    expect(hitTestElement(conn, { x: 100, y: 50 }, 6)).toBe(true);
    expect(hitTestElement(conn, { x: 20, y: 80 }, 6)).toBe(false);

    const stroke: FreehandElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, {
        id: 'f1',
        x: 50,
        y: 50,
        width: 100,
        height: 100,
        fillStyle: 'none',
        fillColor: 'transparent',
      }),
      type: 'freehand',
      points: [
        { x: 0, y: 0, pressure: 0.5 },
        { x: 100, y: 100, pressure: 0.5 },
      ],
      simulatePressure: true,
    };
    expect(elementIntersectsSegment(stroke, { x: 120, y: 80 }, { x: 80, y: 120 })).toBe(true);
  });

  it('respects z-order and lasso polygon queries', () => {
    const back: ShapeElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, {
        id: 'back',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        fillStyle: 'solid',
        fillColor: '#fff',
      }),
      type: 'rectangle',
    };
    const front: ShapeElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, {
        id: 'front',
        x: 20,
        y: 20,
        width: 100,
        height: 100,
        fillStyle: 'solid',
        fillColor: '#fff',
      }),
      type: 'rectangle',
    };
    const elements = { back, front };
    const order = ['back', 'front'];
    const idx = new SpatialIndex();
    idx.rebuild([back, front]);

    const top = hitTestTopElement({ x: 50, y: 50 }, elements, order, idx, 1);
    expect(top?.id).toBe('front');

    const lasso = [
      { x: 15, y: 15 },
      { x: 130, y: 15 },
      { x: 130, y: 130 },
      { x: 15, y: 130 },
    ];
    const lassoHits = queryLassoElements(lasso, elements, order, idx);
    expect(lassoHits).toContain('front');
  });
});
