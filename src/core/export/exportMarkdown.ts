import type { SketchForgeDocument } from '@/types/scene';
import { exportPageToMermaid } from '@/core/codeDiagram/mermaidParser';

export function exportDocumentToMarkdown(doc: SketchForgeDocument): string {
  const sections: string[] = [`# ${doc.name}\n`];

  for (const page of doc.pages) {
    sections.push(`## ${page.name}\n`);

    const texts: string[] = [];
    const tables: string[] = [];

    for (const id of page.elementOrder) {
      const el = page.elements[id];
      if (!el || el.isDeleted || !el.visible) continue;
      if (el.type === 'text' && el.text.trim()) {
        texts.push(`- ${el.text.replace(/\n/g, ' ')}`);
      } else if (el.type === 'sticky-note' && el.boundText?.text) {
        texts.push(`> **Note:** ${el.boundText.text.replace(/\n/g, ' ')}`);
      } else if (el.type === 'code') {
        texts.push(`\`\`\`${el.language}\n${el.code}\n\`\`\``);
      } else if (el.type === 'math') {
        texts.push(`$$\n${el.latex}\n$$`);
      } else if (el.type === 'table') {
        const rowsMd: string[] = [];
        for (let r = 0; r < el.rows; r++) {
          const cols: string[] = [];
          for (let c = 0; c < el.cols; c++) {
            cols.push((el.cells[`${r},${c}`]?.text ?? '').replace(/\|/g, '\\|'));
          }
          rowsMd.push(`| ${cols.join(' | ')} |`);
          if (r === 0) {
            rowsMd.push(`| ${Array.from({ length: el.cols }, () => '---').join(' | ')} |`);
          }
        }
        tables.push(rowsMd.join('\n'));
      }
    }

    if (texts.length > 0) sections.push(texts.join('\n\n'));
    if (tables.length > 0) sections.push(tables.join('\n\n'));

    const mermaid = exportPageToMermaid(page);
    if (mermaid.split('\n').length > 1) {
      sections.push(`### Diagram\n\n\`\`\`mermaid\n${mermaid}\n\`\`\``);
    }
  }

  return sections.join('\n\n');
}
