import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowUpZA,
  Columns,
  Merge,
  Minus,
  Plus,
  Rows,
  Split,
} from 'lucide-react';
import type { TableElement } from '@/types/elements';
import {
  addTableCol,
  addTableRow,
  deleteTableCol,
  deleteTableRow,
  mergeTableCells,
  setTableCellText,
  sortTableByColumn,
  unmergeTableCell,
} from '@/core/diagram/tableOps';
import { getTableColOffsets, getTableRowOffsets } from '@/engine/renderers/tableRenderer';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export const TableCellOverlay: React.FC = () => {
  const selectedIds = useSceneStore((s) => s.selectedIds);
  const activePage = useSceneStore((s) =>
    s.document.pages.find((p) => p.id === s.document.activePageId) ?? s.document.pages[0],
  );
  const updateElements = useSceneStore((s) => s.updateElements);

  const selectedTableCell = useAppStore((s) => s.selectedTableCell);
  const setSelectedTableCell = useAppStore((s) => s.setSelectedTableCell);
  const editingTableCell = useAppStore((s) => s.editingTableCell);
  const setEditingTableCell = useAppStore((s) => s.setEditingTableCell);

  const [cellValue, setCellValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const singleId = selectedIds.length === 1 ? selectedIds[0] : null;
  const tableEl =
    singleId && activePage.elements[singleId]?.type === 'table'
      ? (activePage.elements[singleId] as TableElement)
      : null;

  useEffect(() => {
    if (!tableEl || !editingTableCell || editingTableCell.elementId !== tableEl.id) return;
    const cell = tableEl.cells[`${editingTableCell.row},${editingTableCell.col}`];
    setCellValue(cell?.text ?? '');
    const t = setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 10);
    return () => clearTimeout(t);
  }, [editingTableCell, tableEl]);

  if (!tableEl) return null;

  const vp = activePage.viewport;
  const xs = getTableColOffsets(tableEl);
  const ys = getTableRowOffsets(tableEl);
  const activeRow = editingTableCell?.elementId === tableEl.id
    ? editingTableCell.row
    : selectedTableCell?.elementId === tableEl.id
      ? selectedTableCell.row
      : 0;
  const activeCol = editingTableCell?.elementId === tableEl.id
    ? editingTableCell.col
    : selectedTableCell?.elementId === tableEl.id
      ? selectedTableCell.col
      : 0;

  const toolbarX = tableEl.x * vp.zoom + vp.x;
  const toolbarY = Math.max(56, tableEl.y * vp.zoom + vp.y - 44);

  const commitCell = (nextRow?: number, nextCol?: number) => {
    if (!editingTableCell || editingTableCell.elementId !== tableEl.id) return;
    const updated = setTableCellText(tableEl, editingTableCell.row, editingTableCell.col, cellValue);
    updateElements([updated], 'Edit table cell');
    if (nextRow !== undefined && nextCol !== undefined) {
      const r = Math.max(0, Math.min(tableEl.rows - 1, nextRow));
      const c = Math.max(0, Math.min(tableEl.cols - 1, nextCol));
      setSelectedTableCell({ elementId: tableEl.id, row: r, col: c });
      setEditingTableCell({ elementId: tableEl.id, row: r, col: c });
    } else {
      setEditingTableCell(null);
    }
  };

  const canMerge =
    selectedTableCell?.elementId === tableEl.id &&
    selectedTableCell.endRow !== undefined &&
    selectedTableCell.endCol !== undefined &&
    (selectedTableCell.endRow !== selectedTableCell.row ||
      selectedTableCell.endCol !== selectedTableCell.col);

  const activeCellObj = tableEl.cells[`${activeRow},${activeCol}`];
  const isMerged = Boolean(
    activeCellObj && ((activeCellObj.rowSpan ?? 1) > 1 || (activeCellObj.colSpan ?? 1) > 1),
  );

  return (
    <>
      {/* Floating Table Toolbar */}
      <div
        data-testid="table-toolbar"
        style={{ left: toolbarX, top: toolbarY }}
        className="sf-panel pointer-events-auto fixed z-30 flex items-center gap-1 rounded-xl px-2 py-1 text-xs"
      >
        <button
          type="button"
          data-testid="table-add-row"
          title="Add Row"
          onClick={() => updateElements([addTableRow(tableEl)], 'Add table row')}
          className="sf-btn flex items-center gap-0.5 rounded-lg px-1.5 py-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <Plus className="h-3 w-3" />
          <Rows className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          data-testid="table-del-row"
          title="Delete Current Row"
          disabled={tableEl.rows <= 1}
          onClick={() => updateElements([deleteTableRow(tableEl, activeRow)], 'Delete table row')}
          className="sf-btn flex items-center gap-0.5 rounded-lg px-1.5 py-1 hover:bg-[var(--sf-surface-muted)] disabled:opacity-35"
        >
          <Minus className="h-3 w-3" />
          <Rows className="h-3.5 w-3.5" />
        </button>

        <div className="mx-0.5 h-4 w-px bg-[var(--sf-border)]" />

        <button
          type="button"
          data-testid="table-add-col"
          title="Add Column"
          onClick={() => updateElements([addTableCol(tableEl)], 'Add table column')}
          className="sf-btn flex items-center gap-0.5 rounded-lg px-1.5 py-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <Plus className="h-3 w-3" />
          <Columns className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          data-testid="table-del-col"
          title="Delete Current Column"
          disabled={tableEl.cols <= 1}
          onClick={() => updateElements([deleteTableCol(tableEl, activeCol)], 'Delete table column')}
          className="sf-btn flex items-center gap-0.5 rounded-lg px-1.5 py-1 hover:bg-[var(--sf-surface-muted)] disabled:opacity-35"
        >
          <Minus className="h-3 w-3" />
          <Columns className="h-3.5 w-3.5" />
        </button>

        <div className="mx-0.5 h-4 w-px bg-[var(--sf-border)]" />

        <button
          type="button"
          data-testid="table-sort-asc"
          title="Sort Column Ascending"
          onClick={() => updateElements([sortTableByColumn(tableEl, activeCol, true)], 'Sort table A-Z')}
          className="sf-btn rounded-lg p-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <ArrowDownAZ className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          data-testid="table-sort-desc"
          title="Sort Column Descending"
          onClick={() => updateElements([sortTableByColumn(tableEl, activeCol, false)], 'Sort table Z-A')}
          className="sf-btn rounded-lg p-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <ArrowUpZA className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          data-testid="table-merge-btn"
          title="Merge with next cell (or selected range)"
          onClick={() => {
            const endR = canMerge ? selectedTableCell!.endRow! : activeRow;
            const endC = canMerge
              ? selectedTableCell!.endCol!
              : Math.min(tableEl.cols - 1, activeCol + 1);
            updateElements([mergeTableCells(tableEl, activeRow, activeCol, endR, endC)], 'Merge table cells');
          }}
          className="sf-btn rounded-lg p-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <Merge className="h-3.5 w-3.5" />
        </button>

        {isMerged && (
          <button
            type="button"
            data-testid="table-unmerge-btn"
            title="Unmerge cell"
            onClick={() => updateElements([unmergeTableCell(tableEl, activeRow, activeCol)], 'Unmerge cells')}
            className="sf-btn rounded-lg p-1 hover:bg-[var(--sf-surface-muted)]"
          >
            <Split className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Inline Cell Editor */}
      {editingTableCell && editingTableCell.elementId === tableEl.id && (
        <input
          key={`${editingTableCell.row}-${editingTableCell.col}`}
          ref={inputRef}
          data-testid="table-cell-input"
          aria-label={`Edit cell row ${editingTableCell.row + 1} column ${editingTableCell.col + 1}`}
          value={cellValue}
          onChange={(e) => setCellValue(e.target.value)}
          onBlur={() => commitCell()}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Tab') {
              e.preventDefault();
              const nextCol = e.shiftKey ? editingTableCell.col - 1 : editingTableCell.col + 1;
              if (nextCol >= 0 && nextCol < tableEl.cols) {
                commitCell(editingTableCell.row, nextCol);
              } else if (!e.shiftKey && editingTableCell.row + 1 < tableEl.rows) {
                commitCell(editingTableCell.row + 1, 0);
              } else {
                commitCell();
              }
            } else if (e.key === 'Enter') {
              e.preventDefault();
              if (editingTableCell.row + 1 < tableEl.rows) {
                commitCell(editingTableCell.row + 1, editingTableCell.col);
              } else {
                commitCell();
              }
            } else if (e.key === 'Escape') {
              e.preventDefault();
              commitCell();
            }
          }}
          style={{
            left: (tableEl.x + xs[editingTableCell.col]) * vp.zoom + vp.x,
            top: (tableEl.y + ys[editingTableCell.row]) * vp.zoom + vp.y,
            width: Math.max(48, (tableEl.colWidths[editingTableCell.col] ?? 120) * vp.zoom),
            height: Math.max(26, (tableEl.rowHeights[editingTableCell.row] ?? 36) * vp.zoom),
          }}
          className="fixed z-40 border-2 border-[var(--sf-accent)] bg-white px-2 text-xs text-slate-900 outline-none dark:bg-slate-900 dark:text-white"
        />
      )}
    </>
  );
};
