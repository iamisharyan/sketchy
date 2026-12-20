import { describe, expect, it } from 'vitest';
import {
  buildElementsFromDiagramSpec,
  exportPageToMermaid,
  parseMermaidCode,
  parsePlantUmlCode,
} from '@/core/codeDiagram/mermaidParser';
import {
  addTableCol,
  addTableRow,
  createDefaultTable,
  mergeTableCells,
  parseSpreadsheetText,
  setTableCellText,
  sortTableByColumn,
  unmergeTableCell,
} from '@/core/diagram/tableOps';
import { parseSvgSnippetToPaths } from '@/core/serialization/svgImport';
import { createEmptyPage } from '@/core/serialization/sceneSchema';
import { removeBackgroundPixels } from '@/core/workers/imageProcessing.worker';
import { DEFAULT_STYLE } from '@/store/useSceneStore';

describe('diagram-as-code, tables, SVG import, and background removal', () => {
  it('parses Mermaid & PlantUML into editable elements and round-trips to Mermaid', () => {
    const mermaid = `flowchart TD
      A[User] -->|Login| B(Auth API)
      B --> C{Valid?}`;
    const spec = parseMermaidCode(mermaid);
    expect(spec.nodes).toHaveLength(3);
    expect(spec.edges).toHaveLength(2);

    const page = createEmptyPage('Code Page');
    const els = buildElementsFromDiagramSpec(spec, page.id, DEFAULT_STYLE);
    for (const el of els) {
      page.elements[el.id] = el;
      page.elementOrder.push(el.id);
    }
    const regenerated = exportPageToMermaid(page);
    expect(regenerated).toContain('A[User]');
    expect(regenerated).toContain('-->|Login|');

    const puml = `@startuml
    Client -> Server : Ping
    Server --> Client : Pong
    @enduml`;
    const pSpec = parsePlantUmlCode(puml);
    expect(pSpec.nodes).toHaveLength(2);
    expect(pSpec.edges).toHaveLength(2);
  });

  it('supports table rows, cols, cell merge/unmerge, sort, and CSV/TSV paste', () => {
    let tbl = createDefaultTable('p1', DEFAULT_STYLE, 0, 0, 3, 2);
    tbl = setTableCellText(tbl, 1, 0, 'Zebra');
    tbl = setTableCellText(tbl, 2, 0, 'Alpha');
    tbl = sortTableByColumn(tbl, 0, true);
    expect(tbl.cells['1,0']?.text).toBe('Alpha');
    expect(tbl.cells['2,0']?.text).toBe('Zebra');

    tbl = addTableRow(tbl);
    tbl = addTableCol(tbl);
    expect(tbl.rows).toBe(4);
    expect(tbl.cols).toBe(3);

    tbl = mergeTableCells(tbl, 1, 0, 1, 1);
    expect(tbl.cells['1,0']?.colSpan).toBe(2);
    expect(tbl.cells['1,1']?.mergedInto).toBe('1,0');

    tbl = unmergeTableCell(tbl, 1, 0);
    expect(tbl.cells['1,0']?.colSpan).toBe(1);

    const matrix = parseSpreadsheetText('Name\tRole\nAlice\tStaff\nBob\tLead');
    expect(matrix).toEqual([
      ['Name', 'Role'],
      ['Alice', 'Staff'],
      ['Bob', 'Lead'],
    ]);
  });

  it('parses SVG primitives into vector paths and removes solid edge backgrounds', () => {
    const svg = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><rect x="2" y="2" width="10" height="10" rx="2"/></svg>`;
    const parsed = parseSvgSnippetToPaths(svg);
    expect(parsed.paths).toHaveLength(2);
    expect(parsed.viewBox).toEqual({ width: 24, height: 24 });

    // 4x4 white border with 2x2 red center
    const pixels = new Uint8ClampedArray(4 * 4 * 4);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const idx = (y * 4 + x) * 4;
        const isCenter = x >= 1 && x <= 2 && y >= 1 && y <= 2;
        pixels[idx] = 255;
        pixels[idx + 1] = isCenter ? 0 : 255;
        pixels[idx + 2] = isCenter ? 0 : 255;
        pixels[idx + 3] = 255;
      }
    }
    const out = removeBackgroundPixels(pixels, 4, 4, 30);
    expect(out[3]).toBe(0); // corner alpha cleared
    expect(out[(1 * 4 + 1) * 4 + 3]).toBe(255); // center red preserved
  });
});
