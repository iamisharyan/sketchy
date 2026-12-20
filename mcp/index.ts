import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import type { LinearElement, ShapeElement, SketchElement } from '@/types/elements';
import type { SketchForgeDocument } from '@/types/scene';
import { createBaseElementProps, updateBoundConnectorEndpoints } from '@/core/geometry/elementOps';
import { generateId } from '@/core/geometry/math';
import { createEmptyDocument, serializeDocument } from '@/core/serialization/sceneSchema';
import { migrateDocument } from '@/core/serialization/migrate';
import { buildElementsFromDiagramSpec, parseMermaidCode } from '@/core/codeDiagram/mermaidParser';
import { DEFAULT_STYLE } from '@/store/useSceneStore';

export interface McpToolResult {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
}

const DEFAULT_BOARD_PATH = path.resolve(process.env.SKETCHY_BOARD_FILE || process.env.SKETCHFORGE_BOARD_FILE || 'sketchy-mcp-board.json');

export function loadOrCreateBoardFile(filePath = DEFAULT_BOARD_PATH): SketchForgeDocument {
  if (fs.existsSync(filePath)) {
    const raw = fs.readFileSync(filePath, 'utf8');
    return migrateDocument(JSON.parse(raw));
  }
  const doc = createEmptyDocument('MCP Controlled Board');
  fs.writeFileSync(filePath, serializeDocument(doc), 'utf8');
  return doc;
}

export function saveBoardFile(doc: SketchForgeDocument, filePath = DEFAULT_BOARD_PATH): void {
  doc.updatedAt = Date.now();
  fs.writeFileSync(filePath, serializeDocument(doc), 'utf8');
}

export const MCP_TOOLS = [
  {
    name: 'get_board',
    description: 'Read summary, pages, and active elements from the Sketchy board file.',
    inputSchema: {
      type: 'object',
      properties: {
        file: { type: 'string', description: 'Optional JSON board file path' },
      },
    },
  },
  {
    name: 'add_shape',
    description: 'Add a rectangle, rounded-rectangle, ellipse, diamond, or sticky-note element with optional text.',
    inputSchema: {
      type: 'object',
      required: ['type', 'x', 'y', 'width', 'height'],
      properties: {
        file: { type: 'string' },
        type: { type: 'string', enum: ['rectangle', 'rounded-rectangle', 'ellipse', 'diamond', 'sticky-note'] },
        x: { type: 'number' },
        y: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
        label: { type: 'string' },
        fillColor: { type: 'string' },
        strokeColor: { type: 'string' },
      },
    },
  },
  {
    name: 'add_connector',
    description: 'Connect two elements by ID with an optional label.',
    inputSchema: {
      type: 'object',
      required: ['fromId', 'toId'],
      properties: {
        file: { type: 'string' },
        fromId: { type: 'string' },
        toId: { type: 'string' },
        label: { type: 'string' },
      },
    },
  },
  {
    name: 'import_mermaid',
    description: 'Parse a Mermaid or PlantUML diagram into editable native Sketchy elements.',
    inputSchema: {
      type: 'object',
      required: ['code'],
      properties: {
        file: { type: 'string' },
        code: { type: 'string' },
      },
    },
  },
] as const;

export function handleMcpToolCall(name: string, args: Record<string, unknown> = {}): McpToolResult {
  const filePath = typeof args.file === 'string' && args.file ? path.resolve(args.file) : DEFAULT_BOARD_PATH;
  const doc = loadOrCreateBoardFile(filePath);
  const page = doc.pages.find((p) => p.id === doc.activePageId) ?? doc.pages[0];

  if (name === 'get_board') {
    const items = page.elementOrder
      .map((id) => page.elements[id])
      .filter((el): el is SketchElement => Boolean(el && !el.isDeleted))
      .map((el) => ({
        id: el.id,
        type: el.type,
        x: el.x,
        y: el.y,
        width: el.width,
        height: el.height,
        label: el.type === 'text' ? el.text : el.boundText?.text ?? (el.type === 'arrow' || el.type === 'connector' ? el.label : undefined),
      }));
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ boardId: doc.id, name: doc.name, pageId: page.id, elements: items }, null, 2),
        },
      ],
    };
  }

  if (name === 'add_shape') {
    const shapeType = String(args.type || 'rounded-rectangle');
    const fillDefault = shapeType === 'sticky-note' ? '#fef08a' : '#dbeafe';
    const base = createBaseElementProps(page.id, DEFAULT_STYLE, {
      x: Number(args.x ?? 100),
      y: Number(args.y ?? 100),
      width: Number(args.width ?? 180),
      height: Number(args.height ?? 80),
      fillColor: typeof args.fillColor === 'string' ? args.fillColor : fillDefault,
      fillStyle: 'solid',
      strokeColor: typeof args.strokeColor === 'string' ? args.strokeColor : '#1e293b',
    });
    const el: SketchElement = {
      ...base,
      type: shapeType as ShapeElement['type'],
      boundText: typeof args.label === 'string' && args.label
        ? {
            text: args.label,
            fontFamily: 'hand',
            fontSize: 16,
            textColor: '#0f172a',
            textAlign: 'center',
            verticalAlign: 'middle',
            lineHeight: 1.25,
          }
        : undefined,
    } as SketchElement;
    page.elements[el.id] = el;
    page.elementOrder.push(el.id);
    saveBoardFile(doc, filePath);
    return { content: [{ type: 'text', text: JSON.stringify({ addedId: el.id, type: el.type }) }] };
  }

  if (name === 'add_connector') {
    const fromId = String(args.fromId || '');
    const toId = String(args.toId || '');
    if (!page.elements[fromId] || !page.elements[toId]) {
      return { isError: true, content: [{ type: 'text', text: `Unknown element ID(s): ${fromId}, ${toId}` }] };
    }
    const conn: LinearElement = {
      ...createBaseElementProps(page.id, DEFAULT_STYLE, {
        strokeColor: '#1e293b',
        roughness: 0.4,
      }),
      id: `conn-${generateId()}`,
      type: 'connector',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      startArrowhead: 'none',
      endArrowhead: 'arrow',
      routingMode: 'elbow',
      startBinding: { elementId: fromId, anchor: 'auto', focus: 0, gap: 6 },
      endBinding: { elementId: toId, anchor: 'auto', focus: 0, gap: 6 },
      label: typeof args.label === 'string' ? args.label : undefined,
    };
    const updated = updateBoundConnectorEndpoints(conn, page.elements);
    page.elements[updated.id] = updated;
    page.elementOrder.push(updated.id);
    saveBoardFile(doc, filePath);
    return { content: [{ type: 'text', text: JSON.stringify({ addedConnectorId: updated.id }) }] };
  }

  if (name === 'import_mermaid') {
    const code = String(args.code || '');
    const spec = parseMermaidCode(code);
    const elements = buildElementsFromDiagramSpec(spec, page.id, DEFAULT_STYLE, { x: 120, y: 120 });
    for (const el of elements) {
      page.elements[el.id] = el;
      page.elementOrder.push(el.id);
    }
    saveBoardFile(doc, filePath);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            importedCount: elements.length,
            nodeCount: spec.nodes.length,
            edgeCount: spec.edges.length,
          }),
        },
      ],
    };
  }

  return { isError: true, content: [{ type: 'text', text: `Unknown tool: ${name}` }] };
}

export function processJsonRpcRequest(req: { id?: unknown; method: string; params?: Record<string, unknown> }): unknown {
  if (req.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id: req.id ?? null,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'sketchy-mcp', version: '1.0.0' },
      },
    };
  }
  if (req.method === 'tools/list') {
    return { jsonrpc: '2.0', id: req.id ?? null, result: { tools: MCP_TOOLS } };
  }
  if (req.method === 'tools/call') {
    const params = req.params ?? {};
    const toolName = String(params.name || '');
    const toolArgs = (params.arguments as Record<string, unknown> | undefined) ?? {};
    return { jsonrpc: '2.0', id: req.id ?? null, result: handleMcpToolCall(toolName, toolArgs) };
  }
  return {
    jsonrpc: '2.0',
    id: req.id ?? null,
    error: { code: -32601, message: `Method not found: ${req.method}` },
  };
}

function startStdioServer(): void {
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed) as { id?: unknown; method: string; params?: Record<string, unknown> };
      const res = processJsonRpcRequest(parsed);
      if (parsed.id !== undefined) {
        process.stdout.write(`${JSON.stringify(res)}\n`);
      }
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: err instanceof Error ? err.message : 'Parse error' },
        })}\n`,
      );
    }
  });
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]).replace(/\\/g, '/'))) {
  startStdioServer();
}
