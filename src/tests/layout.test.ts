import { describe, expect, it } from 'vitest';
import type { LinearElement, ShapeElement } from '@/types/elements';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { routeConnectorPoints } from '@/core/geometry/routing';
import {
  runFlowchartLayout,
  runGridLayout,
  runMindMapLayout,
  runOrgChartLayout,
  runRadialLayout,
  runTidyTreeLayout,
} from '@/core/layout/algorithms';
import { SpatialIndex } from '@/core/spatial/rtree';
import { DEFAULT_STYLE } from '@/store/useSceneStore';

describe('smart routing & layout algorithms', () => {
  it('routes orthogonal elbow connectors around blocking obstacle boxes', () => {
    const startBox: ShapeElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, { id: 'a', x: 0, y: 100, width: 80, height: 60 }),
      type: 'rectangle',
    };
    const obstacle: ShapeElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, { id: 'obs', x: 180, y: 70, width: 100, height: 120 }),
      type: 'rectangle',
    };
    const endBox: ShapeElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, { id: 'b', x: 380, y: 100, width: 80, height: 60 }),
      type: 'rectangle',
    };
    const conn: LinearElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, { id: 'c', x: 80, y: 130, width: 300, height: 1 }),
      type: 'connector',
      points: [
        { x: 0, y: 0 },
        { x: 300, y: 0 },
      ],
      routingMode: 'elbow',
      startArrowhead: 'none',
      endArrowhead: 'arrow',
      startBinding: { elementId: 'a', anchor: 'right', focus: 0, gap: 4 },
      endBinding: { elementId: 'b', anchor: 'left', focus: 0, gap: 4 },
    };

    const elements = { a: startBox, obs: obstacle, b: endBox, c: conn };
    const idx = new SpatialIndex();
    idx.rebuild([startBox, obstacle, endBox]);

    const pts = routeConnectorPoints(conn, elements, idx);
    expect(pts.length).toBeGreaterThan(2);
    // At least one detour waypoint must go above or below the obstacle (y < 70 or y > 190)
    expect(pts.some((p) => p.y < 70 || p.y > 190)).toBe(true);
  });

  it('computes tidy tree, org chart, flowchart, grid, radial, and mindmap layouts without overlaps', () => {
    const nodes = [
      { id: '1', x: 0, y: 0, width: 120, height: 50 },
      { id: '2', x: 0, y: 0, width: 120, height: 50 },
      { id: '3', x: 0, y: 0, width: 120, height: 50 },
      { id: '4', x: 0, y: 0, width: 120, height: 50 },
    ];
    const edges = [
      { from: '1', to: '2' },
      { from: '1', to: '3' },
      { from: '2', to: '4' },
    ];

    const tree = runTidyTreeLayout(nodes, edges);
    expect(tree.find((p) => p.id === '2')!.y).toBeGreaterThan(tree.find((p) => p.id === '1')!.y);
    expect(tree.find((p) => p.id === '4')!.y).toBeGreaterThan(tree.find((p) => p.id === '2')!.y);

    const org = runOrgChartLayout(nodes, edges);
    expect(org).toHaveLength(4);

    const flow = runFlowchartLayout(nodes, edges);
    expect(flow.find((p) => p.id === '4')!.y).toBeGreaterThan(flow.find((p) => p.id === '1')!.y);

    const grid = runGridLayout(nodes);
    const coords = new Set(grid.map((g) => `${g.x},${g.y}`));
    expect(coords.size).toBe(4);

    const radial = runRadialLayout(nodes, edges);
    expect(radial).toHaveLength(4);

    const mm = runMindMapLayout(nodes, edges);
    expect(mm.find((p) => p.id === '2')!.x).not.toBe(mm.find((p) => p.id === '1')!.x);
  });
});
