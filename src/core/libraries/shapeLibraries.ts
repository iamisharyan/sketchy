import type { Point, ShapeElement, SketchElement, VectorElement } from '@/types/elements';
import type { StyleDefaults } from '@/types/tools';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { generateId } from '@/core/geometry/math';
import { createVectorElementFromSvg } from '@/core/serialization/svgImport';

export type ShapeCategory =
  | 'Flowchart'
  | 'UML'
  | 'ER'
  | 'BPMN'
  | 'Cloud'
  | 'Network'
  | 'Wireframe'
  | 'Mobile';

export interface LibraryShapeItem {
  id: string;
  name: string;
  category: ShapeCategory;
  tags: string[];
  previewPath: string;
  instantiate: (pageId: string, style: StyleDefaults, center: Point) => SketchElement[];
}

function makeShape(
  type: ShapeElement['type'],
  label: string,
  w: number,
  h: number,
  fill: string,
  stroke: string,
  pageId: string,
  style: StyleDefaults,
  center: Point,
  cornerRadius = 0,
): ShapeElement {
  return {
    ...createBaseElementProps(pageId, style, {
      x: center.x - w / 2,
      y: center.y - h / 2,
      width: w,
      height: h,
      fillColor: fill,
      fillStyle: 'solid',
      strokeColor: stroke,
      cornerRadius,
      roughness: Math.min(0.8, style.roughness),
    }),
    type,
    boundText: label
      ? {
          text: label,
          fontFamily: style.fontFamily,
          fontSize: 14,
          textColor: stroke,
          textAlign: 'center',
          verticalAlign: 'middle',
          lineHeight: 1.2,
        }
      : undefined,
  };
}

function makeVector(
  name: string,
  svg: string,
  size: number,
  pageId: string,
  style: StyleDefaults,
  center: Point,
  color?: string,
): VectorElement {
  return createVectorElementFromSvg(
    svg,
    pageId,
    { ...style, strokeColor: color ?? style.strokeColor },
    center,
    { size, name },
  );
}

export const SHAPE_CATEGORIES: ShapeCategory[] = [
  'Flowchart',
  'UML',
  'ER',
  'BPMN',
  'Cloud',
  'Network',
  'Wireframe',
  'Mobile',
];

export const SHAPE_LIBRARY_ITEMS: LibraryShapeItem[] = [
  // FLOWCHART
  {
    id: 'fc-process',
    name: 'Process',
    category: 'Flowchart',
    tags: ['flowchart', 'step', 'box', 'action'],
    previewPath: 'M 3 6 H 21 V 18 H 3 Z',
    instantiate: (pid, s, c) => [makeShape('rectangle', 'Process', 150, 72, '#eef2ff', '#4f46e5', pid, s, c)],
  },
  {
    id: 'fc-decision',
    name: 'Decision',
    category: 'Flowchart',
    tags: ['flowchart', 'branch', 'if', 'diamond'],
    previewPath: 'M 12 2 L 22 12 L 12 22 L 2 12 Z',
    instantiate: (pid, s, c) => [makeShape('diamond', 'Condition?', 140, 100, '#fef3c7', '#d97706', pid, s, c)],
  },
  {
    id: 'fc-terminator',
    name: 'Start / End',
    category: 'Flowchart',
    tags: ['flowchart', 'terminator', 'pill', 'start', 'end'],
    previewPath: 'M 6 6 H 18 A 6 6 0 0 1 18 18 H 6 A 6 6 0 0 1 6 6 Z',
    instantiate: (pid, s, c) => [makeShape('rounded-rectangle', 'Start', 140, 56, '#dcfce7', '#16a34a', pid, s, c, 28)],
  },
  {
    id: 'fc-database',
    name: 'Database',
    category: 'Flowchart',
    tags: ['flowchart', 'db', 'storage', 'cylinder'],
    previewPath: 'M 4 6 C 4 3 20 3 20 6 V 18 C 20 21 4 21 4 18 Z M 4 6 C 4 9 20 9 20 6',
    instantiate: (pid, s, c) => [
      makeVector(
        'Database',
        '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="8" ry="3" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.8"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" fill="none" stroke="#0284c7" stroke-width="1.8"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" fill="none" stroke="#0284c7" stroke-width="1.8"/></svg>',
        88,
        pid,
        s,
        c,
      ),
    ],
  },
  {
    id: 'fc-document',
    name: 'Document',
    category: 'Flowchart',
    tags: ['flowchart', 'doc', 'file', 'report'],
    previewPath: 'M 4 4 H 20 V 18 Q 16 15 12 18 T 4 18 Z',
    instantiate: (pid, s, c) => [
      makeVector(
        'Document',
        '<svg viewBox="0 0 24 24"><path d="M4 4h16v14c-3-2-5-2-8 0s-5 2-8 0V4z" fill="#f8fafc" stroke="#334155" stroke-width="1.8"/></svg>',
        104,
        pid,
        s,
        c,
      ),
    ],
  },
  {
    id: 'fc-io',
    name: 'Input / Output',
    category: 'Flowchart',
    tags: ['flowchart', 'io', 'data', 'parallelogram'],
    previewPath: 'M 6 5 H 22 L 18 19 H 2 Z',
    instantiate: (pid, s, c) => [
      makeVector(
        'Input/Output',
        '<svg viewBox="0 0 24 24"><polygon points="6,5 22,5 18,19 2,19" fill="#f3e8ff" stroke="#7c3aed" stroke-width="1.8"/></svg>',
        112,
        pid,
        s,
        c,
      ),
    ],
  },

  // UML
  {
    id: 'uml-class',
    name: 'UML Class',
    category: 'UML',
    tags: ['uml', 'class', 'oop', 'object'],
    previewPath: 'M 3 3 H 21 V 21 H 3 Z M 3 9 H 21 M 3 15 H 21',
    instantiate: (pid, s, c) => {
      const gid = generateId();
      const header = makeShape('rectangle', 'ClassName', 170, 38, '#e0e7ff', '#3730a3', pid, s, { x: c.x, y: c.y - 46 });
      const attrs = makeShape('rectangle', '+ id: string\n+ name: string', 170, 56, '#ffffff', '#3730a3', pid, s, { x: c.x, y: c.y + 1 });
      const methods = makeShape('rectangle', '+ save(): void', 170, 44, '#ffffff', '#3730a3', pid, s, { x: c.x, y: c.y + 51 });
      header.groupIds = [gid];
      attrs.groupIds = [gid];
      methods.groupIds = [gid];
      return [header, attrs, methods];
    },
  },
  {
    id: 'uml-actor',
    name: 'UML Actor',
    category: 'UML',
    tags: ['uml', 'actor', 'user', 'stick', 'use-case'],
    previewPath: 'M 12 4 A 3 3 0 1 0 12 10 A 3 3 0 1 0 12 4 M 12 10 V 17 M 6 13 H 18 M 12 17 L 7 22 M 12 17 L 17 22',
    instantiate: (pid, s, c) => [
      makeVector(
        'Actor',
        '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="3" fill="none" stroke="#1e293b" stroke-width="1.8"/><path d="M12 8v8M6 12h12M12 16l-5 6M12 16l5 6" fill="none" stroke="#1e293b" stroke-width="1.8"/></svg>',
        76,
        pid,
        s,
        c,
      ),
    ],
  },
  {
    id: 'uml-usecase',
    name: 'Use Case',
    category: 'UML',
    tags: ['uml', 'usecase', 'oval'],
    previewPath: 'M 12 5 A 9 6 0 1 0 12 17 A 9 6 0 1 0 12 5',
    instantiate: (pid, s, c) => [makeShape('ellipse', 'Use Case', 160, 80, '#f0fdf4', '#15803d', pid, s, c)],
  },
  {
    id: 'uml-component',
    name: 'Component',
    category: 'UML',
    tags: ['uml', 'component', 'module'],
    previewPath: 'M 6 4 H 21 V 20 H 6 Z M 3 7 H 9 V 10 H 3 Z M 3 14 H 9 V 17 H 3 Z',
    instantiate: (pid, s, c) => [
      makeVector(
        'Component',
        '<svg viewBox="0 0 24 24"><rect x="6" y="3" width="15" height="18" fill="#f8fafc" stroke="#334155" stroke-width="1.8"/><rect x="3" y="6" width="6" height="3.5" fill="#e2e8f0" stroke="#334155" stroke-width="1.5"/><rect x="3" y="14" width="6" height="3.5" fill="#e2e8f0" stroke="#334155" stroke-width="1.5"/></svg>',
        96,
        pid,
        s,
        c,
      ),
    ],
  },

  // ER DIAGRAM
  {
    id: 'er-entity',
    name: 'ER Entity',
    category: 'ER',
    tags: ['er', 'erd', 'table', 'entity', 'sql'],
    previewPath: 'M 3 5 H 21 V 19 H 3 Z M 3 10 H 21',
    instantiate: (pid, s, c) => [makeShape('rectangle', 'ENTITY\n─────────\npk id: uuid\nname: text', 170, 108, '#ffffff', '#0f766e', pid, s, c)],
  },
  {
    id: 'er-attribute',
    name: 'ER Attribute',
    category: 'ER',
    tags: ['er', 'attribute', 'field'],
    previewPath: 'M 12 6 A 9 6 0 1 0 12 18 A 9 6 0 1 0 12 6',
    instantiate: (pid, s, c) => [makeShape('ellipse', 'attribute', 130, 56, '#ccfbf1', '#0f766e', pid, s, c)],
  },
  {
    id: 'er-relation',
    name: 'Relationship',
    category: 'ER',
    tags: ['er', 'relationship', 'diamond'],
    previewPath: 'M 12 3 L 21 12 L 12 21 L 3 12 Z',
    instantiate: (pid, s, c) => [makeShape('diamond', 'has_many', 130, 84, '#fef9c3', '#a16207', pid, s, c)],
  },

  // BPMN
  {
    id: 'bpmn-start',
    name: 'Start Event',
    category: 'BPMN',
    tags: ['bpmn', 'start', 'event'],
    previewPath: 'M 12 4 A 8 8 0 1 0 12 20 A 8 8 0 1 0 12 4',
    instantiate: (pid, s, c) => [makeShape('ellipse', '', 56, 56, '#dcfce7', '#16a34a', pid, s, c)],
  },
  {
    id: 'bpmn-task',
    name: 'BPMN Task',
    category: 'BPMN',
    tags: ['bpmn', 'task', 'activity'],
    previewPath: 'M 5 5 H 19 A 2 2 0 0 1 21 7 V 17 A 2 2 0 0 1 19 19 H 5 A 2 2 0 0 1 3 17 V 7 A 2 2 0 0 1 5 5 Z',
    instantiate: (pid, s, c) => [makeShape('rounded-rectangle', 'Review Order', 156, 76, '#eff6ff', '#2563eb', pid, s, c, 12)],
  },
  {
    id: 'bpmn-gateway-xor',
    name: 'Exclusive Gateway',
    category: 'BPMN',
    tags: ['bpmn', 'gateway', 'xor', 'decision'],
    previewPath: 'M 12 2 L 22 12 L 12 22 L 2 12 Z M 9 9 L 15 15 M 15 9 L 9 15',
    instantiate: (pid, s, c) => [makeShape('diamond', '✕', 78, 78, '#fef3c7', '#b45309', pid, s, c)],
  },
  {
    id: 'bpmn-gateway-and',
    name: 'Parallel Gateway',
    category: 'BPMN',
    tags: ['bpmn', 'gateway', 'parallel', 'and'],
    previewPath: 'M 12 2 L 22 12 L 12 22 L 2 12 Z M 12 8 V 16 M 8 12 H 16',
    instantiate: (pid, s, c) => [makeShape('diamond', '+', 78, 78, '#e0f2fe', '#0369a1', pid, s, c)],
  },

  // CLOUD ARCHITECTURE (Generic Originals)
  {
    id: 'cloud-compute',
    name: 'Compute VM',
    category: 'Cloud',
    tags: ['cloud', 'aws', 'azure', 'gcp', 'ec2', 'vm', 'compute'],
    previewPath: 'M 5 5 H 19 V 19 H 5 Z M 9 9 H 15 V 15 H 9 Z',
    instantiate: (pid, s, c) => [makeShape('rounded-rectangle', 'Compute VM', 140, 76, '#fff7ed', '#ea580c', pid, s, c, 10)],
  },
  {
    id: 'cloud-lambda',
    name: 'Serverless Fn',
    category: 'Cloud',
    tags: ['cloud', 'lambda', 'function', 'serverless'],
    previewPath: 'M 4 4 H 20 V 20 H 4 Z M 8 17 L 12 7 L 16 17',
    instantiate: (pid, s, c) => [makeShape('rounded-rectangle', 'λ Function', 136, 72, '#fef3c7', '#d97706', pid, s, c, 10)],
  },
  {
    id: 'cloud-bucket',
    name: 'Object Storage',
    category: 'Cloud',
    tags: ['cloud', 's3', 'bucket', 'blob', 'storage'],
    previewPath: 'M 5 6 H 19 L 17 20 H 7 Z M 5 6 Q 12 9 19 6',
    instantiate: (pid, s, c) => [makeShape('rounded-rectangle', 'Object Bucket', 140, 76, '#f0fdf4', '#16a34a', pid, s, c, 10)],
  },
  {
    id: 'cloud-queue',
    name: 'Message Queue',
    category: 'Cloud',
    tags: ['cloud', 'sqs', 'kafka', 'queue', 'pubsub'],
    previewPath: 'M 3 7 H 21 V 17 H 3 Z M 8 7 V 17 M 13 7 V 17 M 17 7 V 17',
    instantiate: (pid, s, c) => [makeShape('rounded-rectangle', 'Event Queue', 152, 62, '#fdf2f8', '#db2777', pid, s, c, 8)],
  },
  {
    id: 'cloud-gateway',
    name: 'API Gateway',
    category: 'Cloud',
    tags: ['cloud', 'api', 'gateway', 'proxy', 'ingress'],
    previewPath: 'M 4 12 H 9 M 15 12 H 20 M 9 5 H 15 V 19 H 9 Z',
    instantiate: (pid, s, c) => [
      {
        ...createBaseElementProps(pid, s, {
          x: c.x - 70,
          y: c.y - 36,
          width: 140,
          height: 72,
          fillColor: '#eef2ff',
          fillStyle: 'solid',
          strokeColor: '#4f46e5',
        }),
        type: 'polygon',
        sides: 6,
        boundText: {
          text: 'API Gateway',
          fontFamily: s.fontFamily,
          fontSize: 13,
          textColor: '#3730a3',
          textAlign: 'center',
          verticalAlign: 'middle',
          lineHeight: 1.2,
        },
      },
    ],
  },
  {
    id: 'cloud-k8s',
    name: 'Container Cluster',
    category: 'Cloud',
    tags: ['cloud', 'k8s', 'kubernetes', 'docker', 'cluster'],
    previewPath: 'M 12 3 L 20 8 V 16 L 12 21 L 4 16 V 8 Z',
    instantiate: (pid, s, c) => [
      {
        ...createBaseElementProps(pid, s, {
          x: c.x - 68,
          y: c.y - 44,
          width: 136,
          height: 88,
          fillColor: '#eff6ff',
          fillStyle: 'solid',
          strokeColor: '#2563eb',
        }),
        type: 'polygon',
        sides: 6,
        boundText: {
          text: 'K8s Cluster',
          fontFamily: s.fontFamily,
          fontSize: 13,
          textColor: '#1e40af',
          textAlign: 'center',
          verticalAlign: 'middle',
          lineHeight: 1.2,
        },
      },
    ],
  },

  // NETWORK
  {
    id: 'net-router',
    name: 'Router',
    category: 'Network',
    tags: ['network', 'router', 'gateway'],
    previewPath: 'M 12 4 A 8 8 0 1 0 12 20 A 8 8 0 1 0 12 4 M 8 12 H 16 M 12 8 V 16',
    instantiate: (pid, s, c) => [makeShape('ellipse', 'Router', 92, 92, '#ecfeff', '#0891b2', pid, s, c)],
  },
  {
    id: 'net-firewall',
    name: 'Firewall',
    category: 'Network',
    tags: ['network', 'firewall', 'security', 'waf'],
    previewPath: 'M 4 5 H 20 V 19 H 4 Z M 4 10 H 20 M 4 15 H 20 M 12 5 V 10 M 8 10 V 15 M 16 10 V 15 M 12 15 V 19',
    instantiate: (pid, s, c) => [makeShape('rectangle', 'Firewall', 132, 72, '#fef2f2', '#dc2626', pid, s, c)],
  },
  {
    id: 'net-server',
    name: 'Server Rack',
    category: 'Network',
    tags: ['network', 'server', 'host', 'node'],
    previewPath: 'M 5 3 H 19 V 21 H 5 Z M 5 9 H 19 M 5 15 H 19',
    instantiate: (pid, s, c) => [makeShape('rounded-rectangle', 'Server Node', 120, 96, '#f1f5f9', '#334155', pid, s, c, 6)],
  },

  // WIREFRAME / UI KIT
  {
    id: 'ui-browser',
    name: 'Browser Window',
    category: 'Wireframe',
    tags: ['wireframe', 'ui', 'browser', 'web'],
    previewPath: 'M 3 4 H 21 V 20 H 3 Z M 3 9 H 21',
    instantiate: (pid, s, c) => {
      const gid = generateId();
      const frame = makeShape('rounded-rectangle', '', 380, 240, '#ffffff', '#64748b', pid, s, c, 10);
      const topBar = makeShape('rectangle', 'https://sketchforge.app', 380, 34, '#f1f5f9', '#64748b', pid, s, {
        x: c.x,
        y: c.y - 103,
      });
      frame.groupIds = [gid];
      topBar.groupIds = [gid];
      return [frame, topBar];
    },
  },
  {
    id: 'ui-button',
    name: 'Primary Button',
    category: 'Wireframe',
    tags: ['wireframe', 'ui', 'button', 'cta'],
    previewPath: 'M 4 8 H 20 V 16 H 4 Z',
    instantiate: (pid, s, c) => [makeShape('rounded-rectangle', 'Get Started', 144, 42, '#4f46e5', '#3730a3', pid, s, c, 8)],
  },
  {
    id: 'ui-input',
    name: 'Text Input',
    category: 'Wireframe',
    tags: ['wireframe', 'ui', 'input', 'form'],
    previewPath: 'M 3 8 H 21 V 16 H 3 Z',
    instantiate: (pid, s, c) => [makeShape('rounded-rectangle', 'Enter email...', 220, 42, '#ffffff', '#94a3b8', pid, s, c, 6)],
  },
  {
    id: 'ui-card',
    name: 'UI Card',
    category: 'Wireframe',
    tags: ['wireframe', 'ui', 'card', 'panel'],
    previewPath: 'M 4 4 H 20 V 20 H 4 Z M 7 9 H 17 M 7 13 H 14',
    instantiate: (pid, s, c) => [makeShape('rounded-rectangle', 'Card Title\nSupporting description', 220, 140, '#ffffff', '#cbd5e1', pid, s, c, 12)],
  },

  // MOBILE FRAMES
  {
    id: 'mob-phone',
    name: 'Phone Frame',
    category: 'Mobile',
    tags: ['mobile', 'phone', 'ios', 'android', 'frame'],
    previewPath: 'M 7 2 H 17 V 22 H 7 Z M 10 19 H 14',
    instantiate: (pid, s, c) => [
      {
        ...createBaseElementProps(pid, s, {
          x: c.x - 120,
          y: c.y - 230,
          width: 240,
          height: 460,
          fillColor: '#ffffff',
          fillStyle: 'solid',
          strokeColor: '#334155',
          strokeWidth: 3,
          cornerRadius: 28,
          roughness: 0,
        }),
        type: 'frame',
        title: 'Mobile Screen',
        clipContent: true,
      },
    ],
  },
  {
    id: 'mob-tablet',
    name: 'Tablet Frame',
    category: 'Mobile',
    tags: ['mobile', 'tablet', 'ipad', 'frame'],
    previewPath: 'M 4 3 H 20 V 21 H 4 Z',
    instantiate: (pid, s, c) => [
      {
        ...createBaseElementProps(pid, s, {
          x: c.x - 220,
          y: c.y - 165,
          width: 440,
          height: 330,
          fillColor: '#ffffff',
          fillStyle: 'solid',
          strokeColor: '#334155',
          strokeWidth: 3,
          cornerRadius: 20,
          roughness: 0,
        }),
        type: 'frame',
        title: 'Tablet Screen',
        clipContent: true,
      },
    ],
  },
];
