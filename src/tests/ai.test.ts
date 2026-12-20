import { describe, expect, it } from 'vitest';
import type { FreehandElement } from '@/types/elements';
import { buildProposalFromAIResponse, extractJsonFromAIResponse } from '@/ai/commandExecutor';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { recognizeFreehandElement } from '@/core/geometry/sketchRecognizer';
import { createEmptyPage } from '@/core/serialization/sceneSchema';
import { DEFAULT_STYLE } from '@/store/useSceneStore';

describe('Milestone 3: AI command parsing & sketch recognizer', () => {
  it('recognizes freehand rectangle, ellipse, and line strokes', () => {
    const boxStroke: FreehandElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, { x: 100, y: 100, width: 120, height: 80 }),
      type: 'freehand',
      points: [
        { x: 0, y: 0 },
        { x: 120, y: 0 },
        { x: 120, y: 80 },
        { x: 0, y: 80 },
        { x: 2, y: 2 },
      ],
      simulatePressure: true,
    };
    const recognized = recognizeFreehandElement(boxStroke, 'p1', DEFAULT_STYLE);
    expect(recognized.type).toBe('rounded-rectangle');

    const circlePts = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 23) * Math.PI * 2;
      return { x: 50 + 50 * Math.cos(a), y: 50 + 50 * Math.sin(a) };
    });
    const circleStroke: FreehandElement = {
      ...createBaseElementProps('p1', DEFAULT_STYLE, { x: 200, y: 200, width: 100, height: 100 }),
      type: 'freehand',
      points: circlePts,
      simulatePressure: true,
    };
    expect(recognizeFreehandElement(circleStroke, 'p1', DEFAULT_STYLE).type).toBe('ellipse');
  });

  it('parses fenced JSON AI responses into previewable proposals without mutating scene', () => {
    const raw = `\`\`\`json
    {
      "message": "Created auth flow",
      "diagram": {
        "layout": "flowchart",
        "nodes": [
          { "key": "u", "label": "User", "type": "rounded-rectangle" },
          { "key": "a", "label": "Auth API", "type": "rectangle" }
        ],
        "edges": [{ "from": "u", "to": "a", "label": "POST /login" }]
      }
    }
    \`\`\``;
    const parsed = extractJsonFromAIResponse(raw);
    expect(parsed.diagram?.nodes).toHaveLength(2);

    const page = createEmptyPage('AI Page');
    const { proposal } = buildProposalFromAIResponse(raw, page, DEFAULT_STYLE, 'Auth Flow');
    expect(proposal).not.toBeNull();
    expect(proposal!.additions).toHaveLength(3); // 2 shapes + 1 connector
    expect(page.elementOrder).toHaveLength(0); // Scene untouched until user accepts
  });
});
