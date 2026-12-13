import { expect, test, type Page } from '@playwright/test';
import { openFresh, playMove, waitForPlies, reloadApp } from './helpers';

test.use({ locale: 'en-US' });

/** The clock shown in a side's strip. */
function clockOf(page: Page, side: 'White' | 'Black' | 'You') {
  return page.getByRole('region', { name: side }).getByRole('timer');
}

async function startTimedTwoPlayers(page: Page, control: string): Promise<void> {
  await page.getByRole('button', { name: /^Two players On this device/ }).click();
  await page.getByRole('button', { name: /^On this device Taking turns/ }).click();
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
  // The radios are drawn as their labels: tap the label, as a person would.
  await page.getByRole('dialog').getByText(control, { exact: true }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
}

test('the clock starts after both first moves, pauses in the menu and flags at zero', async ({ page }) => {
  await page.clock.install();
  await openFresh(page);
  await startTimedTwoPlayers(page, '1+0');
  await expect(clockOf(page, 'White')).toHaveText('1:00');
  await expect(clockOf(page, 'Black')).toHaveText('1:00');

  // The first move of each side is free.
  await playMove(page, 'e2', 'e4');
  await page.clock.fastForward(5_000);
  await expect(clockOf(page, 'White')).toHaveText('1:00');
  await playMove(page, 'e7', 'e5');
  await page.clock.fastForward(20_000);
  await expect(clockOf(page, 'White')).toHaveText('0:40');
  await expect(clockOf(page, 'Black')).toHaveText('1:00');

  // In a two-player game the menu pauses the clocks.
  await page.getByRole('button', { name: 'White’s menu' }).click();
  await page.clock.fastForward(30_000);
  await page.getByRole('button', { name: 'Keep playing' }).click();
  await expect(clockOf(page, 'White')).toHaveText('0:40');

  // Under ten seconds it shows tenths; at zero the flag falls.
  await page.clock.fastForward(31_000);
  await expect(clockOf(page, 'White')).toHaveText(/^0:0\d\.\d$/);
  await page.clock.fastForward(10_000);
  await expect(page.getByRole('dialog', { name: 'Black wins' })).toContainText('Time ran out.');
});

test('a timed game keeps its clocks across a reload', async ({ page }) => {
  await page.clock.install();
  await openFresh(page);
  await startTimedTwoPlayers(page, '5+3');
  await playMove(page, 'e2', 'e4');
  await playMove(page, 'e7', 'e5');
  await page.clock.fastForward(30_000);
  await playMove(page, 'd2', 'd4');
  // White used 30 s and gained 3.
  await expect(clockOf(page, 'White')).toHaveText('4:33');
  await reloadApp(page);
  await expect(clockOf(page, 'White')).toHaveText('4:33');
});

test('against the bot a timed game has no undo', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: /^Play the bot/ }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await page.getByRole('button', { name: /^Clock/ }).click();
  await expect(page.getByRole('dialog', { name: 'Clock' })).toBeVisible();
  await page.getByRole('dialog').getByText('3+2', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Blitz 3+2' })).toBeChecked();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: /^Clock/ })).toContainText('3+2');
  await page.getByRole('button', { name: /^Start/ }).click();
  await expect(clockOf(page, 'You')).toHaveText('3:00');
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
});

async function startTimedBotGame(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Play the bot/ }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await page.getByRole('button', { name: /^Clock/ }).click();
  await page.getByRole('dialog').getByText('1+0', { exact: true }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('radio', { name: /White/ }).check({ force: true });
  await page.getByRole('button', { name: /^Start/ }).click();
  await playMove(page, 'e2', 'e4');
  await waitForPlies(page, 2);
}

test('against the bot the menu pauses the clock, as it says', async ({ page }) => {
  await page.clock.install();
  await openFresh(page);
  await startTimedBotGame(page);
  await playMove(page, 'd2', 'd4');
  await waitForPlies(page, 4);
  await page.clock.fastForward(10_000);
  await expect(clockOf(page, 'You')).toHaveText('0:50');

  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Game paused');
  await page.clock.fastForward(30_000);
  await page.getByRole('button', { name: 'Keep playing' }).click();
  await expect(clockOf(page, 'You')).toHaveText('0:50');
  await page.clock.fastForward(5_000);
  await expect(clockOf(page, 'You')).toHaveText('0:45');
});

test('against the bot, the player whose time runs out loses', async ({ page }) => {
  await page.clock.install();
  await openFresh(page);
  await startTimedBotGame(page);
  await playMove(page, 'd2', 'd4');
  await waitForPlies(page, 4);
  await page.clock.fastForward(61_000);
  await expect(page.getByRole('dialog', { name: 'You lost' })).toContainText('Time ran out.');
});

test('against the bot, the bot loses when its time runs out while it thinks', async ({ page }) => {
  await openFresh(page);
  await startTimedBotGame(page);
  // Leave the bot a sliver of time, then give it the move.
  await page.evaluate(() => {
    const c = window.__xakolimpo as unknown as { clock: { remaining: Record<'w' | 'b', number> } };
    c.clock = { ...c.clock, remaining: { ...c.clock.remaining, b: 150 } };
  });
  await playMove(page, 'd2', 'd4');
  await expect(page.getByRole('dialog', { name: 'You won!' })).toContainText('Time ran out.');
});
