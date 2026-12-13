import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openFresh, playMove, settleScreen, startTwoPlayers } from './helpers';

// Reduced motion: nothing fades in while axe reads colours (toasts and dialogs appear at any time).
test.use({ locale: 'en-US', reducedMotion: 'reduce' });

/** WCAG 2.1 A and AA checks on whatever is on screen. */
async function audit(page: Page, where: string): Promise<void> {
  // Fading dialogs would read as low contrast: wait until everything has settled. Dialogs open
  // in the task after the tap (Modal.svelte), so let that happen before looking for animations.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const summary = violations.map(
    (v) => `${where}: ${v.id} (${v.impact}) ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
  expect(summary).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`screens and dialogs pass an accessibility audit (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openFresh(page);
    // Follow the emulated system, not the hour the tests happen to run at.
    await page.evaluate(() =>
      (window.__xakolimpo as unknown as { updateSettings(p: object): void }).updateSettings({
        theme: 'auto',
      }),
    );
    await audit(page, 'menu');

    await page.getByRole('button', { name: 'Play the bot' }).click();
    await expect(page.getByRole('button', { name: "I'm learning" })).toBeVisible();
    await audit(page, 'onboarding');
    await page.getByRole('button', { name: "I'm learning" }).click();
    await audit(page, 'ladder');

    await page.getByRole('button', { name: /^Clock/ }).click();
    await audit(page, 'clock');
    await page.getByRole('button', { name: 'Done' }).click();

    await page.getByRole('button', { name: 'Back' }).click();
    await page.getByRole('button', { name: /^Two players On this device/ }).click();
    await audit(page, 'two players');
    await page.getByRole('button', { name: /^On this device Taking turns/ }).click();
    await expect(page.getByRole('button', { name: 'Start the game' })).toBeVisible();
    await page.getByRole('dialog').getByText('1+0', { exact: true }).click();
    await expect(page.getByRole('radio', { name: 'Bullet 1+0' })).toBeChecked();
    await audit(page, 'two-player start');
    await page.getByRole('button', { name: 'Start the game' }).click();
    await settleScreen(page);
    await playMove(page, 'e2', 'e4');
    await playMove(page, 'e7', 'e5');
    await audit(page, 'game with clocks');

    await page.getByRole('button', { name: 'White’s menu' }).click();
    await audit(page, 'game menu');
    await page.getByRole('button', { name: 'Settings' }).click();
    await audit(page, 'settings');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'White’s menu' }).click();
    await page.getByRole('button', { name: /Resign/ }).click();
    await page.getByRole('button', { name: 'Resign', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Black wins' })).toBeVisible();
    await audit(page, 'game over');

    await page.getByRole('button', { name: 'Review the game' }).click();
    await expect(page.getByRole('heading', { name: 'Review' })).toBeVisible();
    await audit(page, 'review');
    await page.getByRole('button', { name: 'Back' }).click();
    // On iOS, back on the menu after the first finished game, the one-time suggestion to install.
    const later = page.getByRole('button', { name: 'Not now' });
    if (await later.isVisible()) {
      await audit(page, 'install suggestion');
      await later.click();
    }
    await page.getByRole('button', { name: /^Games/ }).click();
    await expect(page.getByRole('heading', { name: 'Games' })).toBeVisible();
    await audit(page, 'games');
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await audit(page, 'games selection');
  });
}

test('every piece style passes on the board, light and dark', async ({ page }) => {
  await openFresh(page);
  await startTwoPlayers(page);
  await settleScreen(page);
  await playMove(page, 'e2', 'e4');
  for (const theme of ['light', 'dark'] as const) {
    for (const pieceStyle of ['marble', 'pottery', 'lapis', 'kids'] as const) {
      await page.evaluate(
        (patch) =>
          (window.__xakolimpo as unknown as { updateSettings(p: object): void }).updateSettings(patch),
        { theme, pieceStyle },
      );
      await audit(page, `${pieceStyle} ${theme}`);
    }
  }
});

test('with the text at 200 % on a narrow phone, the game still fits the screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openFresh(page);
  await page.getByRole('button', { name: /^Play the bot/ }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await page.getByRole('button', { name: /^Start game/ }).click();
  await settleScreen(page);
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  // The four buttons under the board used to widen the screen: the h file and Menu fell off it.
  const h1 = await page.locator('[data-square="h1"]').boundingBox();
  const menu = await page.getByRole('button', { name: 'Menu', exact: true }).boundingBox();
  expect((h1?.x ?? Infinity) + (h1?.width ?? 0)).toBeLessThanOrEqual(360);
  expect((menu?.x ?? Infinity) + (menu?.width ?? 0)).toBeLessThanOrEqual(360);
});
