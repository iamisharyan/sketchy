import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { migrateDocument } from '@/core/serialization/migrate';
import { serializeDocument } from '@/core/serialization/sceneSchema';
import { BOARD_TEMPLATES } from '@/core/templates/templates';
import { getLanguageDir, getTranslations, LANGUAGES } from '@/i18n';
import { en } from '@/i18n/locales';
import { pluginRegistry } from '@/plugins/PluginRegistry';
import { registerBuiltinPlugins } from '@/plugins/builtinPlugins';
import { DEFAULT_STYLE } from '@/store/useSceneStore';
import { handleMcpToolCall, processJsonRpcRequest } from '../../mcp/index';

describe('Milestone 5: Templates, i18n, Plugins & MCP', () => {
  it('builds and serializes all 10 curated board templates cleanly', () => {
    expect(BOARD_TEMPLATES).toHaveLength(10);
    for (const tpl of BOARD_TEMPLATES) {
      const doc = tpl.build();
      const page = doc.pages[0];
      expect(page.elementOrder.length).toBeGreaterThanOrEqual(4);
      const roundtrip = migrateDocument(JSON.parse(serializeDocument(doc)));
      expect(roundtrip.name).toBe(doc.name);
      expect(roundtrip.pages[0].elementOrder).toEqual(page.elementOrder);
    }
  });

  it('supports 6 languages including Arabic RTL with complete translation keys', () => {
    expect(LANGUAGES.map((l) => l.code)).toEqual(['en', 'hi', 'es', 'fr', 'de', 'ar']);
    expect(getLanguageDir('ar')).toBe('rtl');
    expect(getLanguageDir('en')).toBe('ltr');
    const enKeys = Object.keys(en);
    for (const lang of LANGUAGES) {
      const dict = getTranslations(lang.code);
      for (const k of enKeys) {
        expect(typeof dict[k as keyof typeof dict]).toBe('string');
        expect((dict[k as keyof typeof dict] as string).length).toBeGreaterThan(0);
      }
    }
  });

  it('registers, toggles, and executes built-in SketchForge plugins', () => {
    registerBuiltinPlugins();
    const list = pluginRegistry.list();
    expect(list.some((p) => p.plugin.id === 'sketchforge.sticky-grid')).toBe(true);
    expect(list.some((p) => p.plugin.id === 'sketchforge.ascii-exporter')).toBe(true);

    const tplDoc = BOARD_TEMPLATES[0].build();
    const asciiExp = pluginRegistry.getExporters().find((e) => e.id === 'ascii-txt');
    expect(asciiExp).toBeDefined();
    const output = asciiExp!.exportDoc(tplDoc);
    expect(output).toContain(tplDoc.name);
    expect(output).toContain('+--');

    // Disabling hides its exporter cleanly
    pluginRegistry.setEnabled('sketchforge.ascii-exporter', false);
    expect(pluginRegistry.getExporters().find((e) => e.id === 'ascii-txt')).toBeUndefined();
    pluginRegistry.setEnabled('sketchforge.ascii-exporter', true);

    // Custom shape renderer hook registers and resolves cleanly
    pluginRegistry.register({
      id: 'test.custom-badge',
      name: 'Test Badge',
      version: '1.0.0',
      description: 'Test shape renderer',
      renderers: [
        {
          shapeKey: 'badge-pill',
          render: () => {},
        },
      ],
    });
    expect(pluginRegistry.getRenderer('badge-pill')).toBeDefined();
    const el = createBaseElementProps('p1', DEFAULT_STYLE, { customData: { pluginRenderer: 'badge-pill' } });
    expect(el.customData?.pluginRenderer).toBe('badge-pill');
    pluginRegistry.unregister('test.custom-badge');
  });

  it('handles MCP JSON-RPC initialize, tools/list, and board mutations on disk', () => {
    const tmpFile = path.join(os.tmpdir(), `sf-mcp-test-${Date.now()}.json`);
    try {
      const initRes = processJsonRpcRequest({ id: 1, method: 'initialize' }) as {
        result: { serverInfo: { name: string } };
      };
      expect(initRes.result.serverInfo.name).toBe('sketchforge-mcp');

      const listRes = processJsonRpcRequest({ id: 2, method: 'tools/list' }) as {
        result: { tools: { name: string }[] };
      };
      expect(listRes.result.tools.map((t) => t.name)).toContain('add_shape');

      const r1 = JSON.parse(
        handleMcpToolCall('add_shape', {
          file: tmpFile,
          type: 'rectangle',
          x: 40,
          y: 40,
          width: 140,
          height: 60,
          label: 'Client',
        }).content[0].text,
      ) as { addedId: string };
      const r2 = JSON.parse(
        handleMcpToolCall('add_shape', {
          file: tmpFile,
          type: 'rounded-rectangle',
          x: 280,
          y: 40,
          width: 140,
          height: 60,
          label: 'API',
        }).content[0].text,
      ) as { addedId: string };

      const connRes = JSON.parse(
        handleMcpToolCall('add_connector', {
          file: tmpFile,
          fromId: r1.addedId,
          toId: r2.addedId,
          label: 'HTTPS',
        }).content[0].text,
      ) as { addedConnectorId: string };
      expect(connRes.addedConnectorId).toBeTruthy();

      const mermaidRes = JSON.parse(
        handleMcpToolCall('import_mermaid', {
          file: tmpFile,
          code: 'flowchart LR\nA[Web] --> B[DB]',
        }).content[0].text,
      ) as { importedCount: number };
      expect(mermaidRes.importedCount).toBeGreaterThanOrEqual(3);

      const boardRes = JSON.parse(handleMcpToolCall('get_board', { file: tmpFile }).content[0].text) as {
        elements: { id: string }[];
      };
      expect(boardRes.elements.length).toBeGreaterThanOrEqual(6);
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });
});
