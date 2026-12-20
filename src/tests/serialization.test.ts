import { describe, expect, it } from 'vitest';
import type { LinearElement, ShapeElement } from '@/types/elements';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { exportToExcalidrawJson, importExcalidrawDocument, isExcalidrawJson } from '@/core/serialization/excalidraw';
import { parseDocumentJson } from '@/core/serialization/migrate';
import { createEmptyDocument, serializeDocument } from '@/core/serialization/sceneSchema';
import { DEFAULT_STYLE } from '@/store/useSceneStore';

describe('serialization & Excalidraw interop', () => {
  it('round-trips SketchForge v1 documents cleanly', () => {
    const doc = createEmptyDocument('Architecture');
    const page = doc.pages[0];
    const r1: ShapeElement = {
      ...createBaseElementProps(page.id, DEFAULT_STYLE, { id: 's1', x: 10, y: 20, width: 120, height: 80 }),
      type: 'rounded-rectangle',
      boundText: {
        text: 'API Gateway',
        fontFamily: 'sans',
        fontSize: 16,
        textAlign: 'center',
        verticalAlign: 'middle',
        lineHeight: 1.25,
      },
    };
    page.elements[r1.id] = r1;
    page.elementOrder.push(r1.id);

    const json = serializeDocument(doc);
    const restored = parseDocumentJson(json);
    expect(restored.name).toBe('Architecture');
    expect(restored.pages[0].elements['s1'].boundText?.text).toBe('API Gateway');
  });

  it('imports and exports .excalidraw v2 files cleanly', () => {
    const doc = createEmptyDocument('Migration Test');
    const page = doc.pages[0];
    const box: ShapeElement = {
      ...createBaseElementProps(page.id, DEFAULT_STYLE, { id: 'box-1', x: 50, y: 50, width: 160, height: 90 }),
      type: 'rectangle',
      boundText: {
        text: 'Service',
        fontFamily: 'hand',
        fontSize: 18,
        textAlign: 'center',
        verticalAlign: 'middle',
        lineHeight: 1.2,
      },
    };
    const arrow: LinearElement = {
      ...createBaseElementProps(page.id, DEFAULT_STYLE, { id: 'arr-1', x: 210, y: 95, width: 100, height: 1 }),
      type: 'arrow',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      routingMode: 'straight',
      startArrowhead: 'none',
      endArrowhead: 'arrow',
      startBinding: { elementId: 'box-1', anchor: 'right', focus: 0, gap: 4 },
    };
    page.elements[box.id] = box;
    page.elements[arrow.id] = arrow;
    page.elementOrder.push(box.id, arrow.id);

    const excalidrawStr = exportToExcalidrawJson(doc);
    const raw = JSON.parse(excalidrawStr);
    expect(isExcalidrawJson(raw)).toBe(true);

    const reimported = importExcalidrawDocument(raw, 'Reimported');
    const rePage = reimported.pages[0];
    expect(rePage.elements['box-1']?.boundText?.text).toBe('Service');
    expect(rePage.elements['arr-1']?.type).toBe('arrow');
  });
});
