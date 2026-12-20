import type { TableElement } from '@/types/elements';

export function getTableCellKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function getTableRowOffsets(el: TableElement): number[] {
  const ys: number[] = [0];
  let acc = 0;
  for (let r = 0; r < el.rows; r++) {
    acc += el.rowHeights[r] ?? 36;
    ys.push(acc);
  }
  return ys;
}

export function getTableColOffsets(el: TableElement): number[] {
  const xs: number[] = [0];
  let acc = 0;
  for (let c = 0; c < el.cols; c++) {
    acc += el.colWidths[c] ?? 110;
    xs.push(acc);
  }
  return xs;
}

export function renderTableElement(ctx: CanvasRenderingContext2D, el: TableElement): void {
  const xs = getTableColOffsets(el);
  const ys = getTableRowOffsets(el);
  const totalW = xs[xs.length - 1] ?? el.width;
  const totalH = ys[ys.length - 1] ?? el.height;

  ctx.save();
  ctx.translate(el.x, el.y);

  // Outer card background
  ctx.fillStyle = el.fillStyle !== 'none' && el.fillColor !== 'transparent' ? el.fillColor : '#ffffff';
  ctx.fillRect(0, 0, totalW, totalH);

  // Cells
  for (let r = 0; r < el.rows; r++) {
    for (let c = 0; c < el.cols; c++) {
      const key = getTableCellKey(r, c);
      const cell = el.cells[key];
      if (cell?.mergedInto) continue;

      const rowSpan = Math.max(1, Math.min(el.rows - r, cell?.rowSpan ?? 1));
      const colSpan = Math.max(1, Math.min(el.cols - c, cell?.colSpan ?? 1));
      const cx = xs[c];
      const cy = ys[r];
      const cw = xs[c + colSpan] - cx;
      const ch = ys[r + rowSpan] - cy;

      const isHeader = el.headerRow && r === 0;
      const bg = cell?.bgColor || (isHeader ? '#eef2ff' : undefined);
      if (bg) {
        ctx.fillStyle = bg;
        ctx.fillRect(cx, cy, cw, ch);
      }

      ctx.strokeStyle = el.strokeColor !== 'transparent' ? el.strokeColor : '#cbd5e1';
      ctx.lineWidth = Math.max(1, el.strokeWidth * 0.6);
      ctx.strokeRect(cx, cy, cw, ch);

      const text = cell?.text ?? '';
      if (text) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(cx + 4, cy + 2, Math.max(0, cw - 8), Math.max(0, ch - 4));
        ctx.clip();

        const isBold = cell?.bold || isHeader;
        ctx.font = `${isBold ? 600 : 400} 13px Inter, system-ui, sans-serif`;
        ctx.fillStyle = cell?.textColor || (el.strokeColor !== 'transparent' ? el.strokeColor : '#0f172a');
        ctx.textBaseline = 'middle';
        const align = cell?.align ?? 'left';
        ctx.textAlign = align;
        const tx = align === 'center' ? cx + cw / 2 : align === 'right' ? cx + cw - 8 : cx + 8;
        ctx.fillText(text, tx, cy + ch / 2);
        ctx.restore();
      }
    }
  }

  // Outer border
  ctx.strokeStyle = el.strokeColor !== 'transparent' ? el.strokeColor : '#64748b';
  ctx.lineWidth = Math.max(1.5, el.strokeWidth);
  ctx.strokeRect(0, 0, totalW, totalH);
  ctx.restore();
}
