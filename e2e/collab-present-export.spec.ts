import { expect, test } from '@playwright/test';
import { createCollabServer } from '../server/index';

interface DebugWin {
  __SKETCHFORGE__?: {
    getSceneStore: {
      getState: () => {
        getActivePage: () => { elementOrder: string[] };
        document: { snapshots: { name: string }[]; comments: { id: string }[] };
      };
    };
  };
}

test.describe('Milestone 4: Collab, Presentation & Export', () => {
  test('exports PNG/SVG/PDF/Markdown, runs multi-slide presentation, and syncs live between two browser tabs', async ({
    browser,
  }) => {
    const collabServer = createCollabServer(0);
    const port = await collabServer.listen();
    const wsUrl = `ws://127.0.0.1:${port}`;

    const context = await browser.newContext();
    const page1 = await context.newPage();
    const page2 = await context.newPage();
    const errors: string[] = [];
    page1.on('pageerror', (e) => errors.push(e.message));
    page2.on('pageerror', (e) => errors.push(e.message));

    try {
      await page1.goto('/');
      await expect(page1.getByTestId('whiteboard-canvas')).toBeVisible();

      const canvas1 = page1.getByTestId('whiteboard-canvas');
      const box = await canvas1.boundingBox();
      const cx = box!.x + box!.width / 2;
      const cy = box!.y + box!.height / 2;

      // 1. Draw two Frames for multi-slide Presentation Mode + a shape inside Frame 1
      await page1.getByTestId('tool-frame').click();
      await page1.mouse.move(cx - 260, cy - 140);
      await page1.mouse.down();
      await page1.mouse.move(cx - 40, cy + 40, { steps: 4 });
      await page1.mouse.up();

      await page1.getByTestId('tool-frame').click();
      await page1.mouse.move(cx + 40, cy - 140);
      await page1.mouse.down();
      await page1.mouse.move(cx + 260, cy + 40, { steps: 4 });
      await page1.mouse.up();

      await page1.getByTestId('shapes-flyout-trigger').click();
      await page1.getByTestId('tool-rectangle').click();
      await page1.mouse.move(cx - 220, cy - 80);
      await page1.mouse.down();
      await page1.mouse.move(cx - 80, cy, { steps: 4 });
      await page1.mouse.up();

      // 2. Named Version Snapshot & Comments
      await page1.getByTestId('more-menu-trigger').click();
      await page1.getByTestId('toggle-snapshots-panel').click();
      await page1.getByTestId('snapshot-name-input').fill('v1-frames');
      await page1.getByTestId('save-snapshot-btn').click();
      await page1.getByTestId('more-menu-trigger').click();
      await page1.getByTestId('toggle-snapshots-panel').click();

      await page1.getByTestId('toggle-comments-panel').click();
      await page1.getByTestId('new-comment-input').fill('Looks crisp @Peer!');
      await page1.getByTestId('submit-comment-btn').click();
      await page1.getByTestId('toggle-comments-panel').click();

      // 3. Export Modal -> PNG, SVG, PDF, Markdown downloads
      await page1.getByTestId('open-export-btn').click();
      await expect(page1.getByTestId('export-modal')).toBeVisible();

      const [pngDl] = await Promise.all([
        page1.waitForEvent('download'),
        page1.getByTestId('export-png-btn').click(),
      ]);
      expect(pngDl.suggestedFilename()).toContain('.png');

      const [svgDl] = await Promise.all([
        page1.waitForEvent('download'),
        page1.getByTestId('export-svg-btn').click(),
      ]);
      expect(svgDl.suggestedFilename()).toContain('.svg');

      const [pdfDl] = await Promise.all([
        page1.waitForEvent('download'),
        page1.getByTestId('export-pdf-btn').click(),
      ]);
      expect(pdfDl.suggestedFilename()).toContain('.pdf');

      const [mdDl] = await Promise.all([
        page1.waitForEvent('download'),
        page1.getByTestId('export-md-btn').click(),
      ]);
      expect(mdDl.suggestedFilename()).toContain('.md');

      await page1.keyboard.press('Escape');

      // 4. Presentation Mode (2 slides, navigate next, toggle spotlight & notes, exit)
      await page1.getByTestId('start-present-btn').click();
      await expect(page1.getByTestId('presentation-controls')).toBeVisible();
      await expect(page1.getByTestId('presentation-controls')).toContainText('1 / 2');
      await page1.getByTestId('present-next-btn').click();
      await expect(page1.getByTestId('presentation-controls')).toContainText('2 / 2');
      await page1.getByTestId('present-spotlight-btn').click();
      await expect(page1.getByTestId('presentation-spotlight')).toBeVisible();
      await page1.getByTestId('present-notes-btn').click();
      await expect(page1.getByTestId('presenter-view')).toBeVisible();
      await page1.screenshot({ path: 'docs/screenshots/m4-presentation.png' });
      await page1.getByTestId('present-exit-btn').click();
      await expect(page1.getByTestId('presentation-controls')).not.toBeVisible();

      // 5. Two-tab Live Collaboration via Yjs + Node WS Server (with E2EE!)
      await page1.getByTestId('open-share-btn').click();
      await expect(page1.getByTestId('share-modal')).toBeVisible();
      // Set ephemeral WS port in server URL input
      await page1.getByLabel('Collab Server WS').fill(wsUrl);
      await page1.getByTestId('collab-name-input').fill('Alice');
      await page1.getByTestId('start-collab-btn').click();
      await expect(page1.getByTestId('copy-collab-link-btn')).toBeVisible({ timeout: 8000 });

      const inviteUrl = await page1.evaluate(() => {
        const collab = (window as unknown as {
          __SKETCHFORGE__?: unknown;
        }) && undefined;
        void collab;
        return null;
      });
      void inviteUrl;

      // Read roomId and e2eeKey cleanly from page1 URL / clipboard or ShareModal text
      const roomText = await page1.getByTestId('share-modal').innerText();
      const roomMatch = roomText.match(/Room:\s*(sf-[a-z0-9-]+)/i);
      expect(roomMatch).not.toBeNull();
      const roomId = roomMatch![1];

      // Grant clipboard or copy directly via button -> read from ShareModal E2EE key via evaluate
      await page1.keyboard.press('Escape');

      // Join same room from page2 (without E2EE key first if we turn off E2EE, or let's pass E2EE key from page1)
      // Wait: let's test E2EE link directly via clipboard or start a room with E2EE off/on!
      // Actually let's grant clipboard-read/write permissions on context so Copy Room Link works end-to-end!
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await page1.getByTestId('open-share-btn').click();
      await page1.getByTestId('copy-collab-link-btn').click();
      const copiedLink = await page1.evaluate(() => navigator.clipboard.readText());
      expect(copiedLink).toContain(`room=${roomId}`);
      expect(copiedLink).toContain('#key=');
      await page1.keyboard.press('Escape');

      await page2.goto(copiedLink);
      await expect(page2.getByTestId('whiteboard-canvas')).toBeVisible();

      // Wait for Yjs sync between Alice (page1) and Peer (page2)
      await page2.waitForFunction(
        () =>
          ((window as unknown as DebugWin).__SKETCHFORGE__?.getSceneStore
            .getState()
            .getActivePage().elementOrder.length ?? 0) >= 3,
        undefined,
        { timeout: 10000 },
      );

      // Draw a new circle on page2 -> verifies real-time sync back to page1!
      const b2 = await page2.getByTestId('whiteboard-canvas').boundingBox();
      await page2.getByTestId('shapes-flyout-trigger').click();
      await page2.getByTestId('tool-ellipse').click();
      await page2.mouse.move(b2!.x + 420, b2!.y + 320);
      await page2.mouse.down();
      await page2.mouse.move(b2!.x + 520, b2!.y + 420, { steps: 4 });
      await page2.mouse.up();

      await page1.waitForFunction(
        () =>
          ((window as unknown as DebugWin).__SKETCHFORGE__?.getSceneStore
            .getState()
            .getActivePage().elementOrder.length ?? 0) >= 4,
        undefined,
        { timeout: 10000 },
      );

      const p1Count = await page1.evaluate(
        () =>
          (window as unknown as DebugWin).__SKETCHFORGE__!.getSceneStore
            .getState()
            .getActivePage().elementOrder.length,
      );
      expect(p1Count).toBeGreaterThanOrEqual(4);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
      await collabServer.close();
    }
  });
});
