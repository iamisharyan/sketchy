import { expect, test } from '@playwright/test';

interface SketchForgeDebugWindow {
  __SKETCHFORGE__?: {
    getSceneStore: {
      getState: () => {
        getActivePage: () => { elementOrder: string[] };
        document: { pages: { id: string }[] };
      };
    };
  };
}

test.describe('Milestone 1: Core Canvas', () => {
  test('renders canvas cleanly, draws tools, supports undo/redo, pages, palette, and IndexedDB persistence', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible();
    const splashVisible = await page.getByTestId('splash-screen').isVisible().catch(() => false);
    if (splashVisible) {
      await page.waitForTimeout(450);
      const splashScroll = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        scrollH: document.documentElement.scrollHeight,
        clientH: document.documentElement.clientHeight,
      }));
      expect(splashScroll.scrollW).toBeLessThanOrEqual(splashScroll.clientW);
      expect(splashScroll.scrollH).toBeLessThanOrEqual(splashScroll.clientH);
      await page.screenshot({ path: 'docs/screenshots/m5-splash-screen.png' });
    }

    // Hide & Show left iOS Inspector sidebar
    await expect(page.getByTestId('style-panel')).toBeVisible();
    await page.getByTestId('hide-style-panel-btn').click();
    await expect(page.getByTestId('style-panel')).toBeHidden();
    await page.getByTestId('show-style-panel-btn').click();
    await expect(page.getByTestId('style-panel')).toBeVisible();

    // Top-right Star on GitHub button links to https://github.com/iamisharyan/sketchy
    await expect(page.getByTestId('top-github-star-btn')).toHaveAttribute(
      'href',
      'https://github.com/iamisharyan/sketchy',
    );

    const canvas = page.getByTestId('whiteboard-canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;

    // Draw several Milestone 1 tools via Dock flyouts
    const selectDockTool = async (toolId: string) => {
      if (['rectangle', 'rounded-rectangle', 'ellipse', 'diamond', 'triangle', 'polygon', 'star'].includes(toolId)) {
        await page.getByTestId('shapes-flyout-trigger').click();
      } else if (['arrow', 'line', 'polyline', 'connector'].includes(toolId)) {
        await page.getByTestId('connectors-flyout-trigger').click();
      } else if (['pencil', 'pen', 'highlighter', 'laser'].includes(toolId)) {
        await page.getByTestId('draw-flyout-trigger').click();
      }
      await page.getByTestId(`tool-${toolId}`).click();
    };

    const drawShapeTool = async (
      toolId: string,
      dx1: number,
      dy1: number,
      dx2: number,
      dy2: number,
    ) => {
      await selectDockTool(toolId);
      await page.mouse.move(cx + dx1, cy + dy1);
      await page.mouse.down();
      await page.mouse.move(cx + dx2, cy + dy2, { steps: 6 });
      await page.mouse.up();
    };

    await drawShapeTool('rectangle', -200, -140, -60, -40);
    await drawShapeTool('rounded-rectangle', -30, -140, 110, -40);
    await drawShapeTool('ellipse', 140, -140, 260, -40);
    await drawShapeTool('diamond', -200, 10, -70, 110);
    await drawShapeTool('triangle', -30, 10, 90, 110);
    await drawShapeTool('polygon', 120, 10, 230, 110);
    await drawShapeTool('star', 250, 10, 350, 110);
    await drawShapeTool('arrow', -60, -90, -30, -90);
    // Test Pencil preset + upward stroke preserves exact coordinates (never jumps upward)
    await page.getByTestId('draw-flyout-trigger').click();
    await page.getByTestId('tool-preset-pencil-charcoal').click();
    await page.mouse.move(cx - 220, cy + 190);
    await page.mouse.down();
    await page.mouse.move(cx - 100, cy + 130, { steps: 6 });
    await page.mouse.up();

    const upwardStroke = await page.evaluate(() => {
      const s = (window as unknown as SketchForgeDebugWindow).__SKETCHFORGE__!.getSceneStore.getState();
      const pageData = s.getActivePage() as unknown as {
        elementOrder: string[];
        elements: Record<string, { type: string; y: number; strokePreset?: string; points?: { x: number; y: number }[]; versionNonce: number }>;
      };
      const lastId = pageData.elementOrder[pageData.elementOrder.length - 1];
      return pageData.elements[lastId];
    });
    expect(upwardStroke.type).toBe('freehand');
    expect(upwardStroke.strokePreset).toBe('pencil-charcoal');
    // Minimum Y should match cy + 130 (~490 on 720p), never jumped upward by negative minY
    expect(Math.abs(upwardStroke.y - (cy + 130))).toBeLessThanOrEqual(8);
    expect(Math.min(...(upwardStroke.points?.map((p) => p.y) ?? [0]))).toBeCloseTo(0, 1);

    // Check element count via engine hook
    const countAfterDraw = await page.evaluate(() => {
      const s = (window as unknown as SketchForgeDebugWindow).__SKETCHFORGE__!.getSceneStore.getState();
      return s.getActivePage().elementOrder.length;
    });
    expect(countAfterDraw).toBe(9);

    // Text tool
    await page.getByTestId('tool-text').click();
    await page.mouse.click(cx, cy + 160);
    const editor = page.getByTestId('inline-text-editor');
    await expect(editor).toBeVisible();
    await editor.fill('SketchForge Core');
    await editor.press('Escape');

    const countWithText = await page.evaluate(() => {
      const s = (window as unknown as SketchForgeDebugWindow).__SKETCHFORGE__!.getSceneStore.getState();
      return s.getActivePage().elementOrder.length;
    });
    expect(countWithText).toBe(10);

    // Undo / Redo & History panel
    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('toggle-history-panel').click();
    await expect(page.getByTestId('history-panel')).toBeVisible();
    await page.getByTestId('undo-btn').click();
    const countAfterUndo = await page.evaluate(() => {
      const s = (window as unknown as SketchForgeDebugWindow).__SKETCHFORGE__!.getSceneStore.getState();
      return s.getActivePage().elementOrder.length;
    });
    expect(countAfterUndo).toBe(9);
    await page.getByTestId('redo-btn').click();
    const countAfterRedo = await page.evaluate(() => {
      const s = (window as unknown as SketchForgeDebugWindow).__SKETCHFORGE__!.getSceneStore.getState();
      return s.getActivePage().elementOrder.length;
    });
    expect(countAfterRedo).toBe(10);
    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('toggle-history-panel').click();

    // Command Palette (Ctrl+K)
    await page.keyboard.press('Control+k');
    await expect(page.getByTestId('command-palette')).toBeVisible();
    await page.keyboard.type('Layers');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('layers-panel')).toBeVisible();
    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('toggle-layers-panel').click();

    // Multi-page tabs
    await page.getByTestId('add-page-btn').click();
    const pageCount = await page.evaluate(
      () => (window as unknown as SketchForgeDebugWindow).__SKETCHFORGE__!.getSceneStore.getState().document.pages.length,
    );
    expect(pageCount).toBe(2);

    // Switch back to Page 1 and verify IndexedDB persistence across reload
    await page.getByRole('tab', { name: /Page 1/i }).click();
    await page.waitForTimeout(700); // wait for debounced IndexedDB autosave
    await page.reload();
    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible();
    await page.getByTestId('splash-screen').waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(300);

    const restoredPageCount = await page.evaluate(
      () => (window as unknown as SketchForgeDebugWindow).__SKETCHFORGE__!.getSceneStore.getState().document.pages.length,
    );
    expect(restoredPageCount).toBe(2);

    await page.screenshot({ path: 'docs/screenshots/m1-core-canvas.png' });

    // Eraser tool removes an element
    await page.getByTestId('tool-eraser').click();
    await page.mouse.move(cx - 230, cy + 195);
    await page.mouse.down();
    await page.mouse.move(cx - 90, cy + 125, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const countAfterErase = await page.evaluate(() => {
      const s = (window as unknown as SketchForgeDebugWindow).__SKETCHFORGE__!.getSceneStore.getState();
      return s.getActivePage().elementOrder.length;
    });
    expect(countAfterErase).toBeLessThan(10);

    expect(errors).toEqual([]);
  });

  test('renders clean phone viewport UI without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible();
    const splashVisible = await page.getByTestId('splash-screen').isVisible().catch(() => false);
    if (splashVisible) {
      await page.waitForTimeout(450);
      const splashScroll = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        scrollH: document.documentElement.scrollHeight,
        clientH: document.documentElement.clientHeight,
      }));
      expect(splashScroll.scrollW).toBeLessThanOrEqual(splashScroll.clientW);
      expect(splashScroll.scrollH).toBeLessThanOrEqual(splashScroll.clientH);
      await page.screenshot({ path: 'docs/screenshots/m5-splash-phone.png' });
    }
    await expect(page.getByTestId('tool-dock')).toBeVisible();
    await expect(page.getByTestId('top-github-star-btn')).toBeVisible();
    await page.getByTestId('splash-screen').waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined);

    // Left inspector starts collapsed on phone and can be opened cleanly
    await expect(page.getByTestId('style-panel')).toBeHidden();
    await page.getByTestId('show-style-panel-btn').click();
    await expect(page.getByTestId('style-panel')).toBeVisible();
    await page.getByTestId('hide-style-panel-btn').click();
    await expect(page.getByTestId('style-panel')).toBeHidden();

    // Verify top-right and dock fit inside 390px phone viewport
    const bounds = await page.evaluate(() => {
      const share = document.querySelector('[data-testid="open-share-btn"]')?.getBoundingClientRect();
      const dock = document.querySelector('[data-testid="tool-dock"]')?.getBoundingClientRect();
      return {
        shareRight: share?.right ?? 0,
        dockLeft: dock?.left ?? 0,
        dockRight: dock?.right ?? 0,
        vw: window.innerWidth,
      };
    });
    expect(bounds.shareRight).toBeLessThanOrEqual(bounds.vw);
    expect(bounds.dockLeft).toBeGreaterThanOrEqual(0);
    expect(bounds.dockRight).toBeLessThanOrEqual(bounds.vw);

    await page.screenshot({ path: 'docs/screenshots/m5-mobile-phone.png' });
  });
});
