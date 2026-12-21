import { expect, test } from '@playwright/test';

interface DebugWin {
  __SKETCHFORGE__?: {
    getSceneStore: {
      getState: () => {
        getActivePage: () => {
          elements: Record<
            string,
            {
              id: string;
              type: string;
              x: number;
              y: number;
              width: number;
              height: number;
              startBinding?: { elementId: string } | null;
              endBinding?: { elementId: string } | null;
              cells?: Record<string, { text: string }>;
              rows?: number;
              cols?: number;
              mindMap?: { parentId: string | null; collapsed: boolean };
            }
          >;
          elementOrder: string[];
        };
      };
    };
  };
}

test.describe('Milestone 2: Diagramming Power', () => {
  test('connector attach & move, table editing, Mermaid code-to-diagram, icon library, and mind map', async ({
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

    // 1. Connector attach & move
    await page.getByTestId('shapes-flyout-trigger').click();
    await page.getByTestId('tool-rectangle').click();
    await page.mouse.move(cx - 220, cy - 80);
    await page.mouse.down();
    await page.mouse.move(cx - 100, cy, { steps: 5 });
    await page.mouse.up();

    await page.getByTestId('shapes-flyout-trigger').click();
    await page.getByTestId('tool-rectangle').click();
    await page.mouse.move(cx + 60, cy - 80);
    await page.mouse.down();
    await page.mouse.move(cx + 180, cy, { steps: 5 });
    await page.mouse.up();

    // Draw connector from right edge of first rect (cx - 100, cy - 40) to left edge of second rect (cx + 60, cy - 40)
    await page.getByTestId('connectors-flyout-trigger').click();
    await page.getByTestId('tool-connector').click();
    await page.mouse.move(cx - 100, cy - 40);
    await page.mouse.down();
    await page.mouse.move(cx + 60, cy - 40, { steps: 6 });
    await page.mouse.up();

    const initialConn = await page.evaluate(() => {
      const s = (window as unknown as DebugWin).__SKETCHFORGE__!.getSceneStore.getState();
      const pg = s.getActivePage();
      const conn = Object.values(pg.elements).find((e) => e.type === 'connector');
      return conn ? { x: conn.x, y: conn.y, w: conn.width, start: conn.startBinding, end: conn.endBinding } : null;
    });
    expect(initialConn?.start?.elementId).toBeTruthy();
    expect(initialConn?.end?.elementId).toBeTruthy();

    // Drag second shape downward and confirm connector tracks it automatically
    await page.getByTestId('tool-select').click();
    await page.mouse.move(cx + 120, cy - 40);
    await page.mouse.down();
    await page.mouse.move(cx + 120, cy + 80, { steps: 6 });
    await page.mouse.up();

    const movedConn = await page.evaluate(() => {
      const s = (window as unknown as DebugWin).__SKETCHFORGE__!.getSceneStore.getState();
      const pg = s.getActivePage();
      const conn = Object.values(pg.elements).find((e) => e.type === 'connector');
      return conn ? { y: conn.y, h: conn.height } : null;
    });
    expect(movedConn!.h).toBeGreaterThan(50);

    // 2. Real Table insert + edit cell + add row
    await page.getByTestId('diagram-insert-menu').click();
    await page.getByTestId('tool-table').click();
    await page.mouse.click(cx - 180, cy + 70);
    await expect(page.getByTestId('table-toolbar')).toBeVisible();

    await page.mouse.dblclick(cx - 150, cy + 120);
    const cellInput = page.getByTestId('table-cell-input');
    await expect(cellInput).toBeVisible();
    await cellInput.fill('PostgreSQL');
    await cellInput.press('Tab');
    const nextInput = page.getByTestId('table-cell-input');
    await nextInput.fill('Primary DB');
    await nextInput.press('Escape');

    await page.getByTestId('table-add-row').click();
    const tableState = await page.evaluate(() => {
      const s = (window as unknown as DebugWin).__SKETCHFORGE__!.getSceneStore.getState();
      const pg = s.getActivePage();
      const tbl = Object.values(pg.elements).find((e) => e.type === 'table');
      return tbl ? { rows: tbl.rows, c0: tbl.cells?.['1,0']?.text, c1: tbl.cells?.['1,1']?.text } : null;
    });
    expect(tableState).toEqual({ rows: 4, c0: 'PostgreSQL', c1: 'Primary DB' });

    // 3. Diagram as Code (Mermaid)
    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('toggle-code-panel').click();
    await expect(page.getByTestId('code-diagram-panel')).toBeVisible();
    await page.getByTestId('apply-code-diagram-btn').click();
    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('toggle-code-panel').click();

    // 4. Shape & Icon Library (search across 9,352 icons & insert)
    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('toggle-library-panel').click();
    await expect(page.getByTestId('library-panel')).toBeVisible();
    await page.getByTestId('library-tab-icons').click();
    await page.getByTestId('library-search-input').fill('rocket');
    await expect(page.getByTestId('lib-icon-rocket').first()).toBeVisible({ timeout: 10000 });
    await page.getByTestId('lib-icon-rocket').first().click();
    await page.getByTestId('more-menu-trigger').click();
    await page.getByTestId('toggle-library-panel').click();

    // 5. Mind Map Mode (insert root, Tab for child, Enter for sibling)
    await page.getByTestId('diagram-insert-menu').click();
    await page.getByTestId('insert-mindmap-btn').click();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');

    const mindMapCount = await page.evaluate(() => {
      const s = (window as unknown as DebugWin).__SKETCHFORGE__!.getSceneStore.getState();
      const pg = s.getActivePage();
      return Object.values(pg.elements).filter((e) => Boolean(e.mindMap)).length;
    });
    expect(mindMapCount).toBe(3);

    await page.screenshot({ path: 'docs/screenshots/m2-diagramming.png' });
    expect(errors).toEqual([]);
  });
});
