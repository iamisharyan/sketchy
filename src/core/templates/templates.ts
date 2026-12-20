import type { LinearElement, ShapeElement, SketchElement, StickyNoteElement } from '@/types/elements';
import type { SketchForgeDocument } from '@/types/scene';
import { createBaseElementProps, updateBoundConnectorEndpoints } from '@/core/geometry/elementOps';
import { createEmptyDocument } from '@/core/serialization/sceneSchema';
import { DEFAULT_STYLE } from '@/store/useSceneStore';

export interface BoardTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  accent: string;
  build: () => SketchForgeDocument;
}

function makeBox(
  pageId: string,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  fill: string,
  stroke = '#1e293b',
  type: ShapeElement['type'] = 'rounded-rectangle',
): ShapeElement {
  return {
    ...createBaseElementProps(pageId, DEFAULT_STYLE, {
      x,
      y,
      width: w,
      height: h,
      fillColor: fill,
      fillStyle: 'solid',
      strokeColor: stroke,
      cornerRadius: type === 'rounded-rectangle' ? 10 : 0,
      roughness: 0.7,
    }),
    type,
    boundText: {
      text,
      fontFamily: 'hand',
      fontSize: 15,
      textColor: stroke,
      textAlign: 'center',
      verticalAlign: 'middle',
      lineHeight: 1.25,
    },
  };
}

function makeNote(pageId: string, x: number, y: number, text: string, fill = '#fef08a'): StickyNoteElement {
  return {
    ...createBaseElementProps(pageId, DEFAULT_STYLE, {
      x,
      y,
      width: 170,
      height: 120,
      fillColor: fill,
      fillStyle: 'solid',
      strokeColor: '#1e293b',
      roughness: 0,
    }),
    type: 'sticky-note',
    boundText: {
      text,
      fontFamily: 'hand',
      fontSize: 15,
      textColor: '#0f172a',
      textAlign: 'center',
      verticalAlign: 'middle',
      lineHeight: 1.25,
    },
  };
}

function makeLink(
  pageId: string,
  from: SketchElement,
  to: SketchElement,
  elements: Record<string, SketchElement>,
  label?: string,
  curved = false,
): LinearElement {
  const conn: LinearElement = {
    ...createBaseElementProps(pageId, DEFAULT_STYLE, {
      fillColor: 'transparent',
      fillStyle: 'none',
      strokeColor: '#4f46e5',
      roughness: 0.6,
    }),
    type: 'connector',
    points: [
      { x: 0, y: 0 },
      { x: 50, y: 50 },
    ],
    routingMode: curved ? 'curved' : 'elbow',
    startArrowhead: 'none',
    endArrowhead: curved ? 'none' : 'arrow',
    startBinding: { elementId: from.id, anchor: 'auto', focus: 0, gap: 4 },
    endBinding: { elementId: to.id, anchor: 'auto', focus: 0, gap: 4 },
    label,
  };
  return updateBoundConnectorEndpoints(conn, elements);
}

function buildDoc(name: string, populate: (pageId: string) => SketchElement[]): SketchForgeDocument {
  const doc = createEmptyDocument(name);
  const page = doc.pages[0];
  page.name = name;
  const els = populate(page.id);
  for (const el of els) {
    page.elements[el.id] = el;
    page.elementOrder.push(el.id);
  }
  return doc;
}

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: 'brainstorm',
    name: 'Brainstorm Canvas',
    category: 'Ideation',
    description: 'Cluster sticky notes around a central challenge',
    accent: '#f59e0b',
    build: () =>
      buildDoc('Product Brainstorm', (pid) => [
        makeBox(pid, 340, 80, 260, 64, 'How might we speed up onboarding?', '#eef2ff', '#4f46e5'),
        makeNote(pid, 120, 200, 'Interactive 60s guided tour', '#fef08a'),
        makeNote(pid, 330, 200, 'One-click starter templates', '#bbf7d0'),
        makeNote(pid, 540, 200, 'Zero-signup offline sandbox', '#bfdbfe'),
        makeNote(pid, 220, 350, 'Import from .excalidraw', '#fbcfe8'),
        makeNote(pid, 440, 350, 'AI text-to-diagram wizard', '#fde68a'),
      ]),
  },
  {
    id: 'retro',
    name: 'Sprint Retro',
    category: 'Agile',
    description: 'Went Well, To Improve, and Action Items columns',
    accent: '#10b981',
    build: () =>
      buildDoc('Sprint Retrospective', (pid) => [
        makeBox(pid, 80, 70, 220, 48, 'Went Well 🎉', '#dcfce7', '#15803d'),
        makeNote(pid, 105, 140, 'Zero-downtime deploy shipped!', '#bbf7d0'),
        makeNote(pid, 105, 280, 'E2E suite caught 4 edge cases', '#bbf7d0'),
        makeBox(pid, 340, 70, 220, 48, 'Needs Improvement 🔧', '#fee2e2', '#b91c1c'),
        makeNote(pid, 365, 140, 'PR reviews waited 2 days', '#fecaca'),
        makeBox(pid, 600, 70, 220, 48, 'Action Items 🚀', '#dbeafe', '#1d4ed8'),
        makeNote(pid, 625, 140, 'Add auto-reviewer rotation', '#bfdbfe'),
      ]),
  },
  {
    id: 'user-flow',
    name: 'User Flow',
    category: 'Product',
    description: 'Decision branches from landing to checkout',
    accent: '#6366f1',
    build: () =>
      buildDoc('Checkout User Flow', (pid) => {
        const a = makeBox(pid, 100, 180, 150, 60, 'Visit Pricing', '#eef2ff', '#4f46e5');
        const b = makeBox(pid, 320, 170, 130, 80, 'Has Account?', '#fef3c7', '#d97706', 'diamond');
        const c = makeBox(pid, 540, 90, 160, 60, 'Express Checkout', '#dcfce7', '#16a34a');
        const d = makeBox(pid, 540, 270, 160, 60, 'Quick Sign Up', '#e0f2fe', '#0284c7');
        const map = { [a.id]: a, [b.id]: b, [c.id]: c, [d.id]: d };
        return [
          a,
          b,
          c,
          d,
          makeLink(pid, a, b, map),
          makeLink(pid, b, c, map, 'Yes'),
          makeLink(pid, b, d, map, 'No'),
        ];
      }),
  },
  {
    id: 'erd',
    name: 'Entity Relationship (ERD)',
    category: 'Engineering',
    description: 'Database tables and foreign key relationships',
    accent: '#0f766e',
    build: () =>
      buildDoc('Database ERD', (pid) => {
        const users = makeBox(pid, 100, 140, 190, 110, 'USERS\n──────────\npk id: uuid\nemail: text', '#ffffff', '#0f766e', 'rectangle');
        const boards = makeBox(pid, 390, 140, 200, 110, 'BOARDS\n──────────\npk id: uuid\nfk owner_id: uuid', '#ffffff', '#0f766e', 'rectangle');
        const blocks = makeBox(pid, 690, 140, 190, 110, 'ELEMENTS\n──────────\npk id: uuid\nfk board_id: uuid', '#ffffff', '#0f766e', 'rectangle');
        const map = { [users.id]: users, [boards.id]: boards, [blocks.id]: blocks };
        return [
          users,
          boards,
          blocks,
          makeLink(pid, users, boards, map, '1 : N'),
          makeLink(pid, boards, blocks, map, '1 : N'),
        ];
      }),
  },
  {
    id: 'system-arch',
    name: 'System Architecture',
    category: 'Engineering',
    description: 'Edge CDN, API Gateway, Workers, Postgres & Redis',
    accent: '#2563eb',
    build: () =>
      buildDoc('Cloud System Architecture', (pid) => {
        const client = makeBox(pid, 80, 180, 140, 64, 'Web & Mobile', '#f1f5f9', '#334155');
        const gw = makeBox(pid, 290, 180, 150, 64, 'API Gateway', '#eef2ff', '#4f46e5');
        const worker = makeBox(pid, 520, 90, 160, 64, 'Async Worker', '#fff7ed', '#ea580c');
        const db = makeBox(pid, 520, 270, 160, 64, 'Postgres Cluster', '#ecfeff', '#0891b2', 'ellipse');
        const map = { [client.id]: client, [gw.id]: gw, [worker.id]: worker, [db.id]: db };
        return [
          client,
          gw,
          worker,
          db,
          makeLink(pid, client, gw, map, 'HTTPS'),
          makeLink(pid, gw, worker, map, 'Queue'),
          makeLink(pid, gw, db, map, 'SQL'),
        ];
      }),
  },
  {
    id: 'kanban',
    name: 'Kanban Board',
    category: 'Project',
    description: 'Backlog, In Progress, Review, and Done lanes',
    accent: '#8b5cf6',
    build: () =>
      buildDoc('Kanban Sprint Board', (pid) => [
        makeBox(pid, 60, 70, 200, 46, 'Backlog', '#f1f5f9', '#475569'),
        makeNote(pid, 75, 135, 'Add dark mode charts', '#e2e8f0'),
        makeBox(pid, 290, 70, 200, 46, 'In Progress', '#fef3c7', '#b45309'),
        makeNote(pid, 305, 135, 'CRDT E2EE sync polish', '#fef08a'),
        makeBox(pid, 520, 70, 200, 46, 'In Review', '#e0e7ff', '#4338ca'),
        makeNote(pid, 535, 135, 'Export multi-page PDF', '#c7d2fe'),
        makeBox(pid, 750, 70, 200, 46, 'Done ✓', '#dcfce7', '#15803d'),
        makeNote(pid, 765, 135, 'R-tree 10k perf target', '#bbf7d0'),
      ]),
  },
  {
    id: 'wireframe',
    name: 'SaaS Wireframe',
    category: 'Design',
    description: 'Hero header, CTA button, and 3-column feature cards',
    accent: '#0ea5e9',
    build: () =>
      buildDoc('SaaS Landing Wireframe', (pid) => [
        makeBox(pid, 120, 60, 680, 440, '', '#ffffff', '#64748b', 'rectangle'),
        makeBox(pid, 120, 60, 680, 52, 'Navbar:  Logo    Features    Pricing    [Sign In]', '#f8fafc', '#64748b', 'rectangle'),
        makeBox(pid, 230, 145, 460, 70, 'Build Faster with Visual Thinking', '#f1f5f9', '#334155'),
        makeBox(pid, 380, 235, 160, 42, 'Start Free', '#4f46e5', '#312e81'),
        makeBox(pid, 155, 315, 190, 140, 'Speed\n60fps Canvas', '#f8fafc', '#94a3b8'),
        makeBox(pid, 365, 315, 190, 140, 'Diagrams\nAuto-Layout', '#f8fafc', '#94a3b8'),
        makeBox(pid, 575, 315, 190, 140, 'Privacy\nLocal-First', '#f8fafc', '#94a3b8'),
      ]),
  },
  {
    id: 'mindmap',
    name: 'Mind Map',
    category: 'Ideation',
    description: 'Radial central topic with collapsible branches',
    accent: '#ec4899',
    build: () =>
      buildDoc('Launch Mind Map', (pid) => {
        const root = makeBox(pid, 360, 220, 180, 58, 'Q1 Launch', '#4f46e5', '#312e81');
        root.boundText!.textColor = '#ffffff';
        root.mindMap = { parentId: null, collapsed: false };
        const r1 = makeBox(pid, 630, 140, 150, 46, 'Marketing', '#eef2ff', '#4f46e5');
        r1.mindMap = { parentId: root.id, collapsed: false, side: 'right' };
        const r2 = makeBox(pid, 630, 290, 150, 46, 'Engineering', '#eef2ff', '#4f46e5');
        r2.mindMap = { parentId: root.id, collapsed: false, side: 'right' };
        const l1 = makeBox(pid, 120, 220, 150, 46, 'Docs & Guides', '#eef2ff', '#4f46e5');
        l1.mindMap = { parentId: root.id, collapsed: false, side: 'left' };
        const map = { [root.id]: root, [r1.id]: r1, [r2.id]: r2, [l1.id]: l1 };
        return [
          root,
          r1,
          r2,
          l1,
          makeLink(pid, root, r1, map, undefined, true),
          makeLink(pid, root, r2, map, undefined, true),
          makeLink(pid, root, l1, map, undefined, true),
        ];
      }),
  },
  {
    id: 'swot',
    name: 'SWOT Analysis',
    category: 'Strategy',
    description: '2×2 grid for Strengths, Weaknesses, Opportunities, Threats',
    accent: '#14b8a6',
    build: () =>
      buildDoc('SWOT Matrix', (pid) => [
        makeBox(pid, 140, 80, 290, 180, 'STRENGTHS\n• Open-source & local-first\n• 10,000+ element speed', '#dcfce7', '#15803d', 'rectangle'),
        makeBox(pid, 450, 80, 290, 180, 'WEAKNESSES\n• New brand awareness\n• Mobile screen space', '#fee2e2', '#b91c1c', 'rectangle'),
        makeBox(pid, 140, 280, 290, 180, 'OPPORTUNITIES\n• BYOK AI workflows\n• Diagram-as-code teams', '#dbeafe', '#1d4ed8', 'rectangle'),
        makeBox(pid, 450, 280, 290, 180, 'THREATS\n• Incumbent ecosystem lock-in', '#fef3c7', '#b45309', 'rectangle'),
      ]),
  },
  {
    id: 'timeline',
    name: 'Project Timeline',
    category: 'Project',
    description: 'Milestone roadmap across Q1–Q4',
    accent: '#f97316',
    build: () =>
      buildDoc('Product Roadmap Timeline', (pid) => {
        const q1 = makeBox(pid, 90, 180, 150, 64, 'Q1: Core Engine', '#eef2ff', '#4f46e5');
        const q2 = makeBox(pid, 290, 180, 150, 64, 'Q2: Diagrams', '#e0f2fe', '#0284c7');
        const q3 = makeBox(pid, 490, 180, 150, 64, 'Q3: Collab & AI', '#dcfce7', '#16a34a');
        const q4 = makeBox(pid, 690, 180, 150, 64, 'Q4: Ecosystem', '#fef3c7', '#d97706');
        const map = { [q1.id]: q1, [q2.id]: q2, [q3.id]: q3, [q4.id]: q4 };
        return [
          q1,
          q2,
          q3,
          q4,
          makeLink(pid, q1, q2, map),
          makeLink(pid, q2, q3, map),
          makeLink(pid, q3, q4, map),
        ];
      }),
  },
];
