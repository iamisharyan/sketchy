import RBush from 'rbush';
import type { Point, SketchElement } from '@/types/elements';
import { getElementBounds } from '@/core/geometry/bounds';

export interface SpatialItem {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  id: string;
}

export class SpatialIndex {
  private tree: RBush<SpatialItem>;
  private itemsById: Map<string, SpatialItem>;

  constructor(maxEntries = 16) {
    this.tree = new RBush<SpatialItem>(maxEntries);
    this.itemsById = new Map();
  }

  clear(): void {
    this.tree.clear();
    this.itemsById.clear();
  }

  rebuild(elements: Iterable<SketchElement>): void {
    this.tree.clear();
    this.itemsById.clear();
    const batch: SpatialItem[] = [];
    for (const el of elements) {
      if (el.isDeleted || !el.visible) continue;
      const b = getElementBounds(el);
      const item: SpatialItem = {
        minX: b.minX,
        minY: b.minY,
        maxX: b.maxX,
        maxY: b.maxY,
        id: el.id,
      };
      this.itemsById.set(el.id, item);
      batch.push(item);
    }
    this.tree.load(batch);
  }

  upsert(el: SketchElement): void {
    const existing = this.itemsById.get(el.id);
    if (existing) {
      this.tree.remove(existing);
      this.itemsById.delete(el.id);
    }
    if (el.isDeleted || !el.visible) return;
    const b = getElementBounds(el);
    const item: SpatialItem = {
      minX: b.minX,
      minY: b.minY,
      maxX: b.maxX,
      maxY: b.maxY,
      id: el.id,
    };
    this.itemsById.set(el.id, item);
    this.tree.insert(item);
  }

  remove(id: string): void {
    const existing = this.itemsById.get(id);
    if (existing) {
      this.tree.remove(existing);
      this.itemsById.delete(id);
    }
  }

  queryRect(minX: number, minY: number, maxX: number, maxY: number): string[] {
    const results = this.tree.search({ minX, minY, maxX, maxY });
    return results.map((item) => item.id);
  }

  queryPoint(x: number, y: number, margin = 6): string[] {
    return this.queryRect(x - margin, y - margin, x + margin, y + margin);
  }

  querySegment(a: Point, b: Point, radius = 6): string[] {
    const minX = Math.min(a.x, b.x) - radius;
    const minY = Math.min(a.y, b.y) - radius;
    const maxX = Math.max(a.x, b.x) + radius;
    const maxY = Math.max(a.y, b.y) + radius;
    return this.queryRect(minX, minY, maxX, maxY);
  }

  get size(): number {
    return this.itemsById.size;
  }
}
