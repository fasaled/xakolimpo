import { expect, test } from '@playwright/test';

test.use({ locale: 'en-US' });
import { openFresh, playMove, plies, tapSquare, waitForPlies } from './helpers';

test('plays a game against the bot and keeps it after a reload', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: 'Play the bot' }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await expect(page.getByRole('button', { name: /Start game/ })).toContainText('≈ 600');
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
  await page.getByRole('button', { name: 'Moves' }).click();
  await expect(page.getByRole('dialog')).toContainText('e4');
  await expect(page.getByRole('dialog')).toContainText('e5');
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
