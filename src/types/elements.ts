export type FillStyle = 'none' | 'solid' | 'hachure' | 'cross-hatch' | 'gradient' | 'dots';
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type ArrowheadType = 'none' | 'arrow' | 'triangle' | 'dot' | 'diamond' | 'bar';
export type RoutingMode = 'straight' | 'curved' | 'elbow';
export type FontCategory = 'hand' | 'sans' | 'serif' | 'mono';
export type TextAlign = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'middle' | 'bottom';
export type TextDirection = 'auto' | 'ltr' | 'rtl';
export type ImageMaskShape = 'none' | 'rounded' | 'circle' | 'diamond' | 'star' | 'hexagon';

export interface Point {
  x: number;
  y: number;
}

export interface StrokePoint extends Point {
  pressure?: number;
  tiltX?: number;
  tiltY?: number;
  timestamp?: number;
}

export interface GradientStop {
  offset: number;
  color: string;
}

export interface GradientConfig {
  type: 'linear' | 'radial';
  angle: number;
  stops: GradientStop[];
}

export interface ShadowConfig {
  enabled: boolean;
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
}

export interface BoundTextConfig {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  textColor?: string;
  textAlign: TextAlign;
  verticalAlign: VerticalAlign;
  lineHeight: number;
  direction?: TextDirection;
}

export type AnchorPosition = 'top' | 'right' | 'bottom' | 'left' | 'center' | 'auto';

export interface ConnectorBinding {
  elementId: string;
  anchor: AnchorPosition;
  focus: number;
  gap: number;
}

export interface MindMapMeta {
  parentId: string | null;
  collapsed: boolean;
  side?: 'left' | 'right';
}

export interface BaseElement {
  id: string;
  type: ElementType;
  pageId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  strokeColor: string;
  fillColor: string;
  fillStyle: FillStyle;
  gradient?: GradientConfig;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  roughness: number;
  opacity: number;
  cornerRadius: number;
  shadow?: ShadowConfig;
  groupIds: string[];
  frameId: string | null;
  locked: boolean;
  visible: boolean;
  name?: string;
  link?: string;
  seed: number;
  version: number;
  versionNonce: number;
  isDeleted: boolean;
  boundText?: BoundTextConfig;
  mindMap?: MindMapMeta;
  customData?: Record<string, unknown>;
}

export interface ShapeElement extends BaseElement {
  type: 'rectangle' | 'rounded-rectangle' | 'ellipse' | 'diamond' | 'triangle';
}

export interface PolygonElement extends BaseElement {
  type: 'polygon';
  sides: number;
}

export interface StarElement extends BaseElement {
  type: 'star';
  pointsCount: number;
  innerRadiusRatio: number;
}

export interface LinearElement extends BaseElement {
  type: 'line' | 'polyline' | 'arrow' | 'connector';
  points: Point[];
  routingMode: RoutingMode;
  startArrowhead: ArrowheadType;
  endArrowhead: ArrowheadType;
  startBinding?: ConnectorBinding | null;
  endBinding?: ConnectorBinding | null;
  label?: string;
  labelFontSize?: number;
  labelColor?: string;
  labelBgColor?: string;
}

export type PencilPreset =
  | 'pencil-hb'
  | 'pencil-mechanical'
  | 'pencil-charcoal'
  | 'pencil-colored';

export type PenPreset = 'pen-fountain' | 'pen-ballpoint' | 'pen-fineliner' | 'pen-brush';

export type HighlighterPreset =
  | 'highlighter-chisel'
  | 'highlighter-pastel'
  | 'highlighter-neon'
  | 'highlighter-underline';

export type FreehandPreset = PencilPreset | PenPreset | HighlighterPreset;

export interface FreehandElement extends BaseElement {
  type: 'freehand' | 'highlighter';
  points: StrokePoint[];
  simulatePressure: boolean;
  strokePreset?: FreehandPreset;
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  textAlign: TextAlign;
  verticalAlign: VerticalAlign;
  lineHeight: number;
  autoResize: boolean;
  direction?: TextDirection;
}

export interface FrameElement extends BaseElement {
  type: 'frame';
  title: string;
  speakerNotes?: string;
  transition?: 'none' | 'fade' | 'slide' | 'zoom';
  clipContent?: boolean;
}

export interface ImageFilters {
  grayscale: number;
  sepia: number;
  brightness: number;
  contrast: number;
  blur: number;
  invert: number;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  assetId: string;
  naturalWidth: number;
  naturalHeight: number;
  crop?: CropRect;
  maskShape: ImageMaskShape;
  filters?: ImageFilters;
}

export interface StickyNoteElement extends BaseElement {
  type: 'sticky-note';
  author?: string;
}

export interface CalloutElement extends BaseElement {
  type: 'callout';
  tailPoint: Point;
}

export interface TableCell {
  text: string;
  rowSpan?: number;
  colSpan?: number;
  mergedInto?: string;
  align?: TextAlign;
  bgColor?: string;
  textColor?: string;
  bold?: boolean;
}

export interface TableElement extends BaseElement {
  type: 'table';
  rows: number;
  cols: number;
  colWidths: number[];
  rowHeights: number[];
  cells: Record<string, TableCell>;
  headerRow: boolean;
}

export interface SwimlaneLane {
  id: string;
  title: string;
  size: number;
  color?: string;
}

export interface SwimlaneElement extends BaseElement {
  type: 'swimlane';
  title: string;
  orientation: 'horizontal' | 'vertical';
  lanes: SwimlaneLane[];
}

export interface CodeElement extends BaseElement {
  type: 'code';
  code: string;
  language: string;
  showLineNumbers: boolean;
  theme: 'dark' | 'light';
}

export interface MathElement extends BaseElement {
  type: 'math';
  latex: string;
  fontSize: number;
}

export interface EmbedElement extends BaseElement {
  type: 'embed';
  url: string;
  provider: 'youtube' | 'loom' | 'web';
  title?: string;
  interactive?: boolean;
}

export interface VectorPath {
  d: string;
  stroke?: string;
  fill?: string;
  strokeWidth?: number;
}

export interface VectorElement extends BaseElement {
  type: 'vector';
  paths: VectorPath[];
  viewBox: { width: number; height: number };
  iconId?: string;
}

export type SketchElement =
  | ShapeElement
  | PolygonElement
  | StarElement
  | LinearElement
  | FreehandElement
  | TextElement
  | FrameElement
  | ImageElement
  | StickyNoteElement
  | CalloutElement
  | TableElement
  | SwimlaneElement
  | CodeElement
  | MathElement
  | EmbedElement
  | VectorElement;

export type ElementType = SketchElement['type'];
