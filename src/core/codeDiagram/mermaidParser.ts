import type { LinearElement, ShapeElement, SketchElement } from '@/types/elements';
import type { SketchPage } from '@/types/scene';
import type { StyleDefaults } from '@/types/tools';
import { createBaseElementProps, updateBoundConnectorEndpoints } from '@/core/geometry/elementOps';
import { generateId } from '@/core/geometry/math';
import { runFlowchartLayout, runMindMapLayout, runTidyTreeLayout } from '@/core/layout/algorithms';

export interface ParsedDiagramSpec {
  kind: 'flowchart' | 'sequence' | 'class' | 'er' | 'mindmap';
  nodes: {
    key: string;
    label: string;
    shape: 'rectangle' | 'rounded-rectangle' | 'diamond' | 'ellipse';
    parentKey?: string;
  }[];
  edges: {
    from: string;
    to: string;
    label?: string;
    dashed?: boolean;
  }[];
}

function parseNodeToken(token: string): {
  key: string;
  label: string;
  shape: 'rectangle' | 'rounded-rectangle' | 'diamond' | 'ellipse';
} {
  const trimmed = token.trim();
  let m = trimmed.match(/^([A-Za-z0-9_.-]+)\(\((.+?)\)\)$/);
  if (m) return { key: m[1], label: m[2], shape: 'ellipse' };

  m = trimmed.match(/^([A-Za-z0-9_.-]+)\{(.+?)\}$/);
  if (m) return { key: m[1], label: m[2], shape: 'diamond' };

  m = trimmed.match(/^([A-Za-z0-9_.-]+)\((.+?)\)$/);
  if (m) return { key: m[1], label: m[2], shape: 'rounded-rectangle' };

  m = trimmed.match(/^([A-Za-z0-9_.-]+)\[(.+?)\]$/);
  if (m) return { key: m[1], label: m[2], shape: 'rectangle' };

  return { key: trimmed, label: trimmed, shape: 'rounded-rectangle' };
}

export function parseMermaidCode(code: string): ParsedDiagramSpec {
  const lines = code
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));

  const header = (lines[0] ?? '').toLowerCase();
  const nodesMap = new Map<
    string,
    {
      key: string;
      label: string;
      shape: 'rectangle' | 'rounded-rectangle' | 'diamond' | 'ellipse';
      parentKey?: string;
    }
  >();
  const edges: ParsedDiagramSpec['edges'] = [];

  const ensureNode = (token: string) => {
    const parsed = parseNodeToken(token);
    const existing = nodesMap.get(parsed.key);
    if (!existing) {
      nodesMap.set(parsed.key, parsed);
    } else if (parsed.label !== parsed.key) {
      nodesMap.set(parsed.key, parsed);
    }
    return parsed.key;
  };

  if (header.startsWith('mindmap')) {
    const rawLines = code.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('%%'));
    const stack: { indent: number; key: string }[] = [];
    for (let i = 1; i < rawLines.length; i++) {
      const line = rawLines[i];
      const indent = line.search(/\S/);
      const clean = line.trim().replace(/^root\((.+)\)$/, '$1').replace(/^[-*]\s+/, '');
      const parsed = parseNodeToken(clean);
      const key = `mm-${i}-${parsed.key}`;
      while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }
      const parentKey = stack.length > 0 ? stack[stack.length - 1].key : undefined;
      nodesMap.set(key, { ...parsed, key, label: parsed.label, parentKey });
      if (parentKey) edges.push({ from: parentKey, to: key });
      stack.push({ indent, key });
    }
    return { kind: 'mindmap', nodes: Array.from(nodesMap.values()), edges };
  }

  if (header.startsWith('sequencediagram')) {
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const pMatch = line.match(/^participant\s+([A-Za-z0-9_]+)(?:\s+as\s+(.+))?$/i);
      if (pMatch) {
        nodesMap.set(pMatch[1], {
          key: pMatch[1],
          label: pMatch[2] ?? pMatch[1],
          shape: 'rectangle',
        });
        continue;
      }
      const eMatch = line.match(/^([A-Za-z0-9_]+)\s*(-+>>?|-->>?)\s*([A-Za-z0-9_]+)\s*:\s*(.+)$/);
      if (eMatch) {
        ensureNode(eMatch[1]);
        ensureNode(eMatch[3]);
        edges.push({
          from: eMatch[1],
          to: eMatch[3],
          label: eMatch[4].trim(),
          dashed: eMatch[2].startsWith('--'),
        });
      }
    }
    return { kind: 'sequence', nodes: Array.from(nodesMap.values()), edges };
  }

  if (header.startsWith('erdiagram')) {
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const rel = line.match(/^([A-Za-z0-9_]+)\s+[|o}][|o-]+[|o{]\s+([A-Za-z0-9_]+)\s*:\s*(.+)$/);
      if (rel) {
        ensureNode(rel[1]);
        ensureNode(rel[2]);
        edges.push({ from: rel[1], to: rel[2], label: rel[3].replace(/["']/g, '').trim() });
      }
    }
    return { kind: 'er', nodes: Array.from(nodesMap.values()), edges };
  }

  // Flowchart / Graph / Class diagram
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^(flowchart|graph|classDiagram|direction|subgraph|end)\b/i.test(line)) continue;

    // Edge with label: A -->|label| B  or  A -- label --> B
    const labeled = line.match(
      /^(.+?)\s*(?:(-->|-.->|==>|--)\s*\|([^|]+)\|\s*|(--)\s+([^->]+?)\s+(-->)\s*)(.+)$/,
    );
    if (labeled) {
      const left = labeled[1];
      const right = labeled[7];
      const label = (labeled[3] ?? labeled[5] ?? '').trim();
      const dashed = Boolean(labeled[2]?.includes('.'));
      const fromKey = ensureNode(left);
      const toKey = ensureNode(right);
      edges.push({ from: fromKey, to: toKey, label, dashed });
      continue;
    }

    const simple = line.match(/^(.+?)\s*(-->|-.->|==>|---)\s*(.+)$/);
    if (simple) {
      const fromKey = ensureNode(simple[1]);
      const toKey = ensureNode(simple[3]);
      edges.push({ from: fromKey, to: toKey, dashed: simple[2].includes('.') });
      continue;
    }

    if (/^[A-Za-z0-9_.-]+[[({]/.test(line)) {
      ensureNode(line);
    }
  }

  return { kind: 'flowchart', nodes: Array.from(nodesMap.values()), edges };
}

export function parsePlantUmlCode(code: string): ParsedDiagramSpec {
  const lines = code
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("'") && !l.startsWith('@startuml') && !l.startsWith('@enduml'));

  const nodesMap = new Map<
    string,
    { key: string; label: string; shape: 'rectangle' | 'rounded-rectangle' | 'diamond' | 'ellipse' }
  >();
  const edges: ParsedDiagramSpec['edges'] = [];

  const ensure = (raw: string, shape: 'rectangle' | 'rounded-rectangle' | 'diamond' | 'ellipse' = 'rounded-rectangle') => {
    const clean = raw.replace(/^:+|;+$/g, '').replace(/["']/g, '').trim();
    if (!nodesMap.has(clean)) {
      nodesMap.set(clean, { key: clean, label: clean, shape });
    }
    return clean;
  };

  let prevActivity: string | null = null;
  for (const line of lines) {
    // Activity syntax: :Step Name;
    const act = line.match(/^:(.+);$/);
    if (act) {
      const key = ensure(act[1], 'rounded-rectangle');
      if (prevActivity) edges.push({ from: prevActivity, to: key });
      prevActivity = key;
      continue;
    }

    const decl = line.match(/^(?:participant|actor|class|entity|component)\s+([A-Za-z0-9_"]+)(?:\s+as\s+([A-Za-z0-9_]+))?/i);
    if (decl) {
      const key = decl[2] ?? decl[1].replace(/["']/g, '');
      const label = decl[1].replace(/["']/g, '');
      nodesMap.set(key, { key, label, shape: 'rectangle' });
      continue;
    }

    const rel = line.match(/^([A-Za-z0-9_"]+)\s*(<?-+>?|<?\.+>+>?)\s*([A-Za-z0-9_"]+)(?:\s*:\s*(.+))?$/);
    if (rel) {
      const from = ensure(rel[1], 'rectangle');
      const to = ensure(rel[3], 'rectangle');
      edges.push({
        from,
        to,
        label: rel[4]?.trim(),
        dashed: rel[2].includes('.'),
      });
    }
  }

  return { kind: 'flowchart', nodes: Array.from(nodesMap.values()), edges };
}

export function buildElementsFromDiagramSpec(
  spec: ParsedDiagramSpec,
  pageId: string,
  style: StyleDefaults,
  origin = { x: 120, y: 100 },
): SketchElement[] {
  if (spec.nodes.length === 0) return [];
  const nodeIds = new Map<string, string>();
  const shapeEls: ShapeElement[] = [];

  for (const n of spec.nodes) {
    const id = generateId();
    nodeIds.set(n.key, id);
    const parentElId = n.parentKey ? nodeIds.get(n.parentKey) ?? null : null;
    const width = Math.min(240, Math.max(130, n.label.length * 9 + 36));
    const height = n.shape === 'diamond' ? 84 : 58;
    const el: ShapeElement = {
      ...createBaseElementProps(pageId, style, {
        id,
        x: origin.x,
        y: origin.y,
        width,
        height,
        fillColor:
          n.shape === 'diamond'
            ? '#fef3c7'
            : spec.kind === 'mindmap' && !parentElId
              ? '#4f46e5'
              : '#eef2ff',
        fillStyle: 'solid',
        strokeColor: spec.kind === 'mindmap' && !parentElId ? '#312e81' : '#4f46e5',
        cornerRadius: n.shape === 'rounded-rectangle' ? 12 : 0,
        customData: { diagramKey: n.key },
      }),
      type: n.shape,
      boundText: {
        text: n.label,
        fontFamily: style.fontFamily,
        fontSize: 15,
        textColor: spec.kind === 'mindmap' && !parentElId ? '#ffffff' : '#0f172a',
        textAlign: 'center',
        verticalAlign: 'middle',
        lineHeight: 1.25,
      },
      mindMap:
        spec.kind === 'mindmap'
          ? { parentId: parentElId, collapsed: false }
          : undefined,
    };
    shapeEls.push(el);
  }

  const layoutNodes = shapeEls.map((el) => ({
    id: el.id,
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
  }));
  const layoutEdges = spec.edges
    .map((e) => ({ from: nodeIds.get(e.from) ?? '', to: nodeIds.get(e.to) ?? '' }))
    .filter((e) => e.from && e.to);

  const positions =
    spec.kind === 'mindmap'
      ? runMindMapLayout(layoutNodes, layoutEdges)
      : spec.kind === 'er'
        ? runTidyTreeLayout(layoutNodes, layoutEdges, 'LR')
        : runFlowchartLayout(layoutNodes, layoutEdges);

  const posMap = new Map(positions.map((p) => [p.id, p]));
  const elMap: Record<string, SketchElement> = {};
  for (const el of shapeEls) {
    const pos = posMap.get(el.id);
    if (pos) {
      el.x = pos.x;
      el.y = pos.y;
    }
    elMap[el.id] = el;
  }

  const connectors: LinearElement[] = [];
  for (const edge of spec.edges) {
    const fromId = nodeIds.get(edge.from);
    const toId = nodeIds.get(edge.to);
    if (!fromId || !toId) continue;
    const rawConn: LinearElement = {
      ...createBaseElementProps(pageId, style, {
        fillColor: 'transparent',
        fillStyle: 'none',
        strokeStyle: edge.dashed ? 'dashed' : 'solid',
      }),
      type: 'connector',
      points: [
        { x: 0, y: 0 },
        { x: 60, y: 60 },
      ],
      routingMode: spec.kind === 'mindmap' ? 'curved' : 'elbow',
      startArrowhead: 'none',
      endArrowhead: spec.kind === 'mindmap' ? 'none' : 'arrow',
      startBinding: { elementId: fromId, anchor: 'auto', focus: 0, gap: 4 },
      endBinding: { elementId: toId, anchor: 'auto', focus: 0, gap: 4 },
      label: edge.label,
    };
    connectors.push(updateBoundConnectorEndpoints(rawConn, elMap));
  }

  return [...shapeEls, ...connectors];
}

export function exportPageToMermaid(page: SketchPage): string {
  const lines: string[] = ['flowchart TD'];
  const keyMap = new Map<string, string>();
  let idx = 1;

  for (const id of page.elementOrder) {
    const el = page.elements[id];
    if (!el || el.isDeleted) continue;
    if (
      el.type === 'rectangle' ||
      el.type === 'rounded-rectangle' ||
      el.type === 'diamond' ||
      el.type === 'ellipse' ||
      el.type === 'sticky-note' ||
      el.type === 'triangle'
    ) {
      const customKey =
        typeof el.customData?.diagramKey === 'string'
          ? el.customData.diagramKey.replace(/[^A-Za-z0-9_]/g, '')
          : '';
      const key = customKey || `N${idx++}`;
      keyMap.set(el.id, key);
      const label = (el.boundText?.text || el.name || el.type).replace(/\n/g, ' ');
      if (el.type === 'diamond') lines.push(`  ${key}{${label}}`);
      else if (el.type === 'ellipse') lines.push(`  ${key}((${label}))`);
      else if (el.type === 'rounded-rectangle') lines.push(`  ${key}(${label})`);
      else lines.push(`  ${key}[${label}]`);
    }
  }

  for (const id of page.elementOrder) {
    const el = page.elements[id];
    if (!el || el.isDeleted) continue;
    if ((el.type === 'arrow' || el.type === 'connector') && el.startBinding && el.endBinding) {
      const fromKey = keyMap.get(el.startBinding.elementId);
      const toKey = keyMap.get(el.endBinding.elementId);
      if (!fromKey || !toKey) continue;
      const arrowSym = el.strokeStyle === 'dashed' ? '-.->' : '-->';
      if (el.label) {
        lines.push(`  ${fromKey} ${arrowSym}|${el.label}| ${toKey}`);
      } else {
        lines.push(`  ${fromKey} ${arrowSym} ${toKey}`);
      }
    }
  }

  return lines.join('\n');
}
