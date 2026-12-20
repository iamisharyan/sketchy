import type {
  ArrowheadType,
  FillStyle,
  LinearElement,
  SketchElement,
  StrokeStyle,
} from '@/types/elements';
import type { BinaryAsset, SketchForgeDocument } from '@/types/scene';
import { generateId, randomSeed } from '@/core/geometry/math';
import { createEmptyDocument, createEmptyPage } from './sceneSchema';

interface ExcalidrawElementRaw {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle?: number;
  strokeColor?: string;
  backgroundColor?: string;
  fillStyle?: string;
  strokeWidth?: number;
  strokeStyle?: string;
  roughness?: number;
  opacity?: number;
  roundness?: { type: number; value?: number } | null;
  seed?: number;
  version?: number;
  versionNonce?: number;
  isDeleted?: boolean;
  groupIds?: string[];
  frameId?: string | null;
  locked?: boolean;
  link?: string | null;
  points?: [number, number][];
  startArrowhead?: string | null;
  endArrowhead?: string | null;
  startBinding?: { elementId: string; focus: number; gap: number } | null;
  endBinding?: { elementId: string; focus: number; gap: number } | null;
  text?: string;
  fontSize?: number;
  fontFamily?: number;
  textAlign?: string;
  verticalAlign?: string;
  containerId?: string | null;
  lineHeight?: number;
  fileId?: string | null;
  name?: string | null;
}

interface ExcalidrawFileRaw {
  type: 'excalidraw';
  version?: number;
  source?: string;
  elements?: ExcalidrawElementRaw[];
  appState?: {
    viewBackgroundColor?: string;
    gridSize?: number | null;
  };
  files?: Record<
    string,
    {
      id?: string;
      mimeType: string;
      dataURL: string;
      created?: number;
    }
  >;
}

function mapExcalidrawFillStyle(style?: string, bg?: string): FillStyle {
  if (!bg || bg === 'transparent') return 'none';
  if (style === 'hachure') return 'hachure';
  if (style === 'cross-hatch') return 'cross-hatch';
  if (style === 'dots') return 'dots';
  return 'solid';
}

function mapExcalidrawStrokeStyle(style?: string): StrokeStyle {
  if (style === 'dashed') return 'dashed';
  if (style === 'dotted') return 'dotted';
  return 'solid';
}

function mapExcalidrawArrowhead(head?: string | null): ArrowheadType {
  switch (head) {
    case 'arrow':
      return 'arrow';
    case 'triangle':
      return 'triangle';
    case 'dot':
      return 'dot';
    case 'bar':
      return 'bar';
    case 'diamond':
      return 'diamond';
    default:
      return 'none';
  }
}

function mapExcalidrawFont(fontNum?: number): string {
  switch (fontNum) {
    case 1:
      return 'hand';
    case 3:
      return 'mono';
    case 2:
    default:
      return 'sans';
  }
}

function mapSketchFontToExcalidraw(font: string): number {
  if (font === 'hand' || font.toLowerCase().includes('hand') || font.toLowerCase().includes('caveat')) {
    return 1;
  }
  if (font === 'mono' || font.toLowerCase().includes('mono')) return 3;
  return 2;
}

export function isExcalidrawJson(raw: unknown): raw is ExcalidrawFileRaw {
  return Boolean(raw && typeof raw === 'object' && (raw as { type?: string }).type === 'excalidraw');
}

export function importExcalidrawDocument(raw: ExcalidrawFileRaw, name = 'Imported Excalidraw'): SketchForgeDocument {
  const doc = createEmptyDocument(name);
  const page = createEmptyPage('Page 1');
  if (raw.appState?.viewBackgroundColor) {
    page.backgroundColor = raw.appState.viewBackgroundColor;
  }
  if (typeof raw.appState?.gridSize === 'number' && raw.appState.gridSize > 0) {
    page.grid.enabled = true;
    page.grid.size = raw.appState.gridSize;
  }

  if (raw.files) {
    for (const [id, file] of Object.entries(raw.files)) {
      const asset: BinaryAsset = {
        id,
        mimeType: file.mimeType || 'image/png',
        dataUrl: file.dataURL,
        width: 300,
        height: 200,
        createdAt: file.created ?? Date.now(),
      };
      doc.assets[id] = asset;
    }
  }

  const rawElements = Array.isArray(raw.elements) ? raw.elements : [];
  const boundTextByContainer = new Map<string, ExcalidrawElementRaw>();

  for (const item of rawElements) {
    if (item.isDeleted) continue;
    if (item.type === 'text' && item.containerId) {
      boundTextByContainer.set(item.containerId, item);
    }
  }

  for (const item of rawElements) {
    if (item.isDeleted) continue;
    if (item.type === 'text' && item.containerId) continue;

    const base = {
      id: item.id || generateId(),
      pageId: page.id,
      x: item.x ?? 0,
      y: item.y ?? 0,
      width: item.width ?? 100,
      height: item.height ?? 100,
      angle: item.angle ?? 0,
      strokeColor: item.strokeColor ?? '#1e293b',
      fillColor: item.backgroundColor ?? 'transparent',
      fillStyle: mapExcalidrawFillStyle(item.fillStyle, item.backgroundColor),
      strokeWidth: item.strokeWidth ?? 2,
      strokeStyle: mapExcalidrawStrokeStyle(item.strokeStyle),
      roughness: item.roughness ?? 1,
      opacity: item.opacity ?? 100,
      cornerRadius: item.roundness ? (item.roundness.value ?? 12) : 0,
      groupIds: Array.isArray(item.groupIds) ? item.groupIds : [],
      frameId: item.frameId ?? null,
      locked: Boolean(item.locked),
      visible: true,
      name: item.name ?? undefined,
      link: item.link ?? undefined,
      seed: item.seed ?? randomSeed(),
      version: item.version ?? 1,
      versionNonce: item.versionNonce ?? randomSeed(),
      isDeleted: false,
    };

    const boundTextRaw = boundTextByContainer.get(base.id);
    const boundText = boundTextRaw
      ? {
          text: boundTextRaw.text ?? '',
          fontFamily: mapExcalidrawFont(boundTextRaw.fontFamily),
          fontSize: boundTextRaw.fontSize ?? 18,
          textColor: boundTextRaw.strokeColor ?? base.strokeColor,
          textAlign:
            boundTextRaw.textAlign === 'left' || boundTextRaw.textAlign === 'right'
              ? (boundTextRaw.textAlign as 'left' | 'right')
              : ('center' as const),
          verticalAlign:
            boundTextRaw.verticalAlign === 'top' || boundTextRaw.verticalAlign === 'bottom'
              ? (boundTextRaw.verticalAlign as 'top' | 'bottom')
              : ('middle' as const),
          lineHeight: boundTextRaw.lineHeight ?? 1.25,
        }
      : undefined;

    let element: SketchElement | null = null;
    switch (item.type) {
      case 'rectangle':
        element = {
          ...base,
          type: item.roundness ? 'rounded-rectangle' : 'rectangle',
          boundText,
        };
        break;
      case 'ellipse':
        element = { ...base, type: 'ellipse', boundText };
        break;
      case 'diamond':
        element = { ...base, type: 'diamond', boundText };
        break;
      case 'line':
      case 'arrow': {
        const pts = (item.points ?? [
          [0, 0],
          [base.width, base.height],
        ]).map(([px, py]) => ({ x: px, y: py }));
        const isElbow = Boolean(item.roundness === null && pts.length > 2);
        const linear: LinearElement = {
          ...base,
          type: item.type === 'arrow' ? 'arrow' : pts.length > 2 ? 'polyline' : 'line',
          points: pts,
          routingMode: isElbow ? 'elbow' : item.roundness ? 'curved' : 'straight',
          startArrowhead: mapExcalidrawArrowhead(item.startArrowhead),
          endArrowhead:
            item.type === 'arrow'
              ? mapExcalidrawArrowhead(item.endArrowhead ?? 'arrow')
              : mapExcalidrawArrowhead(item.endArrowhead),
          startBinding: item.startBinding
            ? {
                elementId: item.startBinding.elementId,
                anchor: 'auto',
                focus: item.startBinding.focus,
                gap: item.startBinding.gap,
              }
            : null,
          endBinding: item.endBinding
            ? {
                elementId: item.endBinding.elementId,
                anchor: 'auto',
                focus: item.endBinding.focus,
                gap: item.endBinding.gap,
              }
            : null,
          label: boundText?.text,
        };
        element = linear;
        break;
      }
      case 'freedraw':
        element = {
          ...base,
          type: 'freehand',
          points: (item.points ?? []).map(([px, py]) => ({ x: px, y: py, pressure: 0.5 })),
          simulatePressure: true,
        };
        break;
      case 'text':
        element = {
          ...base,
          type: 'text',
          text: item.text ?? '',
          fontFamily: mapExcalidrawFont(item.fontFamily),
          fontSize: item.fontSize ?? 20,
          textAlign:
            item.textAlign === 'center' || item.textAlign === 'right'
              ? item.textAlign
              : 'left',
          verticalAlign: 'top',
          lineHeight: item.lineHeight ?? 1.25,
          autoResize: true,
        };
        break;
      case 'frame':
        element = {
          ...base,
          type: 'frame',
          title: item.name ?? 'Frame',
          clipContent: true,
        };
        break;
      case 'image':
        if (item.fileId) {
          element = {
            ...base,
            type: 'image',
            assetId: item.fileId,
            naturalWidth: base.width,
            naturalHeight: base.height,
            maskShape: item.roundness ? 'rounded' : 'none',
          };
        }
        break;
      default:
        element = { ...base, type: 'rectangle', boundText };
    }

    if (element) {
      page.elements[element.id] = element;
      page.elementOrder.push(element.id);
    }
  }

  doc.pages = [page];
  doc.activePageId = page.id;
  return doc;
}

export function exportToExcalidrawJson(doc: SketchForgeDocument, pageId = doc.activePageId): string {
  const page = doc.pages.find((p) => p.id === pageId) ?? doc.pages[0];
  const elements: ExcalidrawElementRaw[] = [];
  const files: NonNullable<ExcalidrawFileRaw['files']> = {};

  for (const id of page.elementOrder) {
    const el = page.elements[id];
    if (!el || el.isDeleted) continue;

    const common: ExcalidrawElementRaw = {
      id: el.id,
      type: 'rectangle',
      x: el.x,
      y: el.y,
      width: el.width,
      height: el.height,
      angle: el.angle,
      strokeColor: el.strokeColor,
      backgroundColor: el.fillStyle === 'none' ? 'transparent' : el.fillColor,
      fillStyle:
        el.fillStyle === 'hachure' || el.fillStyle === 'cross-hatch' ? el.fillStyle : 'solid',
      strokeWidth: el.strokeWidth,
      strokeStyle: el.strokeStyle,
      roughness: el.roughness,
      opacity: el.opacity,
      roundness: el.cornerRadius > 0 ? { type: 3, value: el.cornerRadius } : null,
      seed: el.seed,
      version: el.version,
      versionNonce: el.versionNonce,
      isDeleted: false,
      groupIds: el.groupIds,
      frameId: el.frameId,
      locked: el.locked,
      link: el.link ?? null,
    };

    switch (el.type) {
      case 'ellipse':
        common.type = 'ellipse';
        break;
      case 'diamond':
        common.type = 'diamond';
        break;
      case 'line':
      case 'polyline':
      case 'arrow':
      case 'connector':
        common.type = el.type === 'arrow' || el.type === 'connector' ? 'arrow' : 'line';
        common.points = el.points.map((pt) => [pt.x, pt.y]);
        common.startArrowhead = el.startArrowhead === 'none' ? null : el.startArrowhead;
        common.endArrowhead = el.endArrowhead === 'none' ? null : el.endArrowhead;
        common.startBinding = el.startBinding
          ? {
              elementId: el.startBinding.elementId,
              focus: el.startBinding.focus,
              gap: el.startBinding.gap,
            }
          : null;
        common.endBinding = el.endBinding
          ? {
              elementId: el.endBinding.elementId,
              focus: el.endBinding.focus,
              gap: el.endBinding.gap,
            }
          : null;
        break;
      case 'freehand':
      case 'highlighter':
        common.type = 'freedraw';
        common.points = el.points.map((pt) => [pt.x, pt.y]);
        break;
      case 'text':
        common.type = 'text';
        common.text = el.text;
        common.fontSize = el.fontSize;
        common.fontFamily = mapSketchFontToExcalidraw(el.fontFamily);
        common.textAlign = el.textAlign;
        common.verticalAlign = el.verticalAlign;
        common.lineHeight = el.lineHeight;
        break;
      case 'frame':
        common.type = 'frame';
        common.name = el.title;
        break;
      case 'image':
        common.type = 'image';
        common.fileId = el.assetId;
        if (doc.assets[el.assetId]) {
          files[el.assetId] = {
            id: el.assetId,
            mimeType: doc.assets[el.assetId].mimeType,
            dataURL: doc.assets[el.assetId].dataUrl,
            created: doc.assets[el.assetId].createdAt,
          };
        }
        break;
      default:
        common.type = 'rectangle';
    }

    elements.push(common);

    if (el.boundText && el.boundText.text) {
      elements.push({
        id: `${el.id}-bound-text`,
        type: 'text',
        x: el.x + 8,
        y: el.y + el.height / 2 - el.boundText.fontSize / 2,
        width: Math.max(20, el.width - 16),
        height: el.boundText.fontSize * 1.4,
        angle: el.angle,
        strokeColor: el.boundText.textColor ?? el.strokeColor,
        backgroundColor: 'transparent',
        text: el.boundText.text,
        fontSize: el.boundText.fontSize,
        fontFamily: mapSketchFontToExcalidraw(el.boundText.fontFamily),
        textAlign: el.boundText.textAlign,
        verticalAlign: el.boundText.verticalAlign,
        lineHeight: el.boundText.lineHeight,
        containerId: el.id,
        seed: randomSeed(),
        version: 1,
        versionNonce: randomSeed(),
        isDeleted: false,
        groupIds: el.groupIds,
        frameId: el.frameId,
        locked: el.locked,
      });
    }
  }

  const out: ExcalidrawFileRaw = {
    type: 'excalidraw',
    version: 2,
    source: 'https://sketchforge.app',
    elements,
    appState: {
      viewBackgroundColor: page.backgroundColor,
      gridSize: page.grid.enabled ? page.grid.size : null,
    },
    files,
  };

  return JSON.stringify(out, null, 2);
}
