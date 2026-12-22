import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

interface DebugWin {
  __SKETCHFORGE__?: {
    engine: {
      requestRender: () => void;
    };
    getMetrics: () => {
      lastFrameMs: number;
      fps: number;
      visibleCount: number;
      staticRebuildCount: number;
    };
    getSceneStore: {
      getState: () => {
        getActivePage: () => {
          id: string;
          elementOrder: string[];
          elements: Record<string, unknown>;
          viewport: { x: number; y: number; zoom: number };
        };
        addElements: (els: unknown[], label?: string, selectAfter?: boolean, recordHistory?: boolean) => void;
        setViewport: (vp: { x: number; y: number; zoom: number }, bump?: boolean) => void;
      };
    };
  };
}

test.describe('Milestone 5: Offline Recovery, Templates, Dashboard, i18n RTL & 10k Benchmark', () => {
  test('supports templates, tour, dashboard CRUD, RTL Arabic dark mode, plugins, and offline IndexedDB recovery', async ({
    page,
    context,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/');
    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible();
    await page.getByTestId('splash-screen').waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined);

    // 1. Open Templates Gallery -> Launch Mind Map / System Architecture template
    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('open-templates-btn').click();
    await expect(page.getByTestId('welcome-templates-modal')).toBeVisible();
    await page.getByTestId('template-card-system-arch').click();
    await expect(page.getByTestId('welcome-templates-modal')).toBeHidden();

    const archCount = await page.evaluate(() => {
      const w = window as unknown as DebugWin;
      return w.__SKETCHFORGE__!.getSceneStore.getState().getActivePage().elementOrder.length;
    });
    expect(archCount).toBeGreaterThanOrEqual(7);

    // 2. Wait for IndexedDB autosave, go offline, and test offline interaction + reload recovery
    await page.waitForTimeout(700);
    await context.setOffline(true);

    // Draw an offline rectangle cleanly with zero errors
    const canvas = page.getByTestId('whiteboard-canvas');
    const box = (await canvas.boundingBox())!;
    await page.getByTestId('shapes-flyout-trigger').click();
    await page.getByTestId('tool-rectangle').click();
    await page.mouse.move(box.x + 420, box.y + 420);
    await page.mouse.down();
    await page.mouse.move(box.x + 540, box.y + 490, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(700);

    const hasSw = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const regs = await navigator.serviceWorker.getRegistrations();
      return regs.some((r) => Boolean(r.active));
    });

    if (hasSw) {
      // Production preview PWA: reload while completely offline!
      await page.reload();
    } else {
      // Vite dev server doesn't precache modules offline; simulate connection restore on reload & recover IndexedDB crash/autosave
      await context.setOffline(false);
      await page.reload();
    }

    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible();
    await page.getByTestId('splash-screen').waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(500);
    const recoveredCount = await page.evaluate(() => {
      const w = window as unknown as DebugWin;
      return w.__SKETCHFORGE__!.getSceneStore.getState().getActivePage().elementOrder.length;
    });
    expect(recoveredCount).toBeGreaterThanOrEqual(archCount + 1);
    await context.setOffline(false);

    // 3. Boards Dashboard + Templates screenshot
    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('open-dashboard-btn').click();
    await expect(page.getByTestId('boards-dashboard-modal')).toBeVisible();
    await page.getByTestId('dashboard-search').fill('System');
    fs.mkdirSync(path.resolve('docs/screenshots'), { recursive: true });
    await page.screenshot({ path: 'docs/screenshots/m5-dashboard-templates.png' });
    await page.keyboard.press('Escape');

    // 4. Built-in plugin tool -> Export plugin -> RTL Arabic Dark Mode + Onboarding Tour
    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('open-preferences-btn').click();
    await expect(page.getByTestId('preferences-modal')).toBeVisible();
    await page.getByTestId('tab-plugins').click();
    await expect(page.getByTestId('plugin-item-sketchforge.sticky-grid')).toBeVisible();
    await page.getByTestId('run-plugin-tool-plugin:sticky-matrix').click();

    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('open-preferences-btn').click();
    await page.getByTestId('pref-theme-dark').click();
    await page.getByTestId('language-select').selectOption('ar');
    await page.keyboard.press('Escape');

    const htmlAttrs = await page.evaluate(() => ({
      dir: document.documentElement.dir,
      lang: document.documentElement.lang,
      dark: document.documentElement.classList.contains('dark'),
    }));
    expect(htmlAttrs.dir).toBe('rtl');
    expect(htmlAttrs.lang).toBe('ar');
    expect(htmlAttrs.dark).toBe(true);

    // Start Interactive Onboarding Tour briefly for visual check + screenshot
    await page.getByTestId('file-menu-trigger').click();
    await page.getByTestId('menu-tour').click();
    await expect(page.getByTestId('onboarding-tour')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/m5-dark-rtl.png' });
    await page.getByTestId('tour-next-btn').click();
    await page.getByTestId('tour-next-btn').click();
    await page.getByTestId('tour-next-btn').click();
    await page.getByTestId('tour-finish-btn').click();
    await expect(page.getByTestId('onboarding-tour')).toBeHidden();

    // Restore LTR English Light
    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('open-preferences-btn').click();
    await page.getByTestId('pref-theme-light').click();
    await page.getByTestId('language-select').selectOption('en');
    await page.keyboard.press('Escape');

    // Verify top-right GitHub Star repository link
    await expect(page.getByTestId('top-github-star-btn')).toHaveAttribute(
      'href',
      'https://github.com/iamisharyan/sketchy',
    );

    expect(errors).toEqual([]);
  });

  test('renders 10,000 elements and measures smooth pan, zoom, and eraser FPS', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/');
    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible();
    await page.getByTestId('splash-screen').waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined);

    // Inject 10,000 rough=0 rectangles into active page cleanly via exposed scene store
    const inserted = await page.evaluate(() => {
      const w = window as unknown as DebugWin;
      const scene = w.__SKETCHFORGE__!.getSceneStore.getState();
      const pageId = scene.getActivePage().id;
      const els = [];
      for (let i = 0; i < 10_000; i++) {
        const col = i % 100;
        const row = Math.floor(i / 100);
        els.push({
          id: `bench_${i}`,
          type: 'rectangle',
          pageId,
          x: col * 140,
          y: row * 100,
          width: 110,
          height: 70,
          angle: 0,
          strokeColor: '#1e293b',
          fillColor: i % 2 === 0 ? '#e0e7ff' : '#dcfce7',
          fillStyle: 'solid',
          strokeWidth: 1.5,
          strokeStyle: 'solid',
          roughness: 0,
          seed: i + 1,
          opacity: 100,
          cornerRadius: 4,
          locked: false,
          visible: true,
          groupIds: [],
          version: 1,
          versionNonce: i + 1,
          updatedAt: 1,
          isDeleted: false,
        });
      }
      scene.addElements(els, 'Benchmark 10k Elements', false, false);
      return scene.getActivePage().elementOrder.length;
    });
    expect(inserted).toBe(10_000);
    // Let initial 10k IndexedDB snapshot settle before measuring steady-state pan/zoom FPS
    await page.waitForTimeout(700);

    // Measure RAF pan frames (30 frames)
    const panResult = await page.evaluate(
      () =>
        new Promise<{ avgMs: number; fps: number }>((resolve) => {
          const w = window as unknown as DebugWin;
          const scene = w.__SKETCHFORGE__!.getSceneStore.getState();
          let step = 0;
          const times: number[] = [];
          let last = performance.now();
          const tick = () => {
            const now = performance.now();
            if (step > 0) times.push(now - last);
            last = now;
            if (step >= 30) {
              const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
              resolve({ avgMs, fps: Math.round(1000 / Math.max(1, avgMs)) });
              return;
            }
            scene.setViewport({ x: -step * 35, y: -step * 25, zoom: 1 });
            step++;
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
    );

    // Measure RAF zoom frames (25 frames)
    const zoomResult = await page.evaluate(
      () =>
        new Promise<{ avgMs: number; fps: number }>((resolve) => {
          const w = window as unknown as DebugWin;
          const scene = w.__SKETCHFORGE__!.getSceneStore.getState();
          let step = 0;
          const times: number[] = [];
          let last = performance.now();
          const tick = () => {
            const now = performance.now();
            if (step > 0) times.push(now - last);
            last = now;
            if (step >= 25) {
              const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
              resolve({ avgMs, fps: Math.round(1000 / Math.max(1, avgMs)) });
              return;
            }
            scene.setViewport({ x: -200, y: -200, zoom: 0.4 + step * 0.04 });
            step++;
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
    );

    // Measure Eraser sweep smoothness across 10k elements (sweep across exposed canvas right of StylePanel)
    await page.evaluate(() => {
      const w = window as unknown as DebugWin;
      w.__SKETCHFORGE__!.getSceneStore.getState().setViewport({ x: 80, y: 80, zoom: 1 }, true);
    });
    const canvas = page.getByTestId('whiteboard-canvas');
    const box = (await canvas.boundingBox())!;
    await page.getByTestId('tool-eraser').click();
    const eraserStart = Date.now();
    await page.mouse.move(box.x + 380, box.y + 120);
    await page.mouse.down();
    for (let i = 1; i <= 15; i++) {
      await page.mouse.move(box.x + 380 + i * 32, box.y + 120 + (i % 3) * 18);
    }
    await page.mouse.up();
    const eraserDurationMs = Date.now() - eraserStart;

    const afterCount = await page.evaluate(() => {
      const w = window as unknown as DebugWin;
      return w.__SKETCHFORGE__!.getSceneStore.getState().getActivePage().elementOrder.length;
    });
    expect(afterCount).toBeLessThan(10_000);

    const engineMetrics = await page.evaluate(() => {
      const w = window as unknown as DebugWin;
      return w.__SKETCHFORGE__!.getMetrics();
    });

    console.info(
      JSON.stringify({
        browserBenchmark: '10k-elements-chromium',
        panFps: panResult.fps,
        panAvgFrameMs: Number(panResult.avgMs.toFixed(2)),
        zoomFps: zoomResult.fps,
        zoomAvgFrameMs: Number(zoomResult.avgMs.toFixed(2)),
        eraserSweepMs: eraserDurationMs,
        erasedCount: 10_000 - afterCount,
        engineMetrics,
      }),
    );

    expect(panResult.fps).toBeGreaterThanOrEqual(20);
    expect(zoomResult.fps).toBeGreaterThanOrEqual(20);
    expect(errors).toEqual([]);
  });
});
