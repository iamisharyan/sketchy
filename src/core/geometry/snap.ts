import type { SketchElement } from '@/types/elements';
import type { AlignmentGuide } from '@/types/tools';
import type { SpatialIndex } from '@/core/spatial/rtree';
import { getElementBounds, type Bounds } from './bounds';

export function snapValueToGrid(value: number, gridSize: number): number {
  if (gridSize <= 0) return value;
  return Math.round(value / gridSize) * gridSize;
}

export interface SnapResult {
  dx: number;
  dy: number;
  guides: AlignmentGuide[];
}

export function computeSmartGuides(
  movingBounds: Bounds,
  movingIds: Set<string>,
  elements: Record<string, SketchElement>,
  spatialIndex: SpatialIndex,
  zoom: number,
  options?: { gridSnap?: boolean; gridSize?: number },
): SnapResult {
  const threshold = 6 / Math.max(zoom, 0.25);
  const searchPad = 600;
  const candidateIds = spatialIndex.queryRect(
    movingBounds.minX - searchPad,
    movingBounds.minY - searchPad,
    movingBounds.maxX + searchPad,
    movingBounds.maxY + searchPad,
  );

  let bestDx: number | null = null;
  let bestDxDist = threshold;
  let bestDy: number | null = null;
  let bestDyDist = threshold;

  const movingXEdges = [movingBounds.minX, movingBounds.cx, movingBounds.maxX];
  const movingYEdges = [movingBounds.minY, movingBounds.cy, movingBounds.maxY];

  const candidateBounds: Bounds[] = [];
  for (const id of candidateIds) {
    if (movingIds.has(id)) continue;
    const el = elements[id];
    if (!el || el.isDeleted || !el.visible) continue;
    const b = getElementBounds(el);
    candidateBounds.push(b);

    const targetXEdges = [b.minX, b.cx, b.maxX];
    for (const mx of movingXEdges) {
      for (const tx of targetXEdges) {
        const diff = tx - mx;
        const abs = Math.abs(diff);
        if (abs < bestDxDist) {
          bestDxDist = abs;
          bestDx = diff;
        }
      }
    }

    const targetYEdges = [b.minY, b.cy, b.maxY];
    for (const my of movingYEdges) {
      for (const ty of targetYEdges) {
        const diff = ty - my;
        const abs = Math.abs(diff);
        if (abs < bestDyDist) {
          bestDyDist = abs;
          bestDy = diff;
        }
      }
    }
  }

  let dx = bestDx ?? 0;
  let dy = bestDy ?? 0;

  if (options?.gridSnap && options.gridSize) {
    if (bestDx === null) {
      dx = snapValueToGrid(movingBounds.minX, options.gridSize) - movingBounds.minX;
    }
    if (bestDy === null) {
      dy = snapValueToGrid(movingBounds.minY, options.gridSize) - movingBounds.minY;
    }
  }

  const snappedBounds: Bounds = {
    minX: movingBounds.minX + dx,
    minY: movingBounds.minY + dy,
    maxX: movingBounds.maxX + dx,
    maxY: movingBounds.maxY + dy,
    width: movingBounds.width,
    height: movingBounds.height,
    cx: movingBounds.cx + dx,
    cy: movingBounds.cy + dy,
  };

  const guides: AlignmentGuide[] = [];
  const matchEps = 0.5;
  const snappedX = [snappedBounds.minX, snappedBounds.cx, snappedBounds.maxX];
  const snappedY = [snappedBounds.minY, snappedBounds.cy, snappedBounds.maxY];

  for (const b of candidateBounds) {
    const targetX = [b.minX, b.cx, b.maxX];
    for (const sx of snappedX) {
      for (const tx of targetX) {
        if (Math.abs(sx - tx) <= matchEps) {
          const start = Math.min(snappedBounds.minY, b.minY);
          const end = Math.max(snappedBounds.maxY, b.maxY);
          const gap =
            snappedBounds.minY > b.maxY
              ? Math.round(snappedBounds.minY - b.maxY)
              : b.minY > snappedBounds.maxY
                ? Math.round(b.minY - snappedBounds.maxY)
                : undefined;
          guides.push({
            orientation: 'vertical',
            position: tx,
            start,
            end,
            distance: gap,
            distanceLabel: gap !== undefined && gap > 0 ? `${gap}px` : undefined,
          });
        }
      }
    }

    const targetY = [b.minY, b.cy, b.maxY];
    for (const sy of snappedY) {
      for (const ty of targetY) {
        if (Math.abs(sy - ty) <= matchEps) {
          const start = Math.min(snappedBounds.minX, b.minX);
          const end = Math.max(snappedBounds.maxX, b.maxX);
          const gap =
            snappedBounds.minX > b.maxX
              ? Math.round(snappedBounds.minX - b.maxX)
              : b.minX > snappedBounds.maxX
                ? Math.round(b.minX - snappedBounds.maxX)
                : undefined;
          guides.push({
            orientation: 'horizontal',
            position: ty,
            start,
            end,
            distance: gap,
            distanceLabel: gap !== undefined && gap > 0 ? `${gap}px` : undefined,
          });
        }
      }
    }
  }

  return { dx, dy, guides };
}
