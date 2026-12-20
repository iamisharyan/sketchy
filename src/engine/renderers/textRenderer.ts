import type { TextAlign, TextDirection, VerticalAlign } from '@/types/elements';
import { detectTextDirection } from '@/core/geometry/math';
import { resolveFontStack } from './fontUtils';

export interface TextRenderBox {
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  color: string;
  textAlign: TextAlign;
  verticalAlign: VerticalAlign;
  lineHeight: number;
  direction?: TextDirection;
  padding?: number;
  autoFit?: boolean;
}

export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  const usableWidth = Math.max(20, maxWidth);

  for (const para of paragraphs) {
    if (para === '') {
      lines.push('');
      continue;
    }
    const words = para.split(/(\s+)/);
    let currentLine = '';

    for (const token of words) {
      const candidate = currentLine + token;
      if (ctx.measureText(candidate).width <= usableWidth || currentLine === '') {
        currentLine = candidate;
      } else {
        lines.push(currentLine.trimEnd());
        currentLine = token.trimStart();
      }
    }
    if (currentLine !== '') {
      lines.push(currentLine.trimEnd());
    }
  }
  return lines.length > 0 ? lines : [''];
}

export function renderTextBox(ctx: CanvasRenderingContext2D, box: TextRenderBox): void {
  if (!box.text) return;
  const pad = box.padding ?? 10;
  const innerWidth = Math.max(16, box.width - pad * 2);
  const innerHeight = Math.max(16, box.height - pad * 2);

  let fontSize = box.fontSize;
  const fontStack = resolveFontStack(box.fontFamily);
  const weight = box.fontWeight ?? 400;

  ctx.save();
  let lines: string[] = [];
  if (box.autoFit) {
    while (fontSize > 9) {
      ctx.font = `${weight} ${fontSize}px ${fontStack}`;
      lines = wrapTextLines(ctx, box.text, innerWidth);
      const totalH = lines.length * fontSize * box.lineHeight;
      if (totalH <= innerHeight) break;
      fontSize -= 1;
    }
  }
  ctx.font = `${weight} ${fontSize}px ${fontStack}`;
  if (lines.length === 0) {
    lines = wrapTextLines(ctx, box.text, innerWidth);
  }

  const resolvedDir =
    box.direction && box.direction !== 'auto' ? box.direction : detectTextDirection(box.text);
  if ('direction' in ctx) {
    ctx.direction = resolvedDir;
  }

  ctx.fillStyle = box.color === 'transparent' ? '#0f172a' : box.color;
  ctx.textBaseline = 'top';

  const lineStep = fontSize * box.lineHeight;
  const totalHeight = lines.length * lineStep;

  let startY = box.y + pad;
  if (box.verticalAlign === 'middle') {
    startY = box.y + Math.max(pad, (box.height - totalHeight) / 2);
  } else if (box.verticalAlign === 'bottom') {
    startY = box.y + Math.max(pad, box.height - pad - totalHeight);
  }

  let anchorX = box.x + pad;
  if (box.textAlign === 'center') {
    ctx.textAlign = 'center';
    anchorX = box.x + box.width / 2;
  } else if (box.textAlign === 'right') {
    ctx.textAlign = 'right';
    anchorX = box.x + box.width - pad;
  } else {
    ctx.textAlign = resolvedDir === 'rtl' ? 'right' : 'left';
    anchorX = resolvedDir === 'rtl' ? box.x + box.width - pad : box.x + pad;
  }

  // Clip text softly inside container when autoFit is enabled
  if (box.autoFit) {
    ctx.beginPath();
    ctx.rect(box.x + 2, box.y + 2, Math.max(0, box.width - 4), Math.max(0, box.height - 4));
    ctx.clip();
  }

  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], anchorX, startY + i * lineStep);
  }
  ctx.restore();
}
