import type {
  ArrowheadType,
  GradientConfig,
  LinearElement,
  Point,
  SketchElement,
} from '@/types/elements';
import type { BinaryAsset } from '@/types/scene';
import type { SpatialIndex } from '@/core/spatial/rtree';
import { getRawElementBounds } from '@/core/geometry/bounds';
import {
  getDiamondVertices,
  getRegularPolygonVertices,
  getStarVertices,
  getTriangleVertices,
} from '@/core/geometry/math';
import { getLinearWorldPoints } from '@/core/geometry/hitTest';
import { pluginRegistry } from '@/plugins/PluginRegistry';
import { renderCodeElement, renderMathElement } from './codeMathRenderer';
import { renderFreehandElement } from './freehandRenderer';
import {
  buildRoughOptions,
  createDotsPattern,
  drawRoughDrawable,
  getCachedDrawable,
  getRoughGenerator,
} from './roughRenderer';
import { renderSwimlaneElement } from './swimlaneRenderer';
import { renderTableElement } from './tableRenderer';
import { renderTextBox } from './textRenderer';
import { renderEmbedElement, renderVectorElement } from './vectorEmbedRenderer';

const imageCache = new Map<string, HTMLImageElement>();

export function getLoadedImage(
  asset: BinaryAsset | undefined,
  onLoad?: () => void,
): HTMLImageElement | null {
  if (!asset || typeof Image === 'undefined') return null;
  const cached = imageCache.get(asset.id);
  if (cached) {
    return cached.complete && cached.naturalWidth > 0 ? cached : null;
  }
  const img = new Image();
  img.onload = () => {
    onLoad?.();
  };
  img.src = asset.dataUrl;
  imageCache.set(asset.id, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function applyStrokeDash(ctx: CanvasRenderingContext2D, el: SketchElement): void {
  if (el.strokeStyle === 'dashed') {
    ctx.setLineDash([Math.max(8, el.strokeWidth * 4), Math.max(6, el.strokeWidth * 3)]);
  } else if (el.strokeStyle === 'dotted') {
    ctx.setLineDash([Math.max(2, el.strokeWidth), Math.max(4, el.strokeWidth * 2.5)]);
  } else {
    ctx.setLineDash([]);
  }
}

function createGradientFill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  gradient?: GradientConfig,
): CanvasGradient | null {
  if (!gradient || gradient.stops.length === 0) return null;
  if (gradient.type === 'radial') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.max(w, h) / 2;
    const g = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, Math.max(1, r));
    for (const s of gradient.stops) g.addColorStop(s.offset, s.color);
    return g;
  }
  const rad = (gradient.angle * Math.PI) / 180;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const len = Math.hypot(w, h) / 2;
  const dx = Math.cos(rad) * len;
  const dy = Math.sin(rad) * len;
  const g = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  for (const s of gradient.stops) g.addColorStop(s.offset, s.color);
  return g;
}

function buildRoundedRectSvgPath(x: number, y: number, w: number, h: number, r: number): string {
  const cr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  if (cr <= 0) {
    return `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`;
  }
  return [
    `M ${x + cr} ${y}`,
    `L ${x + w - cr} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + cr}`,
    `L ${x + w} ${y + h - cr}`,
    `Q ${x + w} ${y + h} ${x + w - cr} ${y + h}`,
    `L ${x + cr} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - cr}`,
    `L ${x} ${y + cr}`,
    `Q ${x} ${y} ${x + cr} ${y}`,
    'Z',
  ].join(' ');
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const cr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, cr);
  } else {
    ctx.moveTo(x + cr, y);
    ctx.lineTo(x + w - cr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + cr);
    ctx.lineTo(x + w, y + h - cr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
    ctx.lineTo(x + cr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - cr);
    ctx.lineTo(x, y + cr);
    ctx.quadraticCurveTo(x, y, x + cr, y);
    ctx.closePath();
  }
}

function tracePolygon(ctx: CanvasRenderingContext2D, vertices: Point[]): void {
  if (vertices.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(vertices[0].x, vertices[0].y);
  for (let i = 1; i < vertices.length; i++) {
    ctx.lineTo(vertices[i].x, vertices[i].y);
  }
  ctx.closePath();
}

function fillAndStrokeCurrentPath(ctx: CanvasRenderingContext2D, el: SketchElement): void {
  if (el.fillStyle === 'gradient') {
    const grad = createGradientFill(ctx, el.x, el.y, el.width, el.height, el.gradient);
    if (grad) {
      ctx.fillStyle = grad;
      ctx.fill();
    }
  } else if (el.fillStyle === 'dots' && el.fillColor !== 'transparent') {
    const pat = createDotsPattern(ctx, el.fillColor);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fill();
    }
  } else if (el.fillStyle === 'solid' && el.fillColor !== 'transparent') {
    ctx.fillStyle = el.fillColor;
    ctx.fill();
  }

  if (el.strokeColor !== 'transparent' && el.strokeWidth > 0) {
    ctx.save();
    applyStrokeDash(ctx, el);
    ctx.strokeStyle = el.strokeColor;
    ctx.lineWidth = el.strokeWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  tip: Point,
  from: Point,
  type: ArrowheadType,
  strokeColor: string,
  strokeWidth: number,
): void {
  if (type === 'none') return;
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const size = Math.max(10, strokeWidth * 4.2);

  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(angle);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (type) {
    case 'arrow':
      ctx.beginPath();
      ctx.moveTo(-size, -size * 0.45);
      ctx.lineTo(0, 0);
      ctx.lineTo(-size, size * 0.45);
      ctx.stroke();
      break;
    case 'triangle':
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-size, -size * 0.45);
      ctx.lineTo(-size, size * 0.45);
      ctx.closePath();
      ctx.fill();
      break;
    case 'dot':
      ctx.beginPath();
      ctx.arc(-size * 0.35, 0, size * 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'diamond':
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-size * 0.55, -size * 0.35);
      ctx.lineTo(-size * 1.1, 0);
      ctx.lineTo(-size * 0.55, size * 0.35);
      ctx.closePath();
      ctx.fill();
      break;
    case 'bar':
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.45);
      ctx.lineTo(0, size * 0.45);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

function renderLinearElement(
  ctx: CanvasRenderingContext2D,
  el: LinearElement,
  options: RenderContextOptions,
): void {
  const pts = getLinearWorldPoints(el, options.elements, options.spatialIndex);
  if (pts.length < 2) return;

  ctx.save();
  ctx.strokeStyle = el.strokeColor;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  applyStrokeDash(ctx, el);

  const isCurved = el.routingMode === 'curved' && pts.length === 2;
  if (el.roughness > 0 && !isCurved) {
    const gen = getRoughGenerator();
    const ptsKey = pts.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(';');
    const drawable = getCachedDrawable(el, `linear-${ptsKey}-${el.routingMode}`, () =>
      gen.linearPath(
        pts.map((p) => [p.x, p.y]),
        { ...buildRoughOptions(el), fill: undefined },
      ),
    );
    drawRoughDrawable(ctx, drawable);
  } else if (isCurved) {
    const [a, b] = pts;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const ctrl = { x: mid.x - dy * 0.2, y: mid.y + dx * 0.2 };
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(ctrl.x, ctrl.y, b.x, b.y);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
  }

  // Arrowheads
  const startFrom = isCurved
    ? {
        x: (pts[0].x + pts[1].x) / 2 - (pts[1].y - pts[0].y) * 0.2,
        y: (pts[0].y + pts[1].y) / 2 + (pts[1].x - pts[0].x) * 0.2,
      }
    : pts[1];
  const endFrom = isCurved ? startFrom : pts[pts.length - 2];

  drawArrowhead(ctx, pts[0], startFrom, el.startArrowhead, el.strokeColor, el.strokeWidth);
  drawArrowhead(
    ctx,
    pts[pts.length - 1],
    endFrom,
    el.endArrowhead,
    el.strokeColor,
    el.strokeWidth,
  );

  // Label pill on connector/arrow
  if (el.label) {
    let midPt = pts[Math.floor(pts.length / 2)];
    if (pts.length === 2) {
      midPt = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    } else if (pts.length === 4 && el.routingMode === 'elbow') {
      midPt = { x: (pts[1].x + pts[2].x) / 2, y: (pts[1].y + pts[2].y) / 2 };
    }
    const fontSize = el.labelFontSize ?? 14;
    ctx.font = `500 ${fontSize}px Inter, system-ui, sans-serif`;
    const metrics = ctx.measureText(el.label);
    const pillW = metrics.width + 16;
    const pillH = fontSize + 10;
    ctx.fillStyle = el.labelBgColor ?? '#ffffff';
    ctx.strokeStyle = el.strokeColor;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    traceRoundedRect(ctx, midPt.x - pillW / 2, midPt.y - pillH / 2, pillW, pillH, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = el.labelColor ?? el.strokeColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.label, midPt.x, midPt.y);
  }
  ctx.restore();
}

export interface RenderContextOptions {
  assets: Record<string, BinaryAsset>;
  editingElementId?: string | null;
  onImageLoad?: () => void;
  theme?: 'light' | 'dark';
  elements?: Record<string, SketchElement>;
  spatialIndex?: SpatialIndex;
}

export function isElementHiddenByMindMap(
  el: SketchElement,
  elements?: Record<string, SketchElement>,
): boolean {
  if (!elements) return false;
  let parentId = el.mindMap?.parentId;
  if (
    !parentId &&
    (el.type === 'arrow' || el.type === 'connector') &&
    el.endBinding?.elementId
  ) {
    const target = elements[el.endBinding.elementId];
    if (target?.mindMap) {
      return isElementHiddenByMindMap(target, elements);
    }
  }
  const guard = new Set<string>();
  while (parentId && !guard.has(parentId)) {
    guard.add(parentId);
    const parent = elements[parentId];
    if (!parent || parent.isDeleted) break;
    if (parent.mindMap?.collapsed) return true;
    parentId = parent.mindMap?.parentId;
  }
  return false;
}

export function renderElement(
  ctx: CanvasRenderingContext2D,
  el: SketchElement,
  options: RenderContextOptions,
): void {
  if (el.isDeleted || !el.visible) return;
  if (isElementHiddenByMindMap(el, options.elements)) return;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity / 100));

  if (el.shadow?.enabled) {
    ctx.shadowColor = el.shadow.color;
    ctx.shadowBlur = el.shadow.blur;
    ctx.shadowOffsetX = el.shadow.offsetX;
    ctx.shadowOffsetY = el.shadow.offsetY;
  }

  if (el.angle !== 0) {
    const raw = getRawElementBounds(el);
    const cx = (raw.minX + raw.maxX) / 2;
    const cy = (raw.minY + raw.maxY) / 2;
    ctx.translate(cx, cy);
    ctx.rotate(el.angle);
    ctx.translate(-cx, -cy);
  }

  const x = Math.min(el.x, el.x + el.width);
  const y = Math.min(el.y, el.y + el.height);
  const w = Math.abs(el.width);
  const h = Math.abs(el.height);
  const gen = getRoughGenerator();

  const pluginKey = typeof el.customData?.pluginRenderer === 'string' ? el.customData.pluginRenderer : null;
  if (pluginKey) {
    const customRenderer = pluginRegistry.getRenderer(pluginKey);
    if (customRenderer) {
      customRenderer.render(ctx, el);
      ctx.restore();
      return;
    }
  }

  switch (el.type) {
    case 'rectangle':
    case 'rounded-rectangle': {
      const r = el.type === 'rounded-rectangle' ? Math.max(8, el.cornerRadius) : el.cornerRadius;
      const needsSpecialFill = el.fillStyle === 'gradient' || el.fillStyle === 'dots';
      if (el.roughness === 0 || needsSpecialFill) {
        traceRoundedRect(ctx, x, y, w, h, r);
        fillAndStrokeCurrentPath(ctx, el);
      }
      if (el.roughness > 0) {
        const opts = buildRoughOptions(el);
        if (needsSpecialFill) opts.fill = undefined;
        const drawable =
          r > 0
            ? getCachedDrawable(el, `rrect-${r}`, () =>
                gen.path(buildRoundedRectSvgPath(x, y, w, h, r), opts),
              )
            : getCachedDrawable(el, 'rect', () => gen.rectangle(x, y, w, h, opts));
        drawRoughDrawable(ctx, drawable);
      }
      break;
    }

    case 'ellipse': {
      const needsSpecialFill = el.fillStyle === 'gradient' || el.fillStyle === 'dots';
      if (el.roughness === 0 || needsSpecialFill) {
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
        fillAndStrokeCurrentPath(ctx, el);
      }
      if (el.roughness > 0) {
        const opts = buildRoughOptions(el);
        if (needsSpecialFill) opts.fill = undefined;
        const drawable = getCachedDrawable(el, 'ellipse', () =>
          gen.ellipse(x + w / 2, y + h / 2, w, h, opts),
        );
        drawRoughDrawable(ctx, drawable);
      }
      break;
    }

    case 'diamond':
    case 'triangle':
    case 'polygon':
    case 'star': {
      let verts: Point[] = [];
      let suffix: string = el.type;
      if (el.type === 'diamond') {
        verts = getDiamondVertices(x, y, w, h);
      } else if (el.type === 'triangle') {
        verts = getTriangleVertices(x, y, w, h);
      } else if (el.type === 'polygon') {
        verts = getRegularPolygonVertices(x, y, w, h, el.sides);
        suffix = `poly-${el.sides}`;
      } else if (el.type === 'star') {
        verts = getStarVertices(x, y, w, h, el.pointsCount, el.innerRadiusRatio);
        suffix = `star-${el.pointsCount}-${el.innerRadiusRatio}`;
      }
      const needsSpecialFill = el.fillStyle === 'gradient' || el.fillStyle === 'dots';
      if (el.roughness === 0 || needsSpecialFill) {
        tracePolygon(ctx, verts);
        fillAndStrokeCurrentPath(ctx, el);
      }
      if (el.roughness > 0) {
        const opts = buildRoughOptions(el);
        if (needsSpecialFill) opts.fill = undefined;
        const drawable = getCachedDrawable(el, suffix, () =>
          gen.polygon(
            verts.map((v) => [v.x, v.y]),
            opts,
          ),
        );
        drawRoughDrawable(ctx, drawable);
      }
      break;
    }

    case 'sticky-note': {
      const noteColor = el.fillColor !== 'transparent' ? el.fillColor : '#fef08a';
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = noteColor;
      traceRoundedRect(ctx, x, y, w, h, 4);
      ctx.fill();
      ctx.restore();
      // Folded bottom-right corner accent
      const fold = Math.min(18, Math.min(w, h) * 0.18);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.beginPath();
      ctx.moveTo(x + w - fold, y + h);
      ctx.lineTo(x + w, y + h - fold);
      ctx.lineTo(x + w - fold, y + h - fold);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'callout': {
      const tx = el.x + el.tailPoint.x;
      const ty = el.y + el.tailPoint.y;
      const r = Math.min(12, Math.min(w, h) / 4);
      const baseMid = x + w * 0.35;
      const tailW = Math.min(26, w * 0.25);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(baseMid + tailW, y + h);
      ctx.lineTo(tx, ty);
      ctx.lineTo(baseMid, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      fillAndStrokeCurrentPath(ctx, el);
      break;
    }

    case 'line':
    case 'polyline':
    case 'arrow':
    case 'connector':
      renderLinearElement(ctx, el, options);
      break;

    case 'freehand':
    case 'highlighter':
      renderFreehandElement(ctx, el, options.theme);
      break;

    case 'text': {
      if (options.editingElementId !== el.id) {
        const rawColor = el.strokeColor;
        const isDarkInk =
          rawColor === '#000000' || rawColor === '#0f172a' || rawColor === '#1e293b';
        const effectiveColor = options.theme === 'dark' && isDarkInk ? '#f8fafc' : rawColor;
        renderTextBox(ctx, {
          x,
          y,
          width: Math.max(40, w),
          height: Math.max(24, h),
          text: el.text,
          fontFamily: el.fontFamily,
          fontSize: el.fontSize,
          fontWeight: el.fontWeight,
          color: effectiveColor,
          textAlign: el.textAlign,
          verticalAlign: el.verticalAlign,
          lineHeight: el.lineHeight,
          direction: el.direction,
          padding: 4,
          autoFit: false,
        });
      }
      break;
    }

    case 'frame': {
      ctx.save();
      const frameBg =
        el.fillStyle !== 'none' && el.fillColor !== 'transparent'
          ? el.fillColor
          : options.theme === 'dark'
            ? 'rgba(30, 41, 59, 0.32)'
            : 'rgba(241, 245, 249, 0.45)';
      ctx.fillStyle = frameBg;
      traceRoundedRect(ctx, x, y, w, h, el.cornerRadius || 10);
      ctx.fill();
      ctx.strokeStyle = el.strokeColor !== 'transparent' ? el.strokeColor : '#94a3b8';
      ctx.lineWidth = Math.max(1.5, el.strokeWidth);
      applyStrokeDash(ctx, el);
      ctx.stroke();
      ctx.setLineDash([]);

      // Frame Title Pill
      const title = el.title || 'Frame';
      ctx.font = '600 12px Inter, system-ui, sans-serif';
      const titleW = Math.min(w, ctx.measureText(title).width + 20);
      ctx.fillStyle = options.theme === 'dark' ? '#334155' : '#e2e8f0';
      traceRoundedRect(ctx, x, y - 26, titleW, 22, 6);
      ctx.fill();
      ctx.fillStyle = options.theme === 'dark' ? '#f8fafc' : '#1e293b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, x + 10, y - 15);
      ctx.restore();
      break;
    }

    case 'image': {
      const asset = options.assets[el.assetId];
      const img = getLoadedImage(asset, options.onImageLoad);
      ctx.save();
      // Apply mask shape clipping
      const r = el.maskShape === 'rounded' ? Math.max(12, el.cornerRadius) : el.cornerRadius;
      if (el.maskShape === 'circle') {
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.clip();
      } else if (el.maskShape === 'diamond') {
        tracePolygon(ctx, getDiamondVertices(x, y, w, h));
        ctx.clip();
      } else if (el.maskShape === 'star') {
        tracePolygon(ctx, getStarVertices(x, y, w, h, 5, 0.45));
        ctx.clip();
      } else if (el.maskShape === 'hexagon') {
        tracePolygon(ctx, getRegularPolygonVertices(x, y, w, h, 6));
        ctx.clip();
      } else if (r > 0) {
        traceRoundedRect(ctx, x, y, w, h, r);
        ctx.clip();
      }

      if (el.filters) {
        const f = el.filters;
        ctx.filter = `grayscale(${f.grayscale}%) sepia(${f.sepia}%) brightness(${f.brightness}%) contrast(${f.contrast}%) blur(${f.blur}px) invert(${f.invert}%)`;
      }

      if (img) {
        if (el.crop) {
          ctx.drawImage(
            img,
            el.crop.x,
            el.crop.y,
            el.crop.width,
            el.crop.height,
            x,
            y,
            w,
            h,
          );
        } else {
          ctx.drawImage(img, x, y, w, h);
        }
      } else {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#64748b';
        ctx.font = '500 13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Image', x + w / 2, y + h / 2);
      }
      ctx.restore();
      break;
    }

    case 'table':
      renderTableElement(ctx, el);
      break;

    case 'swimlane':
      renderSwimlaneElement(ctx, el);
      break;

    case 'code':
      renderCodeElement(ctx, el);
      break;

    case 'math':
      renderMathElement(ctx, el, options.onImageLoad);
      break;

    case 'vector':
      renderVectorElement(ctx, el);
      break;

    case 'embed':
      renderEmbedElement(ctx, el);
      break;
  }

  // Mind-map collapsed branch pill badge
  if (el.mindMap?.collapsed) {
    ctx.save();
    ctx.shadowColor = 'transparent';
    const bx = x + w + 10;
    const by = y + h / 2;
    ctx.fillStyle = '#4f46e5';
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', bx, by + 0.5);
    ctx.restore();
  }

  // Bound text inside containers (if not actively being edited)
  if (el.boundText && el.boundText.text && options.editingElementId !== el.id) {
    const rawBoundColor = el.boundText.textColor ?? el.strokeColor;
    const isTransparentContainer =
      el.type !== 'sticky-note' &&
      (el.fillStyle === 'none' || el.fillColor === 'transparent');
    const isDarkInk =
      rawBoundColor === '#000000' || rawBoundColor === '#0f172a' || rawBoundColor === '#1e293b';
    const effectiveBoundColor =
      options.theme === 'dark' && isTransparentContainer && isDarkInk
        ? '#f8fafc'
        : rawBoundColor;
    renderTextBox(ctx, {
      x,
      y,
      width: w,
      height: h,
      text: el.boundText.text,
      fontFamily: el.boundText.fontFamily,
      fontSize: el.boundText.fontSize,
      fontWeight: el.boundText.fontWeight,
      color: effectiveBoundColor,
      textAlign: el.boundText.textAlign,
      verticalAlign: el.boundText.verticalAlign,
      lineHeight: el.boundText.lineHeight,
      direction: el.boundText.direction,
      padding: 12,
      autoFit: true,
    });
  }

  // Subtle hyperlink badge if element has a URL
  if (el.link) {
    ctx.save();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#4f46e5';
    ctx.beginPath();
    ctx.arc(x + w - 10, y + 10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('↗', x + w - 10, y + 10.5);
    ctx.restore();
  }

  ctx.restore();
}
