import type { Point, VectorElement, VectorPath } from '@/types/elements';
import type { StyleDefaults } from '@/types/tools';
import { createBaseElementProps } from '@/core/geometry/elementOps';

function attrMapFromString(tagContent: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tagContent)) !== null) {
    attrs[m[1]] = m[2] ?? m[3] ?? '';
  }
  return attrs;
}

function rectToPath(x: number, y: number, w: number, h: number, rx = 0, ry = 0): string {
  const r = Math.min(rx || ry, w / 2, h / 2);
  if (r <= 0) return `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z`;
  return `M ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h} H ${x + r} Q ${x} ${y + h} ${x} ${y + h - r} V ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
}

function ellipseToPath(cx: number, cy: number, rx: number, ry: number): string {
  return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
}

function pointsAttrToPath(pointsStr: string, close: boolean): string {
  const nums = pointsStr
    .trim()
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => !Number.isNaN(n));
  if (nums.length < 4) return '';
  const parts: string[] = [`M ${nums[0]} ${nums[1]}`];
  for (let i = 2; i < nums.length - 1; i += 2) {
    parts.push(`L ${nums[i]} ${nums[i + 1]}`);
  }
  if (close) parts.push('Z');
  return parts.join(' ');
}

export function parseSvgSnippetToPaths(svgBodyOrDoc: string): {
  paths: VectorPath[];
  viewBox: { width: number; height: number };
} {
  let width = 24;
  let height = 24;

  const vbMatch = svgBodyOrDoc.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (vbMatch) {
    const parts = vbMatch[1].trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      width = parts[2];
      height = parts[3];
    }
  } else {
    const wMatch = svgBodyOrDoc.match(/\bwidth\s*=\s*["']([\d.]+)/i);
    const hMatch = svgBodyOrDoc.match(/\bheight\s*=\s*["']([\d.]+)/i);
    if (wMatch && Number(wMatch[1]) > 0) width = Number(wMatch[1]);
    if (hMatch && Number(hMatch[1]) > 0) height = Number(hMatch[1]);
  }

  const paths: VectorPath[] = [];
  const tagRe = /<(path|rect|circle|ellipse|line|polyline|polygon)\b([^>]*)\/?>/gi;
  let match: RegExpExecArray | null;

  while ((match = tagRe.exec(svgBodyOrDoc)) !== null) {
    const tag = match[1].toLowerCase();
    const attrs = attrMapFromString(match[2]);
    let d = '';
    if (tag === 'path') {
      d = attrs.d ?? '';
    } else if (tag === 'rect') {
      d = rectToPath(
        Number(attrs.x ?? 0),
        Number(attrs.y ?? 0),
        Number(attrs.width ?? 0),
        Number(attrs.height ?? 0),
        Number(attrs.rx ?? 0),
        Number(attrs.ry ?? 0),
      );
    } else if (tag === 'circle') {
      const r = Number(attrs.r ?? 0);
      d = ellipseToPath(Number(attrs.cx ?? 0), Number(attrs.cy ?? 0), r, r);
    } else if (tag === 'ellipse') {
      d = ellipseToPath(
        Number(attrs.cx ?? 0),
        Number(attrs.cy ?? 0),
        Number(attrs.rx ?? 0),
        Number(attrs.ry ?? 0),
      );
    } else if (tag === 'line') {
      d = `M ${Number(attrs.x1 ?? 0)} ${Number(attrs.y1 ?? 0)} L ${Number(attrs.x2 ?? 0)} ${Number(attrs.y2 ?? 0)}`;
    } else if (tag === 'polyline' || tag === 'polygon') {
      d = pointsAttrToPath(attrs.points ?? '', tag === 'polygon');
    }

    if (!d) continue;
    paths.push({
      d,
      stroke: attrs.stroke,
      fill: attrs.fill,
      strokeWidth: attrs['stroke-width'] ? Number(attrs['stroke-width']) : undefined,
    });
  }

  return { paths, viewBox: { width, height } };
}

export function createVectorElementFromSvg(
  svgMarkup: string,
  pageId: string,
  style: StyleDefaults,
  center: Point,
  options?: { size?: number; name?: string; iconId?: string },
): VectorElement {
  const { paths, viewBox } = parseSvgSnippetToPaths(svgMarkup);
  const targetSize = options?.size ?? 84;
  const aspect = viewBox.width / Math.max(1, viewBox.height);
  const w = aspect >= 1 ? targetSize : Math.round(targetSize * aspect);
  const h = aspect >= 1 ? Math.round(targetSize / aspect) : targetSize;

  return {
    ...createBaseElementProps(pageId, style, {
      x: center.x - w / 2,
      y: center.y - h / 2,
      width: Math.max(24, w),
      height: Math.max(24, h),
      name: options?.name,
    }),
    type: 'vector',
    paths,
    viewBox,
    iconId: options?.iconId,
  };
}
