import { expect, test, type Page } from '@playwright/test';
import { dragPiece, openFresh, settleScreen, startTwoPlayers, waitForPlies } from './helpers';

async function startBotGame(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Play the bot/ }).click();
  // The first time, the app asks how much the player knows.
  const learning = page.getByRole('button', { name: "I'm learning" });
  const start = page.getByRole('button', { name: /^Start/ });
  await expect(learning.or(start)).toBeVisible();
  if (await learning.isVisible()) await learning.click();
  await start.click();
  await settleScreen(page);
}

const selected = (page: Page) =>
  page.evaluate(
    () => (window.__xakolimpo as unknown as { highlights: { selected: string | null } }).highlights.selected,
  );

test('against the bot the board is in perspective and takes taps and drags', async ({ page }) => {
  await openFresh(page);
  await startBotGame(page);
  await expect(page.locator('.frame.persp')).toHaveCount(1);

  // A tap on the pawn's helmet, which stands over the empty square behind it, picks the pawn.
  const art = await page.locator('.piece[data-on="d2"] svg').boundingBox();
  if (!art) throw new Error('No pawn on d2');
  await page.mouse.click(art.x + art.width / 2, art.y + art.height * 0.3);
  expect(await selected(page)).toBe('d2');
  await page.locator('[data-square="d4"]').click();
  await waitForPlies(page, 2);

  await dragPiece(page, 'g1', 'f3');
  await waitForPlies(page, 4);
  await expect(page.getByRole('button', { name: 'f3, White’s Knight' })).toBeVisible();
});

test('the view can be switched from the game menu and is remembered', async ({ page }) => {
  await openFresh(page);
  await startBotGame(page);
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: /^View: perspective/ }).click();
  await expect(page.locator('.frame.persp')).toHaveCount(0);
  // A new game after a reload keeps the choice.
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__xakolimpo));
  if (await page.getByRole('button', { name: /^Play the bot/ }).isVisible()) await startBotGame(page);
  await settleScreen(page);
  await expect(page.locator('.frame')).toHaveCount(1);
  await expect(page.locator('.frame.persp')).toHaveCount(0);
});

test('two players at one table always see the board from above', async ({ page }) => {
  await openFresh(page);
  await startTwoPlayers(page);
  await settleScreen(page);
  await expect(page.locator('.frame')).toHaveCount(1);
  await expect(page.locator('.frame.persp')).toHaveCount(0);
});

test('a tilted board waits out the slide between screens and then shows', async ({ page }) => {
  await openFresh(page);
  await startBotGame(page);
  await expect(page.locator('.stage.tilted')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => ({
        sliding: 'sliding' in document.documentElement.dataset,
        opacity: getComputedStyle(document.querySelector('.stage')!).opacity,
      })),
    )
    .toEqual({ sliding: false, opacity: '1' });
});
