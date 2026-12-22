import type {
  ArrowheadType,
  FillStyle,
  GradientConfig,
  HighlighterPreset,
  PenPreset,
  PencilPreset,
  RoutingMode,
  ShadowConfig,
  StrokeStyle,
  TextAlign,
  VerticalAlign,
} from './elements';

export type ToolType =
  | 'select'
  | 'hand'
  | 'rectangle'
  | 'rounded-rectangle'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'polygon'
  | 'star'
  | 'line'
  | 'polyline'
  | 'arrow'
  | 'connector'
  | 'pencil'
  | 'pen'
  | 'highlighter'
  | 'text'
  | 'eraser'
  | 'laser'
  | 'image'
  | 'frame'
  | 'sticky-note'
  | 'callout'
  | 'table'
  | 'swimlane'
  | 'code'
  | 'math'
  | 'embed'
  | `plugin:${string}`;

export type SelectionMode = 'marquee' | 'lasso';
export type EraserMode = 'object' | 'stroke';

export interface StyleDefaults {
  strokeColor: string;
  fillColor: string;
  fillStyle: FillStyle;
  gradient: GradientConfig;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  roughness: number;
  opacity: number;
  cornerRadius: number;
  shadow: ShadowConfig;
  fontFamily: string;
  fontSize: number;
  textAlign: TextAlign;
  verticalAlign: VerticalAlign;
  startArrowhead: ArrowheadType;
  endArrowhead: ArrowheadType;
  routingMode: RoutingMode;
  polygonSides: number;
  starPoints: number;
  starInnerRatio: number;
  aspectLock: boolean;
  pencilPreset: PencilPreset;
  penPreset: PenPreset;
  highlighterPreset: HighlighterPreset;
}

export interface AlignmentGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
  start: number;
  end: number;
  distance?: number;
  distanceLabel?: string;
}

export interface BoardMeta {
  id: string;
  name: string;
  folderId: string | null;
  starred: boolean;
  createdAt: number;
  updatedAt: number;
  thumbnail?: string;
  elementCount: number;
  pageCount: number;
}

export interface BoardFolder {
  id: string;
  name: string;
  createdAt: number;
}
