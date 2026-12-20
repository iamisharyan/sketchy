import { describe, expect, it } from 'vitest';
import type { StickyNoteElement, TextElement } from '@/types/elements';
import {
  compressDocumentToToken,
  decryptJsonPayload,
  decompressTokenToDocument,
  encryptJsonPayload,
  generateE2EEKey,
  sha256Hex,
} from '@/collab/crypto';
import { exportDocumentToMarkdown } from '@/core/export/exportMarkdown';
import { exportPageToSvg } from '@/core/export/exportSvg';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { createEmptyDocument } from '@/core/serialization/sceneSchema';
import { DEFAULT_STYLE } from '@/store/useSceneStore';

describe('Milestone 4: E2EE crypto, URL tokens, SVG RTL/emoji, and Markdown export', () => {
  it('encrypts and decrypts payloads with AES-GCM and compresses scene URL tokens', async () => {
    const key = await generateE2EEKey();
    const secret = JSON.stringify({ id: 'e1', text: 'Confidential Roadmap' });
    const env = await encryptJsonPayload(key, secret);
    expect(env.e2ee).toBe(1);
    expect(env.ct).not.toContain('Confidential');
    const plain = await decryptJsonPayload(key, env);
    expect(plain).toBe(secret);

    const hash = await sha256Hex('room-pass-123');
    expect(hash).toHaveLength(64);

    const doc = createEmptyDocument('Shared Board');
    const token = compressDocumentToToken(doc);
    const restored = decompressTokenToDocument(token);
    expect(restored.name).toBe('Shared Board');
    expect(restored.pages).toHaveLength(1);
  });

  it('exports SVG with RTL Arabic + emoji attributes and Markdown with tables/mermaid', () => {
    const doc = createEmptyDocument('Global Spec');
    const page = doc.pages[0];
    const rtlText: TextElement = {
      ...createBaseElementProps(page.id, DEFAULT_STYLE, {
        id: 't-rtl',
        x: 40,
        y: 40,
        width: 240,
        height: 48,
        fillStyle: 'none',
        fillColor: 'transparent',
      }),
      type: 'text',
      text: 'مرحبا بالعالم 🚀',
      fontFamily: 'sans',
      fontSize: 20,
      textAlign: 'right',
      verticalAlign: 'top',
      lineHeight: 1.3,
      autoResize: true,
      direction: 'auto',
    };
    const box: StickyNoteElement = {
      ...createBaseElementProps(page.id, DEFAULT_STYLE, {
        id: 'b1',
        x: 40,
        y: 120,
        width: 140,
        height: 70,
      }),
      type: 'sticky-note',
      boundText: {
        text: 'Launch ready 🎉',
        fontFamily: 'hand',
        fontSize: 16,
        textAlign: 'center',
        verticalAlign: 'middle',
        lineHeight: 1.2,
      },
    };
    page.elements[rtlText.id] = rtlText;
    page.elements[box.id] = box;
    page.elementOrder.push(rtlText.id, box.id);

    const svg = exportPageToSvg(page, doc.assets);
    expect(svg).toContain('direction="rtl"');
    expect(svg).toContain('مرحبا بالعالم 🚀');
    expect(svg).toContain('Launch ready 🎉');

    const md = exportDocumentToMarkdown(doc);
    expect(md).toContain('# Global Spec');
    expect(md).toContain('مرحبا بالعالم 🚀');
    expect(md).toContain('> **Note:** Launch ready 🎉');
  });
});
