import type { SketchForgePlugin } from '@/types/plugin';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { DEFAULT_STYLE } from '@/store/useSceneStore';
import { pluginRegistry } from './PluginRegistry';

export const BUILTIN_PLUGINS: SketchForgePlugin[] = [
  {
    id: 'sketchforge.sticky-grid',
    name: '2×2 Sticky Note Matrix',
    version: '1.0.0',
    description: 'Adds a one-click 2×2 workshop sticky cluster generator tool.',
    tools: [
      {
        id: 'plugin:sticky-matrix',
        label: 'Insert 2×2 Sticky Grid',
        onActivate: ({ addElements, activePage }) => {
          const colors = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8'];
          const labels = ['Idea 1', 'Idea 2', 'Idea 3', 'Idea 4'];
          const cx = (window.innerWidth / 2 - activePage.viewport.x) / activePage.viewport.zoom - 180;
          const cy = (window.innerHeight / 2 - activePage.viewport.y) / activePage.viewport.zoom - 140;
          const els = colors.map((col, idx) => ({
            ...createBaseElementProps(activePage.id, DEFAULT_STYLE, {
              x: cx + (idx % 2) * 190,
              y: cy + Math.floor(idx / 2) * 140,
              width: 170,
              height: 120,
              fillColor: col,
              fillStyle: 'solid' as const,
              strokeColor: '#1e293b',
              roughness: 0,
            }),
            type: 'sticky-note' as const,
            boundText: {
              text: labels[idx],
              fontFamily: 'hand',
              fontSize: 16,
              textAlign: 'center' as const,
              verticalAlign: 'middle' as const,
              lineHeight: 1.25,
            },
          }));
          addElements(els, 'Plugin: 2×2 Sticky Grid');
        },
      },
    ],
  },
  {
    id: 'sketchforge.ascii-exporter',
    name: 'ASCII Diagram Exporter',
    version: '1.0.0',
    description: 'Exports page nodes and connections as clean plain-text ASCII boxes.',
    exporters: [
      {
        id: 'ascii-txt',
        label: 'ASCII Diagram (.txt)',
        extension: 'txt',
        mimeType: 'text/plain',
        exportDoc: (doc) => {
          const lines: string[] = [`=== ${doc.name} ===`];
          for (const page of doc.pages) {
            lines.push(`\n[Page: ${page.name}]`);
            for (const id of page.elementOrder) {
              const el = page.elements[id];
              if (!el || el.isDeleted) continue;
              const label =
                el.type === 'text'
                  ? el.text
                  : el.type === 'arrow' || el.type === 'connector'
                    ? `--> ${el.label || 'link'}`
                    : el.boundText?.text || el.name || el.type;
              const boxW = Math.max(12, label.length + 4);
              lines.push(`+${'-'.repeat(boxW)}+`);
              lines.push(`| ${label.padEnd(boxW - 2, ' ')} |`);
              lines.push(`+${'-'.repeat(boxW)}+`);
            }
          }
          return lines.join('\n');
        },
      },
    ],
  },
];

let registered = false;
export function registerBuiltinPlugins(): void {
  if (registered) return;
  registered = true;
  for (const p of BUILTIN_PLUGINS) {
    pluginRegistry.register(p, true);
  }
}
