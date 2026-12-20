import type { SketchElement } from '@/types/elements';
import type { BinaryAsset, SketchPage } from '@/types/scene';
import { getCombinedBounds } from '@/core/geometry/bounds';
import { getLinearWorldPoints } from '@/core/geometry/hitTest';
import {
  detectTextDirection,
  getDiamondVertices,
  getRegularPolygonVertices,
  getStarVertices,
  getTriangleVertices,
} from '@/core/geometry/math';
import { getFreehandPathData } from '@/engine/renderers/freehandRenderer';
import { resolveFontStack } from '@/engine/renderers/fontUtils';
import { getTableColOffsets, getTableRowOffsets } from '@/engine/renderers/tableRenderer';

function escXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function strokeDashAttr(el: SketchElement): string {
  if (el.strokeStyle === 'dashed') return ' stroke-dasharray="10 6"';
  if (el.strokeStyle === 'dotted') return ' stroke-dasharray="2 5"';
  return '';
}

function renderSvgText(
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  fontSize: number,
  fontFamily: string,
  color: string,
  align: 'left' | 'center' | 'right',
  valign: 'top' | 'middle' | 'bottom',
): string {
  if (!text) return '';
  const dir = detectTextDirection(text);
  const lines = text.split('\n');
  const lineStep = fontSize * 1.25;
  const totalH = lines.length * lineStep;
  const startY =
    valign === 'middle'
      ? y + (h - totalH) / 2 + fontSize * 0.85
      : valign === 'bottom'
        ? y + h - totalH + fontSize * 0.85
        : y + fontSize;
  const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : dir === 'rtl' ? 'end' : 'start';
  const tx =
    align === 'center'
      ? x + w / 2
      : align === 'right' || dir === 'rtl'
        ? x + w - 8
        : x + 8;

  const fontStack = escXml(resolveFontStack(fontFamily));
  const tspans = lines
    .map((line, idx) => `<tspan x="${tx}" dy="${idx === 0 ? 0 : lineStep}">${escXml(line)}</tspan>`)
    .join('');

  return `<text x="${tx}" y="${startY}" fill="${escXml(color)}" font-family="${fontStack}" font-size="${fontSize}" text-anchor="${anchor}" direction="${dir}" unicode-bidi="plaintext">${tspans}</text>`;
}

export function exportPageToSvg(
  page: SketchPage,
  assets: Record<string, BinaryAsset>,
  options: { transparent?: boolean; selectionIds?: string[]; theme?: 'light' | 'dark' } = {},
): string {
  const pad = 32;
  const selSet = options.selectionIds && options.selectionIds.length > 0 ? new Set(options.selectionIds) : null;
  const elements = page.elementOrder
    .map((id) => page.elements[id])
    .filter((el): el is SketchElement => Boolean(el && !el.isDeleted && el.visible && (!selSet || selSet.has(el.id))));

  const bounds = getCombinedBounds(elements) ?? {
    minX: 0,
    minY: 0,
    maxX: 800,
    maxY: 600,
    width: 800,
    height: 600,
    cx: 400,
    cy: 300,
  };

  const w = Math.max(100, Math.ceil(bounds.width + pad * 2));
  const h = Math.max(100, Math.ceil(bounds.height + pad * 2));
  const bg =
    options.transparent
      ? 'none'
      : options.theme === 'dark' && page.backgroundColor === '#ffffff'
        ? '#0f172a'
        : page.backgroundColor;

  const bodyParts: string[] = [];

  for (const el of elements) {
    const fill = el.fillStyle !== 'none' && el.fillColor !== 'transparent' ? el.fillColor : 'none';
    const stroke = el.strokeColor !== 'transparent' ? el.strokeColor : 'none';
    const dash = strokeDashAttr(el);
    const opacity = el.opacity < 100 ? ` opacity="${(el.opacity / 100).toFixed(2)}"` : '';
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const transform = el.angle !== 0 ? ` transform="rotate(${((el.angle * 180) / Math.PI).toFixed(2)} ${cx} ${cy})"` : '';

    let shapeSvg = '';
    switch (el.type) {
      case 'rectangle':
      case 'rounded-rectangle':
      case 'sticky-note':
      case 'frame': {
        const rx = el.type === 'rounded-rectangle' ? Math.max(8, el.cornerRadius) : el.cornerRadius;
        const noteFill = el.type === 'sticky-note' && fill === 'none' ? '#fef08a' : fill;
        shapeSvg = `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${rx}" fill="${escXml(noteFill)}" stroke="${escXml(stroke)}" stroke-width="${el.strokeWidth}"${dash} />`;
        if (el.type === 'frame') {
          shapeSvg += `<text x="${el.x + 6}" y="${el.y - 8}" font-family="Inter, sans-serif" font-size="12" font-weight="600" fill="${escXml(stroke)}">${escXml(el.title)}</text>`;
        }
        break;
      }
      case 'ellipse':
        shapeSvg = `<ellipse cx="${cx}" cy="${cy}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${escXml(fill)}" stroke="${escXml(stroke)}" stroke-width="${el.strokeWidth}"${dash} />`;
        break;
      case 'diamond':
      case 'triangle':
      case 'polygon':
      case 'star': {
        let verts: { x: number; y: number }[] = [];
        if (el.type === 'diamond') {
          verts = getDiamondVertices(el.x, el.y, el.width, el.height);
        } else if (el.type === 'triangle') {
          verts = getTriangleVertices(el.x, el.y, el.width, el.height);
        } else if (el.type === 'polygon') {
          verts = getRegularPolygonVertices(el.x, el.y, el.width, el.height, el.sides);
        } else if (el.type === 'star') {
          verts = getStarVertices(el.x, el.y, el.width, el.height, el.pointsCount, el.innerRadiusRatio);
        }
        const ptsAttr = verts.map((v) => `${v.x.toFixed(1)},${v.y.toFixed(1)}`).join(' ');
        shapeSvg = `<polygon points="${ptsAttr}" fill="${escXml(fill)}" stroke="${escXml(stroke)}" stroke-width="${el.strokeWidth}"${dash} />`;
        break;
      }
      case 'line':
      case 'polyline':
      case 'arrow':
      case 'connector': {
        const pts = getLinearWorldPoints(el, page.elements);
        const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
        const markerEnd = el.endArrowhead !== 'none' ? ' marker-end="url(#sf-arrow)"' : '';
        shapeSvg = `<path d="${d}" fill="none" stroke="${escXml(stroke)}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dash}${markerEnd} />`;
        if (el.label && pts.length >= 2) {
          const mid = pts[Math.floor(pts.length / 2)];
          shapeSvg += `<text x="${mid.x}" y="${mid.y - 6}" text-anchor="middle" font-family="Inter, sans-serif" font-size="13" fill="${escXml(stroke)}">${escXml(el.label)}</text>`;
        }
        break;
      }
      case 'freehand':
      case 'highlighter': {
        const d = getFreehandPathData(el);
        const extraOp = el.type === 'highlighter' ? ' opacity="0.38"' : '';
        shapeSvg = `<path d="${d}" transform="translate(${el.x} ${el.y})" fill="${escXml(stroke)}"${extraOp} />`;
        break;
      }
      case 'text':
        shapeSvg = renderSvgText(
          el.x,
          el.y,
          el.width,
          el.height,
          el.text,
          el.fontSize,
          el.fontFamily,
          stroke === 'none' ? '#0f172a' : stroke,
          el.textAlign,
          el.verticalAlign,
        );
        break;
      case 'table': {
        const xs = getTableColOffsets(el);
        const ys = getTableRowOffsets(el);
        const parts: string[] = [
          `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" fill="#ffffff" stroke="${escXml(stroke)}" stroke-width="1.5" />`,
        ];
        for (let r = 0; r < el.rows; r++) {
          for (let c = 0; c < el.cols; c++) {
            const cell = el.cells[`${r},${c}`];
            if (cell?.mergedInto) continue;
            const rs = cell?.rowSpan ?? 1;
            const cs = cell?.colSpan ?? 1;
            const rx = el.x + xs[c];
            const ry = el.y + ys[r];
            const rw = xs[c + cs] - xs[c];
            const rh = ys[r + rs] - ys[r];
            const cbg = cell?.bgColor || (el.headerRow && r === 0 ? '#eef2ff' : 'none');
            parts.push(`<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${escXml(cbg)}" stroke="#cbd5e1" stroke-width="1" />`);
            if (cell?.text) {
              parts.push(`<text x="${rx + 8}" y="${ry + rh / 2 + 4}" font-family="Inter, sans-serif" font-size="13" fill="#0f172a">${escXml(cell.text)}</text>`);
            }
          }
        }
        shapeSvg = parts.join('');
        break;
      }
      case 'image': {
        const asset = assets[el.assetId];
        if (asset) {
          shapeSvg = `<image href="${escXml(asset.dataUrl)}" x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" preserveAspectRatio="none" />`;
        }
        break;
      }
      case 'vector': {
        const sx = el.width / Math.max(1, el.viewBox.width);
        const sy = el.height / Math.max(1, el.viewBox.height);
        const paths = el.paths
          .map(
            (p) =>
              `<path d="${escXml(p.d)}" fill="${escXml(p.fill ?? 'none')}" stroke="${escXml(p.stroke ?? stroke)}" stroke-width="${p.strokeWidth ?? 1.8}" stroke-linecap="round" stroke-linejoin="round" />`,
          )
          .join('');
        shapeSvg = `<g transform="translate(${el.x} ${el.y}) scale(${sx} ${sy})">${paths}</g>`;
        break;
      }
      default:
        shapeSvg = `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${el.cornerRadius}" fill="${escXml(fill)}" stroke="${escXml(stroke)}" stroke-width="${el.strokeWidth}" />`;
    }

    if (el.boundText?.text) {
      shapeSvg += renderSvgText(
        el.x,
        el.y,
        el.width,
        el.height,
        el.boundText.text,
        el.boundText.fontSize,
        el.boundText.fontFamily,
        el.boundText.textColor ?? (stroke === 'none' ? '#0f172a' : stroke),
        el.boundText.textAlign,
        el.boundText.verticalAlign,
      );
    }

    bodyParts.push(`<g${opacity}${transform}>${shapeSvg}</g>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <marker id="sf-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" stroke="context-stroke" />
    </marker>
  </defs>
  ${bg !== 'none' ? `<rect width="100%" height="100%" fill="${escXml(bg)}" />` : ''}
  <g transform="translate(${pad - bounds.minX} ${pad - bounds.minY})">
    ${bodyParts.join('\n    ')}
  </g>
</svg>`;
}
