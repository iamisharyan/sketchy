# SketchForge Plugin & Embed SDK Guide

SketchForge exposes both a runtime **Plugin Registry API** (for custom tools, shape renderers, and export formats) and a standalone **`<SketchForge />` React Embed Component** built via `npm run build:lib`.

---

## 1. Runtime Plugin API

All plugins implement the `SketchForgePlugin` interface in `src/types/plugin.ts`:

```ts
export interface CustomToolDefinition {
  id: string;
  label: string;
  shortcut?: string;
  onActivate: (context: {
    addElements: (els: SketchElement[], label?: string) => void;
    activePage: SketchPage;
  }) => void;
}

export interface CustomShapeRenderer {
  shapeKey: string;
  render: (ctx: CanvasRenderingContext2D, el: SketchElement) => void;
}

export interface CustomExportFormat {
  id: string;
  label: string;
  extension: string;
  mimeType: string;
  exportDoc: (doc: SketchForgeDocument) => string;
}

export interface SketchForgePlugin {
  id: string;
  name: string;
  version: string;
  description: string;
  tools?: CustomToolDefinition[];
  renderers?: CustomShapeRenderer[];
  exporters?: CustomExportFormat[];
}
```

### Registering a Plugin

```ts
import { pluginRegistry } from 'sketchforge';

pluginRegistry.register({
  id: 'acme.kpi-card',
  name: 'KPI Metric Card',
  version: '1.0.0',
  description: 'Adds a custom KPI renderer and Markdown-table exporter.',
  renderers: [
    {
      shapeKey: 'kpi-card',
      render: (ctx, el) => {
        ctx.fillStyle = el.fillColor;
        ctx.fillRect(el.x, el.y, el.width, el.height);
        ctx.fillStyle = el.strokeColor;
        ctx.font = 'bold 20px Inter, sans-serif';
        ctx.fillText(el.boundText?.text ?? 'KPI', el.x + 16, el.y + 36);
      },
    },
  ],
  exporters: [
    {
      id: 'tsv-summary',
      label: 'Element Summary (.tsv)',
      extension: 'tsv',
      mimeType: 'text/tab-separated-values',
      exportDoc: (doc) =>
        doc.pages[0].elementOrder
          .map((id) => {
            const el = doc.pages[0].elements[id];
            return el ? `${el.id}\t${el.type}\t${Math.round(el.x)},${Math.round(el.y)}` : '';
          })
          .filter(Boolean)
          .join('\n'),
    },
  ],
});
```

### How Hooks Surface in SketchForge
- **Tools**: Listed in **Command Palette (`Ctrl/Cmd+K`)** and inside **Preferences → Plugins**.
- **Shape Renderers**: Any element with `customData: { pluginRenderer: '<shapeKey>' }` automatically delegates rendering to the matching enabled renderer in `src/engine/renderers/shapeRenderer.ts`.
- **Exporters**: Automatically displayed as download buttons inside **Export & Embed**.
- **Built-in Reference Plugins** (`src/plugins/builtinPlugins.ts`):
  - `sketchforge.sticky-grid`: One-click 2×2 workshop sticky cluster generator.
  - `sketchforge.ascii-exporter`: Exports pages & links into plain-text ASCII boxes (`.txt`).

---

## 2. Public `<SketchForge />` React Package

Build the library bundle (`dist-lib/sketchforge-embed.js`):

```bash
npm run build:lib
```

Usage inside any React 19+ host application:

```tsx
import { SketchForge, createEmptyDocument } from './dist-lib/sketchforge-embed';

export function MyWorkspace() {
  const initialData = createEmptyDocument('Embedded Diagram');
  return (
    <div style={{ width: '100%', height: '640px' }}>
      <SketchForge
        initialData={initialData}
        theme="system"
        language="en"
        viewModeEnabled={false}
        onChange={(doc) => console.log('Scene updated:', doc.updatedAt)}
      />
    </div>
  );
}
```

---

## 3. Optional MCP Server (`mcp/index.ts`)

Run the Model Context Protocol stdio JSON-RPC server so external AI agents can inspect or draw onto a SketchForge board file (`SKETCHFORGE_BOARD_FILE`):

```bash
npm run mcp
```

Exposed MCP tools: `get_board`, `add_shape`, `add_connector`, and `import_mermaid`.
