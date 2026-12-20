import {
  runFlowchartLayout,
  runGridLayout,
  runMindMapLayout,
  runOrgChartLayout,
  runRadialLayout,
  runTidyTreeLayout,
} from '@/core/layout/algorithms';
import type { LayoutAlgorithm, LayoutEdge, LayoutNode, LayoutPosition } from '@/core/layout/types';

export interface LayoutWorkerRequest {
  id: number;
  algorithm: LayoutAlgorithm;
  nodes: LayoutNode[];
  edges: LayoutEdge[];
}

export interface LayoutWorkerResponse {
  id: number;
  positions: LayoutPosition[];
}

export function computeLayoutSync(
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

self.onmessage = (e: MessageEvent<LayoutWorkerRequest>) => {
  const { id, algorithm, nodes, edges } = e.data;
  const positions = computeLayoutSync(algorithm, nodes, edges);
  const res: LayoutWorkerResponse = { id, positions };
  self.postMessage(res);
};
