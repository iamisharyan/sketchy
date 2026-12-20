import type { AIProposal, AIStructuredResponse } from '@/types/ai';
import type { LinearElement, ShapeElement, SketchElement } from '@/types/elements';
import type { SketchPage } from '@/types/scene';
import type { StyleDefaults } from '@/types/tools';
import { bumpVersion, createBaseElementProps, updateBoundConnectorEndpoints } from '@/core/geometry/elementOps';
import { generateId } from '@/core/geometry/math';
import {
  runFlowchartLayout,
  runGridLayout,
  runMindMapLayout,
  runRadialLayout,
  runTidyTreeLayout,
} from '@/core/layout/algorithms';

export const SYSTEM_DIAGRAM_PROMPT = `You are SketchForge AI, a senior diagramming assistant.
Return ONLY valid JSON (no prose outside JSON) matching this schema:
{
  "message": "Short explanation of what you created or changed",
  "diagram": {
    "layout": "flowchart" | "tidy-tree" | "mindmap" | "grid" | "radial",
    "nodes": [{ "key": "n1", "label": "Label", "type": "rectangle"|"rounded-rectangle"|"ellipse"|"diamond"|"sticky-note", "fillColor": "#eef2ff", "strokeColor": "#4f46e5" }],
    "edges": [{ "from": "n1", "to": "n2", "label": "optional" }]
  },
  "updates": [{ "id": "existing-element-id", "label": "new label", "x": 100, "y": 200 }],
  "deletions": ["existing-id"]
}`;

export function summarizeBoardForAI(page: SketchPage, selectedIds: string[]): string {
  const items = page.elementOrder
    .slice(0, 80)
    .map((id) => page.elements[id])
    .filter((el): el is SketchElement => Boolean(el && !el.isDeleted && el.visible))
    .map((el) => ({
      id: el.id,
      type: el.type,
      x: Math.round(el.x),
      y: Math.round(el.y),
      width: Math.round(el.width),
      height: Math.round(el.height),
      label:
        el.type === 'text'
          ? el.text
          : el.type === 'arrow' || el.type === 'connector'
            ? el.label
            : el.boundText?.text ?? el.name,
      from: 'startBinding' in el ? el.startBinding?.elementId : undefined,
      to: 'endBinding' in el ? el.endBinding?.elementId : undefined,
      selected: selectedIds.includes(el.id),
    }));

  return JSON.stringify({
    pageName: page.name,
    elementCount: page.elementOrder.length,
    selectedIds,
    elements: items,
  });
}

export function extractJsonFromAIResponse(rawText: string): AIStructuredResponse {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as AIStructuredResponse;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as AIStructuredResponse;
    }
    return { message: rawText };
  }
}

export function buildProposalFromAIResponse(
  rawText: string,
  page: SketchPage,
  style: StyleDefaults,
  title: string,
  origin = { x: 180, y: 120 },
  connectFromSelectedId?: string,
): { proposal: AIProposal | null; assistantMessage: string } {
  const parsed = extractJsonFromAIResponse(rawText);
  const additions: SketchElement[] = [];
  const updates: SketchElement[] = [];
  const deletions: string[] = Array.isArray(parsed.deletions)
    ? parsed.deletions.filter((id) => Boolean(page.elements[id]))
    : [];

  if (parsed.diagram && Array.isArray(parsed.diagram.nodes) && parsed.diagram.nodes.length > 0) {
    const keyToId = new Map<string, string>();
    const createdShapes: ShapeElement[] = [];

    for (const n of parsed.diagram.nodes) {
      const id = generateId();
      keyToId.set(n.key, id);
      const shapeType = n.type ?? 'rounded-rectangle';
      const w = Math.min(240, Math.max(130, n.label.length * 8 + 40));
      const h = shapeType === 'diamond' ? 86 : shapeType === 'sticky-note' ? 120 : 58;
      const el: ShapeElement = {
        ...createBaseElementProps(page.id, style, {
          id,
          x: origin.x,
          y: origin.y,
          width: w,
          height: h,
          fillColor:
            n.fillColor ??
            (shapeType === 'sticky-note'
              ? '#fef08a'
              : shapeType === 'diamond'
                ? '#fef3c7'
                : '#eef2ff'),
          fillStyle: 'solid',
          strokeColor: n.strokeColor ?? '#4f46e5',
          cornerRadius: shapeType === 'rounded-rectangle' ? 10 : 0,
        }),
        type: shapeType as ShapeElement['type'],
        boundText: {
          text: n.label,
          fontFamily: style.fontFamily,
          fontSize: 15,
          textColor: '#0f172a',
          textAlign: 'center',
          verticalAlign: 'middle',
          lineHeight: 1.25,
        },
      };
      createdShapes.push(el);
    }

    const layoutNodes = createdShapes.map((el) => ({
      id: el.id,
      x: el.x,
      y: el.y,
      width: el.width,
      height: el.height,
    }));
    const layoutEdges = (parsed.diagram.edges ?? [])
      .map((e) => ({ from: keyToId.get(e.from) ?? '', to: keyToId.get(e.to) ?? '' }))
      .filter((e) => e.from && e.to);

    const algo = parsed.diagram.layout ?? 'flowchart';
    const positions =
      algo === 'tidy-tree'
        ? runTidyTreeLayout(layoutNodes, layoutEdges)
        : algo === 'mindmap'
          ? runMindMapLayout(layoutNodes, layoutEdges)
          : algo === 'grid'
            ? runGridLayout(layoutNodes)
            : algo === 'radial'
              ? runRadialLayout(layoutNodes, layoutEdges)
              : runFlowchartLayout(layoutNodes, layoutEdges);

    const posMap = new Map(positions.map((p) => [p.id, p]));
    const elMap: Record<string, SketchElement> = { ...page.elements };
    for (const s of createdShapes) {
      const p = posMap.get(s.id);
      if (p) {
        s.x = p.x;
        s.y = p.y;
      }
      elMap[s.id] = s;
      additions.push(s);
    }

    for (const edge of parsed.diagram.edges ?? []) {
      const fromId = keyToId.get(edge.from);
      const toId = keyToId.get(edge.to);
      if (!fromId || !toId) continue;
      const conn: LinearElement = {
        ...createBaseElementProps(page.id, style, {
          fillColor: 'transparent',
          fillStyle: 'none',
          strokeColor: '#4f46e5',
        }),
        type: 'connector',
        points: [
          { x: 0, y: 0 },
          { x: 50, y: 50 },
        ],
        routingMode: algo === 'mindmap' ? 'curved' : 'elbow',
        startArrowhead: 'none',
        endArrowhead: 'arrow',
        startBinding: { elementId: fromId, anchor: 'auto', focus: 0, gap: 4 },
        endBinding: { elementId: toId, anchor: 'auto', focus: 0, gap: 4 },
        label: edge.label,
      };
      additions.push(updateBoundConnectorEndpoints(conn, elMap));
    }

    // Optional link from selected node for "Expand Idea"
    if (connectFromSelectedId && page.elements[connectFromSelectedId] && createdShapes.length > 0) {
      for (const s of createdShapes.slice(0, 5)) {
        const conn: LinearElement = {
          ...createBaseElementProps(page.id, style, {
            fillColor: 'transparent',
            fillStyle: 'none',
            strokeColor: '#6366f1',
          }),
          type: 'connector',
          points: [
            { x: 0, y: 0 },
            { x: 50, y: 50 },
          ],
          routingMode: 'curved',
          startArrowhead: 'none',
          endArrowhead: 'arrow',
          startBinding: { elementId: connectFromSelectedId, anchor: 'auto', focus: 0, gap: 4 },
          endBinding: { elementId: s.id, anchor: 'auto', focus: 0, gap: 4 },
        };
        additions.push(updateBoundConnectorEndpoints(conn, elMap));
      }
    }
  }

  if (Array.isArray(parsed.updates)) {
    for (const u of parsed.updates) {
      const existing = page.elements[u.id];
      if (!existing || existing.isDeleted) continue;
      const next = structuredClone(existing);
      if (typeof u.x === 'number') next.x = u.x;
      if (typeof u.y === 'number') next.y = u.y;
      if (u.fillColor) next.fillColor = u.fillColor;
      if (u.strokeColor) next.strokeColor = u.strokeColor;
      if (u.label) {
        if (next.type === 'text') next.text = u.label;
        else if (next.type === 'arrow' || next.type === 'connector') next.label = u.label;
        else {
          next.boundText = {
            ...(next.boundText ?? {
              fontFamily: style.fontFamily,
              fontSize: 15,
              textAlign: 'center',
              verticalAlign: 'middle',
              lineHeight: 1.25,
            }),
            text: u.label,
          };
        }
      }
      updates.push(bumpVersion(next));
    }
  }

  const assistantMessage =
    parsed.message ||
    (additions.length || updates.length || deletions.length
      ? `Prepared ${additions.length} addition(s), ${updates.length} update(s), ${deletions.length} removal(s). Review preview on canvas and Accept or Reject.`
      : rawText);

  if (additions.length === 0 && updates.length === 0 && deletions.length === 0) {
    return { proposal: null, assistantMessage };
  }

  return {
    proposal: {
      id: generateId(),
      title,
      summary: `${additions.length} add, ${updates.length} update, ${deletions.length} remove`,
      additions,
      updates,
      deletions,
    },
    assistantMessage,
  };
}
