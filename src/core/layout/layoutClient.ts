import type { SketchElement } from '@/types/elements';
import type { SketchPage } from '@/types/scene';
import { bumpVersion } from '@/core/geometry/elementOps';
import {
  runFlowchartLayout,
  runGridLayout,
  runMindMapLayout,
  runOrgChartLayout,
  runRadialLayout,
  runTidyTreeLayout,
} from './algorithms';
import type { LayoutAlgorithm, LayoutEdge, LayoutNode, LayoutPosition } from './types';

let workerInstance: Worker | null = null;
let requestCounter = 0;

function runSyncFallback(
  algorithm: LayoutAlgorithm,
  nodes: LayoutNode[],
  edges: LayoutEdge[],
): LayoutPosition[] {
  switch (algorithm) {
    case 'tidy-tree':
      return runTidyTreeLayout(nodes, edges);
    case 'org-chart':
      return runOrgChartLayout(nodes, edges);
    case 'flowchart':
      return runFlowchartLayout(nodes, edges);
    case 'grid':
      return runGridLayout(nodes);
    case 'radial':
      return runRadialLayout(nodes, edges);
    case 'mindmap':
      return runMindMapLayout(nodes, edges);
  }
}

export async function runLayoutAsync(
  algorithm: LayoutAlgorithm,
  nodes: LayoutNode[],
  edges: LayoutEdge[],
): Promise<LayoutPosition[]> {
  if (typeof Worker === 'undefined') {
    return runSyncFallback(algorithm, nodes, edges);
  }
  try {
    if (!workerInstance) {
      workerInstance = new Worker(new URL('../workers/layout.worker.ts', import.meta.url), {
        type: 'module',
      });
    }
    const id = ++requestCounter;
    return await new Promise<LayoutPosition[]>((resolve, reject) => {
      const worker = workerInstance!;
      const timeout = setTimeout(() => {
        worker.removeEventListener('message', onMsg);
        resolve(runSyncFallback(algorithm, nodes, edges));
      }, 3000);
      const onMsg = (e: MessageEvent<{ id: number; positions: LayoutPosition[] }>) => {
        if (e.data.id !== id) return;
        clearTimeout(timeout);
        worker.removeEventListener('message', onMsg);
        resolve(e.data.positions);
      };
      worker.addEventListener('message', onMsg);
      worker.addEventListener('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      }, { once: true });
      worker.postMessage({ id, algorithm, nodes, edges });
    });
  } catch {
    return runSyncFallback(algorithm, nodes, edges);
  }
}

export function extractGraphForLayout(
  page: SketchPage,
  selectedIds: string[],
): { nodes: LayoutNode[]; edges: LayoutEdge[] } {
  const linearTypes = new Set(['line', 'polyline', 'arrow', 'connector', 'freehand', 'highlighter', 'frame', 'swimlane']);
  const targetSet =
    selectedIds.length >= 2
      ? new Set(selectedIds)
      : new Set(
          page.elementOrder.filter((id) => {
            const el = page.elements[id];
            return el && !el.isDeleted && el.visible && !linearTypes.has(el.type);
          }),
        );

  const nodes: LayoutNode[] = [];
  const nodeIds = new Set<string>();
  for (const id of page.elementOrder) {
    if (!targetSet.has(id)) continue;
    const el = page.elements[id];
    if (!el || el.isDeleted || !el.visible || linearTypes.has(el.type)) continue;
    nodeIds.add(el.id);
    nodes.push({
      id: el.id,
      x: el.x,
      y: el.y,
      width: Math.max(40, el.width),
      height: Math.max(30, el.height),
      collapsed: el.mindMap?.collapsed,
      mindMapSide: el.mindMap?.side,
    });
  }

  const edges: LayoutEdge[] = [];
  const edgeKeys = new Set<string>();

  for (const id of page.elementOrder) {
    const el = page.elements[id];
    if (!el || el.isDeleted) continue;
    if (
      (el.type === 'arrow' || el.type === 'connector') &&
      el.startBinding &&
      el.endBinding &&
      nodeIds.has(el.startBinding.elementId) &&
      nodeIds.has(el.endBinding.elementId)
    ) {
      const k = `${el.startBinding.elementId}->${el.endBinding.elementId}`;
      if (!edgeKeys.has(k)) {
        edgeKeys.add(k);
        edges.push({ from: el.startBinding.elementId, to: el.endBinding.elementId });
      }
    }
    if (el.mindMap?.parentId && nodeIds.has(el.id) && nodeIds.has(el.mindMap.parentId)) {
      const k = `${el.mindMap.parentId}->${el.id}`;
      if (!edgeKeys.has(k)) {
        edgeKeys.add(k);
        edges.push({ from: el.mindMap.parentId, to: el.id });
      }
    }
  }

  return { nodes, edges };
}

export function applyLayoutPositions(
  page: SketchPage,
  positions: LayoutPosition[],
): SketchElement[] {
  const updates: SketchElement[] = [];
  for (const pos of positions) {
    const el = page.elements[pos.id];
    if (!el || el.isDeleted || el.locked) continue;
    if (Math.abs(el.x - pos.x) > 0.5 || Math.abs(el.y - pos.y) > 0.5) {
      updates.push(bumpVersion({ ...el, x: pos.x, y: pos.y }));
    }
  }
  return updates;
}
