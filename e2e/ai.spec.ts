import { expect, test } from '@playwright/test';

interface DebugWin {
  __SKETCHFORGE__?: {
    getSceneStore: {
      getState: () => {
        getActivePage: () => {
          elements: Record<string, { type: string }>;
          elementOrder: string[];
        };
      };
    };
  };
}

test.describe('Milestone 3: BYOK AI Features', () => {
  test('configures BYOK key locally, previews Text-to-Diagram with Reject/Accept, and runs Sketch-to-Clean', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.route('**/generativelanguage.googleapis.com/**', async (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.includes('flash-image') || reqUrl.includes('exp-image-generation')) {
        // 1x1 valid transparent PNG base64
        const tinyPng =
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    { inlineData: { mimeType: 'image/png', data: tinyPng } },
                  ],
                },
              },
            ],
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      message: 'Generated a 3-step payment microservice architecture.',
                      diagram: {
                        layout: 'flowchart',
                        nodes: [
                          { key: 'web', label: 'Checkout UI', type: 'rounded-rectangle' },
                          { key: 'api', label: 'Payments API', type: 'rectangle' },
                          { key: 'db', label: 'Ledger DB', type: 'ellipse' },
                        ],
                        edges: [
                          { from: 'web', to: 'api', label: 'Pay' },
                          { from: 'api', to: 'db', label: 'Commit' },
                        ],
                      },
                    }),
                  },
                ],
              },
            },
          ],
        }),
      });
    });

    await page.goto('/');
    await expect(page.getByTestId('whiteboard-canvas')).toBeVisible();

    // Open AI Panel & BYOK Settings from Dock (verify Pollinations AI option + Gemini)
    await page.getByTestId('dock-ai-btn').click();
    await expect(page.getByTestId('ai-panel')).toBeVisible();
    await page.getByTestId('open-ai-settings-btn').click();
    await expect(page.getByTestId('ai-settings-modal')).toBeVisible();
    await page.getByTestId('ai-provider-pollinations').click();
    await page.getByTestId('ai-key-input').fill('pk_test_pollinations_key');
    await page.getByTestId('ai-provider-gemini').click();
    await page.getByTestId('ai-key-input').fill('test-byok-key-local-only');
    await page.getByRole('button', { name: 'Save' }).click();

    // 1. Text to diagram -> Preview -> Reject first
    await page.getByTestId('ai-prompt-input').fill('Create a checkout payment flow');
    await page.getByTestId('ai-send-btn').click();
    await expect(page.getByTestId('ai-proposal-preview')).toBeVisible();

    const countBeforeAccept = await page.evaluate(
      () => (window as unknown as DebugWin).__SKETCHFORGE__!.getSceneStore.getState().getActivePage().elementOrder.length,
    );
    expect(countBeforeAccept).toBe(0);

    await page.screenshot({ path: 'docs/screenshots/m3-ai-preview.png' });

    await page.getByTestId('ai-reject-btn').click();
    await expect(page.getByTestId('ai-proposal-preview')).not.toBeVisible();

    // 2. Text to diagram -> Preview -> Accept
    await page.getByTestId('ai-prompt-input').fill('Create a checkout payment flow');
    await page.getByTestId('ai-send-btn').click();
    await expect(page.getByTestId('ai-proposal-preview')).toBeVisible();
    await page.getByTestId('ai-accept-btn').click();

    const countAfterAccept = await page.evaluate(
      () => (window as unknown as DebugWin).__SKETCHFORGE__!.getSceneStore.getState().getActivePage().elementOrder.length,
    );
    expect(countAfterAccept).toBe(5); // 3 shapes + 2 connectors

    // 3. Draw rough square with pen and run Sketch -> Clean
    const canvas = page.getByTestId('whiteboard-canvas');
    const box = await canvas.boundingBox();
    const cx = box!.x + 360;
    const cy = box!.y + 420;
    await page.getByTestId('draw-flyout-trigger').click();
    await page.getByTestId('tool-pen').click();
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 100, cy, { steps: 4 });
    await page.mouse.move(cx + 100, cy + 80, { steps: 4 });
    await page.mouse.move(cx, cy + 80, { steps: 4 });
    await page.mouse.move(cx + 2, cy + 2, { steps: 4 });
    await page.mouse.up();

    await page.getByTestId('ai-sketch-clean-btn').click();
    await expect(page.getByTestId('ai-proposal-preview')).toBeVisible();
    await page.getByTestId('ai-accept-btn').click();

    const typesAfterClean = await page.evaluate(() => {
      const pg = (window as unknown as DebugWin).__SKETCHFORGE__!.getSceneStore.getState().getActivePage();
      return Object.values(pg.elements).map((e) => e.type);
    });
    expect(typesAfterClean).not.toContain('freehand');

    // 4. Gemini Image Generation onto Board
    await page.getByTestId('ai-generate-image-btn').click();
    await page.getByTestId('ai-prompt-input').fill('Isometric cloud diagram icon');
    await page.getByTestId('ai-send-btn').click();
    await expect(page.getByTestId('ai-proposal-preview')).toBeVisible();
    await page.getByTestId('ai-accept-btn').click();

    const typesAfterImg = await page.evaluate(() => {
      const pg = (window as unknown as DebugWin).__SKETCHFORGE__!.getSceneStore.getState().getActivePage();
      return Object.values(pg.elements).map((e) => e.type);
    });
    expect(typesAfterImg).toContain('image');

    expect(errors).toEqual([]);
  });
});
