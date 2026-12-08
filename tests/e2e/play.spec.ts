import { expect, test } from '@playwright/test';

test.use({ locale: 'en-US' });
import { dragPiece, openFresh, playMove, plies, tapSquare, waitForPlies } from './helpers';

test('plays a game against the bot and keeps it after a reload', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: 'Play the bot' }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await expect(page.getByRole('button', { name: /Start game/ })).toContainText('≈ 700');
  await page.getByRole('radio', { name: /White/ }).check({ force: true });
  await page.getByRole('button', { name: /Start game/ }).click();

  await expect(page.getByText('Your move')).toBeVisible();
  await playMove(page, 'e2', 'e4');
  await waitForPlies(page, 2);
  await expect(page.getByText('Your move')).toBeVisible();

  await page.reload();
  await page.waitForFunction(() => Boolean(window.__xakolimpo));
  await page.getByRole('button', { name: 'Continue game' }).click();
  expect(await plies(page)).toBe(2);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => plies(page)).toBe(0);
});

test('two players on one device, with an illegal tap ignored', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: /Two players/ }).click();
  await tapSquare(page, 'e2');
  await tapSquare(page, 'e5'); // not a legal target: the selection is dropped
  expect(await plies(page)).toBe(0);
  await tapSquare(page, 'e2');
  await tapSquare(page, 'e4');
  await waitForPlies(page, 1);
  await playMove(page, 'e7', 'e5');
  await page.getByRole('button', { name: 'White’s menu' }).click();
  await page.getByRole('button', { name: 'Moves' }).click();
  const moves = page.getByRole('dialog', { name: 'Moves' });
  await expect(moves).toContainText('e4');
  await expect(moves).toContainText('e5');
});

test('drags a piece with the finger and captures', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: /Two players/ }).click();
  await dragPiece(page, 'e2', 'e4');
  await waitForPlies(page, 1);
  await dragPiece(page, 'd7', 'd5', true);
  await waitForPlies(page, 2);
  await dragPiece(page, 'e4', 'd5');
  await waitForPlies(page, 3);
  await expect(page.locator('[data-square="d5"]')).toHaveAccessibleName(/White’s Pawn/);
  // A drop on an illegal square leaves the game as it was.
  await dragPiece(page, 'd8', 'd1', true);
  expect(await plies(page)).toBe(3);
});

test('table mode: each side opens its own menu, facing them', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: /Two players/ }).click();
  await playMove(page, 'e2', 'e4');
  await page.getByRole('button', { name: 'Black’s menu' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveClass(/facing-top/);
  await expect(dialog).toContainText('Takes back e4');
  // Settings, restarting and leaving are only in the phone owner's menu (the bottom one).
  await expect(dialog.getByRole('button', { name: /Settings/ })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: /Restart/ })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: /Back to menu/ })).toHaveCount(0);
  // The board is paused while the menu is open.
  await page.getByRole('button', { name: /Take back the last move/ }).click();
  await expect.poll(() => plies(page)).toBe(0);
  await page.getByRole('button', { name: 'White’s menu' }).click();
  await expect(page.getByRole('dialog')).not.toHaveClass(/facing-top/);
  await expect(page.getByRole('dialog').getByRole('button', { name: /Settings/ })).toBeVisible();
  await page.getByRole('button', { name: /Resign/ }).click();
  await page.getByRole('button', { name: 'Resign', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Black wins' })).toBeVisible();
});

test("fool's mate ends the game with a result dialog", async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: /Two players/ }).click();
  await playMove(page, 'f2', 'f3');
  await playMove(page, 'e7', 'e5');
  await playMove(page, 'g2', 'g4');
  await playMove(page, 'd8', 'h4');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Black wins');
  await expect(dialog).toContainText('Checkmate');
});

test('switches language from settings', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Español').click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
});

test('works offline after the first load', async ({ page, context }) => {
  await openFresh(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Play the bot' }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await page.getByRole('radio', { name: /Black/ }).check({ force: true });
  await page.getByRole('button', { name: /Start game/ }).click();
  // The bot (white) needs the engine wasm, served from the cache.
  await waitForPlies(page, 1);
});

test('the menu links to the source code and to the author, outside the app', async ({ page }) => {
  await openFresh(page);
  const source = page.getByRole('link', { name: 'Source code' });
  await expect(source).toHaveAttribute('href', 'https://github.com/fasaled/xakolimpo');
  await expect(source).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('link', { name: 'fasl.dev' })).toHaveAttribute('href', 'https://fasl.dev');
});
