import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const svgMarkup = fs.readFileSync(path.resolve('public/favicon.svg'), 'utf8');
const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });

const targets = [
  { file: path.join(outDir, 'icon-192.png'), size: 192, bg: 'transparent', pad: 0.06 },
  { file: path.join(outDir, 'icon-512.png'), size: 512, bg: 'transparent', pad: 0.06 },
  { file: path.join(outDir, 'icon-maskable-512.png'), size: 512, bg: '#09090b', pad: 0.16 },
  { file: path.resolve('public/apple-touch-icon.png'), size: 180, bg: '#09090b', pad: 0.12 },
];

const browser = await chromium.launch();
try {
  const page = await browser.newPage();

  for (const t of targets) {
    await page.setViewportSize({ width: t.size, height: t.size });
    const innerSize = Math.round(t.size * (1 - t.pad * 2));
    const offset = Math.round((t.size - innerSize) / 2);
    await page.setContent(`
      <!doctype html>
      <html>
        <body style="margin:0;width:${t.size}px;height:${t.size}px;background:${t.bg};display:flex;align-items:center;justify-content:center;overflow:hidden;">
          <div style="width:${innerSize}px;height:${innerSize}px;margin:${offset}px;">
            ${svgMarkup.replace('<svg ', `<svg width="${innerSize}" height="${innerSize}" `)}
          </div>
        </body>
      </html>
    `);
    await page.screenshot({
      path: t.file,
      omitBackground: t.bg === 'transparent',
    });
  }

  console.log('Generated Sketchy PWA PNG icons from public/favicon.svg.');
} finally {
  await browser.close();
}
