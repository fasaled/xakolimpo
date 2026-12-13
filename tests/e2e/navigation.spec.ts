import { expect, test } from '@playwright/test';
import { openFresh, playFoolsMate, playMove, plies, reloadApp, startTwoPlayers } from './helpers';

test.use({ locale: 'en-US' });

const menu = (page: import('@playwright/test').Page) => page.getByRole('button', { name: /^Play the bot/ });

test('each screen has its address, and the back and forward buttons walk them', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: /^Games/ }).click();
  await expect(page.getByRole('heading', { name: 'Games' })).toBeVisible();
  await expect(page).toHaveURL(/\/games\/$/);

  await page.goBack();
  await expect(menu(page)).toBeVisible();
  await expect(page).toHaveURL(/\/(\?e2e)?$/);
  await page.goForward();
  await expect(page.getByRole('heading', { name: 'Games' })).toBeVisible();

  // The app's own back button goes back through the history too: forward returns to the screen.
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(menu(page)).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { name: 'Games' })).toBeVisible();
});

test('back at once, mid-slide, shows the screen the address names', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openFresh(page);
  await page.getByRole('button', { name: /^Games/ }).click();
  await page.waitForURL(/\/games\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/(\?e2e)?$/);
  await expect(menu(page)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Games' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('back from a game goes to the menu, where the game waits to be continued', async ({ page }) => {
  await openFresh(page);
  await startTwoPlayers(page);
  await expect(page).toHaveURL(/\/play\/$/);
  await playMove(page, 'e2', 'e4');

  // The game replaced the screens that set it up: one step back is the menu.
  await page.goBack();
  await expect(page.getByRole('button', { name: /^Continue game/ })).toBeVisible();
  await page.getByRole('button', { name: /^Continue game/ }).click();
  await expect(page).toHaveURL(/\/play\/$/);
  expect(await plies(page)).toBe(1);
});

test('an address opens its screen; one the app lacks, or a game not there, opens the menu', async ({
  page,
}) => {
  await openFresh(page);
  await page.goto('./games/');
  await expect(page.getByRole('heading', { name: 'Games' })).toBeVisible();

  await page.goto('./nowhere/');
  await expect(menu(page)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('./play/');
  await expect(menu(page)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('a review keeps its address: reloaded, it shows the same game', async ({ page }) => {
  await openFresh(page);
  await playFoolsMate(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Review the game' }).click();
  await expect(page).toHaveURL(/\/games\/review\/\?game=/);
  const address = page.url();

  await reloadApp(page);
  expect(page.url()).toBe(address);
  await expect(page.getByText('Two players · Black wins')).toBeVisible();

  // The finished game was replaced by its review: back is the menu.
  await page.goBack();
  await expect(menu(page)).toBeVisible();
});
