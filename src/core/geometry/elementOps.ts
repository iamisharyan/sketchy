import type {
  LinearElement,
  Point,
  SketchElement,
} from '@/types/elements';
import type { StyleDefaults } from '@/types/tools';
import { getElementBounds, getRawElementBounds } from './bounds';
import { generateId, randomSeed } from './math';

export function createBaseElementProps(
  pageId: string,
  style: StyleDefaults,
  overrides: Partial<SketchElement> = {},
) {
  return {
    id: generateId(),
    pageId,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    angle: 0,
    strokeColor: style.strokeColor,
    fillColor: style.fillColor,
    fillStyle: style.fillStyle,
    gradient: style.fillStyle === 'gradient' ? structuredClone(style.gradient) : undefined,
    strokeWidth: style.strokeWidth,
    strokeStyle: style.strokeStyle,
    roughness: style.roughness,
    opacity: style.opacity,
    cornerRadius: style.cornerRadius,
    shadow: style.shadow.enabled ? structuredClone(style.shadow) : undefined,
    groupIds: [] as string[],
    frameId: null as string | null,
    locked: false,
    visible: true,
    seed: randomSeed(),
    version: 1,
    versionNonce: randomSeed(),
    isDeleted: false,
    ...overrides,
  };
}

export function bumpVersion<T extends SketchElement>(el: T): T {
  return {
    ...el,
    version: el.version + 1,
    versionNonce: randomSeed(),
  };
}

export function translateElement<T extends SketchElement>(el: T, dx: number, dy: number): T {
  const next: T = {
    ...el,
    x: el.x + dx,
    y: el.y + dy,
    version: el.version + 1,
    versionNonce: randomSeed(),
  };
  return next;
}

export function cloneElementsWithNewIds(
  elements: SketchElement[],
  targetPageId: string,
  offsetX = 24,
  offsetY = 24,
): { cloned: SketchElement[]; idMap: Map<string, string> } {
  const idMap = new Map<string, string>();
  const groupMap = new Map<string, string>();

  for (const el of elements) {
    idMap.set(el.id, generateId());
    for (const gid of el.groupIds) {
      if (!groupMap.has(gid)) groupMap.set(gid, generateId());
    }
  }

  const cloned = elements.map((el) => {
    const copy = structuredClone(el);
    copy.id = idMap.get(el.id) ?? generateId();
    copy.pageId = targetPageId;
    copy.x += offsetX;
    copy.y += offsetY;
    copy.seed = randomSeed();
    copy.version = 1;
    copy.versionNonce = randomSeed();
    copy.groupIds = el.groupIds.map((gid) => groupMap.get(gid) ?? gid);
    if (copy.frameId && idMap.has(copy.frameId)) {
      copy.frameId = idMap.get(copy.frameId) ?? null;
    }
    if (
      copy.type === 'arrow' ||
      copy.type === 'connector' ||
      copy.type === 'line' ||
      copy.type === 'polyline'
    ) {
      if (copy.startBinding && idMap.has(copy.startBinding.elementId)) {
        copy.startBinding = {
          ...copy.startBinding,
          elementId: idMap.get(copy.startBinding.elementId)!,
        };
      } else if (copy.startBinding) {
        copy.startBinding = null;
      }
      if (copy.endBinding && idMap.has(copy.endBinding.elementId)) {
        copy.endBinding = {
          ...copy.endBinding,
          elementId: idMap.get(copy.endBinding.elementId)!,
        };
      } else if (copy.endBinding) {
        copy.endBinding = null;
      }
    }
    return copy;
  });

  return { cloned, idMap };
}

export function flipElement(el: SketchElement, axis: 'horizontal' | 'vertical', pivot?: Point): SketchElement {
  const copy = structuredClone(el);
  const b = getRawElementBounds(copy);
  const cx = pivot?.x ?? (b.minX + b.maxX) / 2;
  const cy = pivot?.y ?? (b.minY + b.maxY) / 2;

  if (axis === 'horizontal') {
    if ('points' in copy && Array.isArray(copy.points)) {
      const worldPts = copy.points.map((p) => ({
        ...p,
        x: 2 * cx - (copy.x + p.x),
        y: copy.y + p.y,
      }));
      const minX = Math.min(...worldPts.map((p) => p.x));
      const maxX = Math.max(...worldPts.map((p) => p.x));
      copy.x = minX;
      copy.width = maxX - minX;
      copy.points = worldPts.map((p) => ({ ...p, x: p.x - minX, y: p.y - copy.y })) as typeof copy.points;
    } else {
      const newLeft = 2 * cx - (copy.x + copy.width);
      copy.x = newLeft;
    }
    if (copy.type === 'callout') {
      copy.tailPoint = {
        x: copy.width - copy.tailPoint.x,
        y: copy.tailPoint.y,
      };
    }
    if (copy.angle !== 0) copy.angle = -copy.angle;
  } else {
    if ('points' in copy && Array.isArray(copy.points)) {
      const worldPts = copy.points.map((p) => ({
        ...p,
        x: copy.x + p.x,
        y: 2 * cy - (copy.y + p.y),
      }));
      const minY = Math.min(...worldPts.map((p) => p.y));
      const maxY = Math.max(...worldPts.map((p) => p.y));
      copy.y = minY;
      copy.height = maxY - minY;
      copy.points = worldPts.map((p) => ({ ...p, x: p.x - copy.x, y: p.y - minY })) as typeof copy.points;
    } else {
      const newTop = 2 * cy - (copy.y + copy.height);
      copy.y = newTop;
    }
    if (copy.type === 'callout') {
      copy.tailPoint = {
        x: copy.tailPoint.x,
        y: copy.height - copy.tailPoint.y,
      };
    }
    if (copy.angle !== 0) copy.angle = -copy.angle;
  }

  return bumpVersion(copy);
}

export type AlignKind = 'left' | 'center-h' | 'right' | 'top' | 'middle-v' | 'bottom';

export function alignElements(elements: SketchElement[], kind: AlignKind): SketchElement[] {
  if (elements.length < 2) return elements;
  const boundsList = elements.map((el) => ({ el, b: getElementBounds(el) }));
  const overallMinX = Math.min(...boundsList.map((item) => item.b.minX));
  const overallMaxX = Math.max(...boundsList.map((item) => item.b.maxX));
  const overallMinY = Math.min(...boundsList.map((item) => item.b.minY));
  const overallMaxY = Math.max(...boundsList.map((item) => item.b.maxY));
  const overallCx = (overallMinX + overallMaxX) / 2;
  const overallCy = (overallMinY + overallMaxY) / 2;

  return boundsList.map(({ el, b }) => {
    if (el.locked) return el;
    let dx = 0;
    let dy = 0;
    switch (kind) {
      case 'left':
        dx = overallMinX - b.minX;
        break;
      case 'center-h':
        dx = overallCx - b.cx;
        break;
      case 'right':
        dx = overallMaxX - b.maxX;
        break;
      case 'top':
        dy = overallMinY - b.minY;
        break;
      case 'middle-v':
        dy = overallCy - b.cy;
        break;
      case 'bottom':
        dy = overallMaxY - b.maxY;
        break;
    }
    return dx === 0 && dy === 0 ? el : translateElement(el, dx, dy);
  });
}

export function distributeElements(
  elements: SketchElement[],
  axis: 'horizontal' | 'vertical',
): SketchElement[] {
  if (elements.length < 3) return elements;
  const items = elements.map((el) => ({ el, b: getElementBounds(el) }));

  if (axis === 'horizontal') {
    items.sort((a, b) => a.b.minX - b.b.minX);
    const totalElWidth = items.reduce((sum, item) => sum + item.b.width, 0);
    const span = items[items.length - 1].b.maxX - items[0].b.minX;
    const gap = (span - totalElWidth) / (items.length - 1);
    let cursor = items[0].b.minX;
    return items.map((item) => {
      const dx = item.el.locked ? 0 : cursor - item.b.minX;
      cursor += item.b.width + gap;
      return dx === 0 ? item.el : translateElement(item.el, dx, 0);
    });
  } else {
    items.sort((a, b) => a.b.minY - b.b.minY);
    const totalElHeight = items.reduce((sum, item) => sum + item.b.height, 0);
    const span = items[items.length - 1].b.maxY - items[0].b.minY;
    const gap = (span - totalElHeight) / (items.length - 1);
    let cursor = items[0].b.minY;
    return items.map((item) => {
      const dy = item.el.locked ? 0 : cursor - item.b.minY;
      cursor += item.b.height + gap;
      return dy === 0 ? item.el : translateElement(item.el, 0, dy);
    });
  }
}

export function reorderElementIds(
  order: string[],
  selectedSet: Set<string>,
  direction: 'front' | 'forward' | 'backward' | 'back',
): string[] {
  const next = [...order];
  if (direction === 'front') {
    const rest = next.filter((id) => !selectedSet.has(id));
    const sel = next.filter((id) => selectedSet.has(id));
    return [...rest, ...sel];
  }
  if (direction === 'back') {
    const rest = next.filter((id) => !selectedSet.has(id));
    const sel = next.filter((id) => selectedSet.has(id));
    return [...sel, ...rest];
  }
  if (direction === 'forward') {
    for (let i = next.length - 2; i >= 0; i--) {
      if (selectedSet.has(next[i]) && !selectedSet.has(next[i + 1])) {
        [next[i], next[i + 1]] = [next[i + 1], next[i]];
      }
    }
    return next;
  }
  // backward
  for (let i = 1; i < next.length; i++) {
    if (selectedSet.has(next[i]) && !selectedSet.has(next[i - 1])) {
      [next[i], next[i - 1]] = [next[i - 1], next[i]];
    }
  }
  return next;
}

export function resizeElementToBounds(
  el: SketchElement,
  newX: number,
  newY: number,
  newWidth: number,
  newHeight: number,
): SketchElement {
  const w = Math.max(4, newWidth);
  const h = Math.max(4, newHeight);
  const copy = structuredClone(el);

  if (
    copy.type === 'line' ||
    copy.type === 'polyline' ||
    copy.type === 'arrow' ||
    copy.type === 'connector' ||
    copy.type === 'freehand' ||
    copy.type === 'highlighter'
  ) {
    const oldRaw = getRawElementBounds(copy);
    const oldW = Math.max(1, oldRaw.maxX - oldRaw.minX);
    const oldH = Math.max(1, oldRaw.maxY - oldRaw.minY);
    const sx = w / oldW;
    const sy = h / oldH;
    copy.points = copy.points.map((pt) => ({
      ...pt,
      x: (copy.x + pt.x - oldRaw.minX) * sx,
      y: (copy.y + pt.y - oldRaw.minY) * sy,
    })) as typeof copy.points;
    copy.x = newX;
    copy.y = newY;
    copy.width = w;
    copy.height = h;
    return bumpVersion(copy);
  }

  if (copy.type === 'table') {
    const prevW = Math.max(1, copy.width);
    const prevH = Math.max(1, copy.height);
    copy.colWidths = copy.colWidths.map((cw) => Math.max(36, (cw / prevW) * w));
    copy.rowHeights = copy.rowHeights.map((rh) => Math.max(24, (rh / prevH) * h));
  }

  if (copy.type === 'callout') {
    const prevW = Math.max(1, copy.width);
    const prevH = Math.max(1, copy.height);
    copy.tailPoint = {
      x: (copy.tailPoint.x / prevW) * w,
      y: (copy.tailPoint.y / prevH) * h,
    };
  }

  copy.x = newX;
  copy.y = newY;
  copy.width = w;
  copy.height = h;
  return bumpVersion(copy);
}

export function getShapeAnchorPoint(el: SketchElement, anchor: string): Point {
  const b = getElementBounds(el);
  switch (anchor) {
    case 'top':
      return { x: b.cx, y: b.minY };
    case 'right':
      return { x: b.maxX, y: b.cy };
    case 'bottom':
      return { x: b.cx, y: b.maxY };
    case 'left':
      return { x: b.minX, y: b.cy };
    case 'center':
    default:
      return { x: b.cx, y: b.cy };
  }
}

export function updateBoundConnectorEndpoints(
  connector: LinearElement,
  elements: Record<string, SketchElement>,
): LinearElement {
  if (!connector.startBinding && !connector.endBinding) return connector;
  const pts = connector.points.map((p) => ({ x: connector.x + p.x, y: connector.y + p.y }));
  if (pts.length < 2) return connector;

  const startTarget = connector.startBinding ? elements[connector.startBinding.elementId] : undefined;
  const endTarget = connector.endBinding ? elements[connector.endBinding.elementId] : undefined;

  if (connector.startBinding && startTarget && !startTarget.isDeleted) {
    const targetEnd =
      endTarget && !endTarget.isDeleted
        ? (() => {
            const eb = getElementBounds(endTarget);
            return { x: eb.cx, y: eb.cy };
          })()
        : pts[pts.length - 1];
    let anchor = connector.startBinding.anchor;
    if (anchor === 'auto') {
      const b = getElementBounds(startTarget);
      const dx = targetEnd.x - b.cx;
      const dy = targetEnd.y - b.cy;
      if (Math.abs(dx) > Math.abs(dy)) {
        anchor = dx >= 0 ? 'right' : 'left';
      } else {
        anchor = dy >= 0 ? 'bottom' : 'top';
      }
    }
    pts[0] = getShapeAnchorPoint(startTarget, anchor);
  }

  if (connector.endBinding && endTarget && !endTarget.isDeleted) {
    const startPt =
      startTarget && !startTarget.isDeleted
        ? (() => {
            const sb = getElementBounds(startTarget);
            return { x: sb.cx, y: sb.cy };
          })()
        : pts[0];
    let anchor = connector.endBinding.anchor;
    if (anchor === 'auto') {
      const b = getElementBounds(endTarget);
      const dx = startPt.x - b.cx;
      const dy = startPt.y - b.cy;
      if (Math.abs(dx) > Math.abs(dy)) {
        anchor = dx >= 0 ? 'right' : 'left';
      } else {
        anchor = dy >= 0 ? 'bottom' : 'top';
      }
    }
    pts[pts.length - 1] = getShapeAnchorPoint(endTarget, anchor);
  }

  const minX = Math.min(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxX = Math.max(...pts.map((p) => p.x));
  const maxY = Math.max(...pts.map((p) => p.y));

  return bumpVersion({
    ...connector,
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    points: pts.map((p) => ({ x: p.x - minX, y: p.y - minY })),
  });
}
