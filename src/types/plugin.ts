import type { SketchElement } from '@/types/elements';
import type { SketchForgeDocument, SketchPage } from '@/types/scene';

export interface CustomToolDefinition {
  id: string;
  label: string;
  shortcut?: string;
  onActivate: (context: { addElements: (els: SketchElement[], label?: string) => void; activePage: SketchPage }) => void;
}

export interface CustomShapeRenderer {
  shapeKey: string;
  render: (ctx: CanvasRenderingContext2D, el: SketchElement) => void;
}

export interface CustomExportFormat {
  id: string;
  label: string;
  extension: string;
  mimeType: string;
  exportDoc: (doc: SketchForgeDocument) => string;
}

export interface SketchForgePlugin {
  id: string;
  name: string;
  version: string;
  description: string;
  tools?: CustomToolDefinition[];
  renderers?: CustomShapeRenderer[];
  exporters?: CustomExportFormat[];
}
