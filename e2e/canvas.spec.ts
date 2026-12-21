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
      } else if (['pen', 'highlighter', 'laser'].includes(toolId)) {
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
    await drawShapeTool('pen', -220, 140, -100, 190);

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
    await page.waitForTimeout(300);

    const restoredPageCount = await page.evaluate(
      () => (window as unknown as SketchForgeDebugWindow).__SKETCHFORGE__!.getSceneStore.getState().document.pages.length,
    );
    expect(restoredPageCount).toBe(2);

    await page.screenshot({ path: 'docs/screenshots/m1-core-canvas.png' });

    // Eraser tool removes an element
    await page.getByTestId('tool-eraser').click();
    await page.mouse.move(cx - 230, cy + 130);
    await page.mouse.down();
    await page.mouse.move(cx - 90, cy + 200, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const countAfterErase = await page.evaluate(() => {
      const s = (window as unknown as SketchForgeDebugWindow).__SKETCHFORGE__!.getSceneStore.getState();
      return s.getActivePage().elementOrder.length;
    });
    expect(countAfterErase).toBeLessThan(10);

    expect(errors).toEqual([]);
  });
});
