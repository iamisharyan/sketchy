import type { SketchElement, TableCell, TableElement } from '@/types/elements';
import type { StyleDefaults } from '@/types/tools';
import { bumpVersion, createBaseElementProps } from '@/core/geometry/elementOps';

export function createDefaultTable(
  pageId: string,
  style: StyleDefaults,
  x: number,
  y: number,
  rows = 3,
  cols = 3,
): TableElement {
  const colWidths = Array.from({ length: cols }, () => 120);
  const rowHeights = Array.from({ length: rows }, () => 38);
  const cells: Record<string, TableCell> = {};
  for (let c = 0; c < cols; c++) {
    cells[`0,${c}`] = { text: `Col ${c + 1}`, bold: true };
  }
  return {
    ...createBaseElementProps(pageId, style, {
      x,
      y,
      width: colWidths.reduce((a, b) => a + b, 0),
      height: rowHeights.reduce((a, b) => a + b, 0),
      fillColor: '#ffffff',
      fillStyle: 'solid',
      roughness: 0,
    }),
    type: 'table',
    rows,
    cols,
    colWidths,
    rowHeights,
    cells,
    headerRow: true,
  };
}

function recalcTableBounds(el: TableElement): TableElement {
  const width = el.colWidths.reduce((a, b) => a + b, 0);
  const height = el.rowHeights.reduce((a, b) => a + b, 0);
  return bumpVersion({ ...el, width, height });
}

export function setTableCellText(el: TableElement, row: number, col: number, text: string): TableElement {
  const key = `${row},${col}`;
  const prev = el.cells[key] ?? { text: '' };
  return bumpVersion({
    ...el,
    cells: {
      ...el.cells,
      [key]: { ...prev, text },
    },
  });
}

export function addTableRow(el: TableElement, atIndex = el.rows): TableElement {
  const nextCells: Record<string, TableCell> = {};
  for (const [k, cell] of Object.entries(el.cells)) {
    const [r, c] = k.split(',').map(Number);
    const nr = r >= atIndex ? r + 1 : r;
    nextCells[`${nr},${c}`] = { ...cell };
  }
  const nextHeights = [...el.rowHeights];
  nextHeights.splice(atIndex, 0, 38);
  return recalcTableBounds({
    ...el,
    rows: el.rows + 1,
    rowHeights: nextHeights,
    cells: nextCells,
  });
}

export function deleteTableRow(el: TableElement, rowIndex: number): TableElement {
  if (el.rows <= 1) return el;
  const nextCells: Record<string, TableCell> = {};
  for (const [k, cell] of Object.entries(el.cells)) {
    const [r, c] = k.split(',').map(Number);
    if (r === rowIndex) continue;
    const nr = r > rowIndex ? r - 1 : r;
    nextCells[`${nr},${c}`] = { ...cell };
  }
  const nextHeights = el.rowHeights.filter((_, idx) => idx !== rowIndex);
  return recalcTableBounds({
    ...el,
    rows: el.rows - 1,
    rowHeights: nextHeights,
    cells: nextCells,
  });
}

export function addTableCol(el: TableElement, atIndex = el.cols): TableElement {
  const nextCells: Record<string, TableCell> = {};
  for (const [k, cell] of Object.entries(el.cells)) {
    const [r, c] = k.split(',').map(Number);
    const nc = c >= atIndex ? c + 1 : c;
    nextCells[`${r},${nc}`] = { ...cell };
  }
  const nextWidths = [...el.colWidths];
  nextWidths.splice(atIndex, 0, 120);
  return recalcTableBounds({
    ...el,
    cols: el.cols + 1,
    colWidths: nextWidths,
    cells: nextCells,
  });
}

export function deleteTableCol(el: TableElement, colIndex: number): TableElement {
  if (el.cols <= 1) return el;
  const nextCells: Record<string, TableCell> = {};
  for (const [k, cell] of Object.entries(el.cells)) {
    const [r, c] = k.split(',').map(Number);
    if (c === colIndex) continue;
    const nc = c > colIndex ? c - 1 : c;
    nextCells[`${r},${nc}`] = { ...cell };
  }
  const nextWidths = el.colWidths.filter((_, idx) => idx !== colIndex);
  return recalcTableBounds({
    ...el,
    cols: el.cols - 1,
    colWidths: nextWidths,
    cells: nextCells,
  });
}

export function mergeTableCells(
  el: TableElement,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
): TableElement {
  const minR = Math.max(0, Math.min(r1, r2));
  const maxR = Math.min(el.rows - 1, Math.max(r1, r2));
  const minC = Math.max(0, Math.min(c1, c2));
  const maxC = Math.min(el.cols - 1, Math.max(c1, c2));
  if (minR === maxR && minC === maxC) return el;

  const nextCells = { ...el.cells };
  const topLeftKey = `${minR},${minC}`;
  const collectedTexts: string[] = [];

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const k = `${r},${c}`;
      const existing = nextCells[k];
      if (existing?.text) collectedTexts.push(existing.text);
      if (r === minR && c === minC) continue;
      nextCells[k] = { text: '', mergedInto: topLeftKey };
    }
  }

  nextCells[topLeftKey] = {
    ...(nextCells[topLeftKey] ?? { text: '' }),
    text: collectedTexts.join(' '),
    rowSpan: maxR - minR + 1,
    colSpan: maxC - minC + 1,
    mergedInto: undefined,
  };

  return bumpVersion({ ...el, cells: nextCells });
}

export function unmergeTableCell(el: TableElement, row: number, col: number): TableElement {
  const key = `${row},${col}`;
  const cell = el.cells[key];
  if (!cell || ((cell.rowSpan ?? 1) <= 1 && (cell.colSpan ?? 1) <= 1)) return el;

  const nextCells = { ...el.cells };
  const rowSpan = cell.rowSpan ?? 1;
  const colSpan = cell.colSpan ?? 1;
  for (let r = row; r < row + rowSpan; r++) {
    for (let c = col; c < col + colSpan; c++) {
      const k = `${r},${c}`;
      if (r === row && c === col) {
        nextCells[k] = { ...cell, rowSpan: 1, colSpan: 1 };
      } else if (nextCells[k]?.mergedInto === key) {
        nextCells[k] = { text: '' };
      }
    }
  }
  return bumpVersion({ ...el, cells: nextCells });
}

export function sortTableByColumn(
  el: TableElement,
  colIndex: number,
  ascending = true,
): TableElement {
  const startRow = el.headerRow && el.rows > 1 ? 1 : 0;
  const dataRows: Record<number, TableCell>[] = [];
  for (let r = startRow; r < el.rows; r++) {
    const rowObj: Record<number, TableCell> = {};
    for (let c = 0; c < el.cols; c++) {
      rowObj[c] = el.cells[`${r},${c}`] ? { ...el.cells[`${r},${c}`] } : { text: '' };
    }
    dataRows.push(rowObj);
  }

  dataRows.sort((a, b) => {
    const va = (a[colIndex]?.text ?? '').trim();
    const vb = (b[colIndex]?.text ?? '').trim();
    const na = Number(va);
    const nb = Number(vb);
    let cmp = 0;
    if (va !== '' && vb !== '' && !Number.isNaN(na) && !Number.isNaN(nb)) {
      cmp = na - nb;
    } else {
      cmp = va.localeCompare(vb, undefined, { numeric: true, sensitivity: 'base' });
    }
    return ascending ? cmp : -cmp;
  });

  const nextCells: Record<string, TableCell> = {};
  if (startRow === 1) {
    for (let c = 0; c < el.cols; c++) {
      if (el.cells[`0,${c}`]) nextCells[`0,${c}`] = { ...el.cells[`0,${c}`] };
    }
  }
  dataRows.forEach((rowObj, idx) => {
    const targetRow = startRow + idx;
    for (let c = 0; c < el.cols; c++) {
      nextCells[`${targetRow},${c}`] = rowObj[c];
    }
  });

  return bumpVersion({ ...el, cells: nextCells });
}

export function parseSpreadsheetText(text: string): string[][] | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const lines = trimmed.split(/\r?\n/).filter((l) => l.length > 0);
  if (lines.length === 0) return null;

  const isTsv = lines.some((l) => l.includes('\t'));
  const isCsv = !isTsv && lines.length >= 2 && lines.every((l) => l.includes(','));
  if (!isTsv && !isCsv) return null;

  const parseCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const matrix = lines.map((line) => (isTsv ? line.split('\t').map((s) => s.trim()) : parseCsvLine(line)));
  const maxCols = Math.max(...matrix.map((r) => r.length));
  if (maxCols < 2 && matrix.length < 2) return null;
  return matrix.map((r) => {
    const padded = [...r];
    while (padded.length < maxCols) padded.push('');
    return padded;
  });
}

export function createTableFromMatrix(
  matrix: string[][],
  pageId: string,
  style: StyleDefaults,
  x: number,
  y: number,
): TableElement {
  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 1;
  const colWidths = Array.from({ length: cols }, (_, c) => {
    const maxLen = Math.max(...matrix.map((r) => (r[c] ?? '').length), 4);
    return Math.min(240, Math.max(96, maxLen * 9 + 24));
  });
  const rowHeights = Array.from({ length: rows }, () => 36);
  const cells: Record<string, TableCell> = {};
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells[`${r},${c}`] = { text: matrix[r][c] ?? '', bold: r === 0 };
    }
  }
  return {
    ...createBaseElementProps(pageId, style, {
      x,
      y,
      width: colWidths.reduce((a, b) => a + b, 0),
      height: rowHeights.reduce((a, b) => a + b, 0),
      fillColor: '#ffffff',
      fillStyle: 'solid',
      roughness: 0,
    }),
    type: 'table',
    rows,
    cols,
    colWidths,
    rowHeights,
    cells,
    headerRow: rows > 1,
  };
}

export function resizeTableDimension(
  el: TableElement,
  kind: 'col' | 'row',
  index: number,
  nextSize: number,
): SketchElement {
  const clamped = Math.max(kind === 'col' ? 44 : 26, Math.round(nextSize));
  if (kind === 'col') {
    const colWidths = [...el.colWidths];
    colWidths[index] = clamped;
    return recalcTableBounds({ ...el, colWidths });
  }
  const rowHeights = [...el.rowHeights];
  rowHeights[index] = clamped;
  return recalcTableBounds({ ...el, rowHeights });
}
