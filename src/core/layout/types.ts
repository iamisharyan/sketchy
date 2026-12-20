export interface LayoutNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  collapsed?: boolean;
  mindMapSide?: 'left' | 'right';
}

export interface LayoutEdge {
  from: string;
  to: string;
}

export type LayoutAlgorithm = 'tidy-tree' | 'org-chart' | 'flowchart' | 'grid' | 'radial' | 'mindmap';

export interface LayoutPosition {
  id: string;
  x: number;
  y: number;
}
