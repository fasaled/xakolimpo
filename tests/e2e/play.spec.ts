import { expect, test } from '@playwright/test';

test.use({ locale: 'en-US' });
import {
  dragPiece,
  openFresh,
  playMove,
  plies,
  reloadApp,
  startTwoPlayers,
  tapSquare,
  touchDragPiece,
  waitForPlies,
} from './helpers';

test('plays a game against the bot and keeps it after a reload', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: 'Play the bot' }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await expect(page.getByRole('button', { name: /Start game/ })).toContainText('Shepherd');
  await page.getByRole('radio', { name: /White/ }).check({ force: true });
  await page.getByRole('button', { name: /Start game/ }).click();

  await expect(page.getByText('Your move')).toBeVisible();
  await playMove(page, 'e2', 'e4');
  await waitForPlies(page, 2);
  await expect(page.getByText('Your move')).toBeVisible();

  // A reload opens the game again, where it was.
  await reloadApp(page);
  await expect(page).toHaveURL(/\/play\/$/);
  expect(await plies(page)).toBe(2);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => plies(page)).toBe(0);
});

test('two players on one device, with an illegal tap ignored', async ({ page }) => {
  await openFresh(page);
  await startTwoPlayers(page);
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
  await startTwoPlayers(page);
  await touchDragPiece(page, 'e2', 'e4');
  await waitForPlies(page, 1);
  await touchDragPiece(page, 'd7', 'd5', true);
  await waitForPlies(page, 2);
  await touchDragPiece(page, 'e4', 'd5');
  await waitForPlies(page, 3);
  await expect(page.locator('[data-square="d5"]')).toHaveAccessibleName(/White’s Pawn/);
  // A drop on an illegal square leaves the game as it was.
  await touchDragPiece(page, 'd8', 'd1', true);
  expect(await plies(page)).toBe(3);
});

test('a piece dragged with the mouse lands right under the pointer', async ({ page }) => {
  await openFresh(page);
  await startTwoPlayers(page);
  await dragPiece(page, 'g1', 'f3');
  await waitForPlies(page, 1);
  await expect(page.locator('[data-square="f3"]')).toHaveAccessibleName(/White’s Knight/);
});

test('table mode: each side opens its own menu, facing them', async ({ page }) => {
  await openFresh(page);
  await startTwoPlayers(page);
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
  await startTwoPlayers(page);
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

test('the Olympus background follows the piece style and can be turned off', async ({ page }) => {
  await openFresh(page);
  await startTwoPlayers(page);
  const backdrop = page.locator('.backdrop');
  await expect(backdrop).toHaveAttribute('data-scene', 'marble');
  // Behind the board: a tap still reaches the squares.
  await tapSquare(page, 'e2');
  await tapSquare(page, 'e4');
  await expect(page.getByRole('button', { name: 'e4, White’s Pawn' })).toBeVisible();

  await page.goto('./');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Pottery', { exact: true }).click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Continue game' }).click();
  await expect(backdrop).toHaveAttribute('data-scene', 'pottery');

  await page.goto('./');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Plain', { exact: true }).click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Continue game' }).click();
  await expect(page.getByRole('button', { name: 'e4, White’s Pawn' })).toBeVisible();
  await expect(backdrop).toHaveCount(0);
});

test('a phone held sideways asks to be turned upright and cannot be used meanwhile', async ({ page }) => {
  await openFresh(page);
  await startTwoPlayers(page);
  const notice = page.getByRole('dialog', { name: 'Turn your phone' });
  await expect(notice).toBeHidden();
  await page.setViewportSize({ width: 915, height: 412 });
  await expect(notice).toBeVisible();
  // The board behind it does not take taps.
  await page.mouse.click(457, 206);
  await page.setViewportSize({ width: 412, height: 915 });
  await expect(notice).toBeHidden();
  await playMove(page, 'e2', 'e4');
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

test('settings › about links to the source and the author, outside the app', async ({ page }) => {
  await openFresh(page);
  // The menu itself stays clean: no footer links.
  await expect(page.getByRole('link')).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings' }).click();
  const about = page.getByRole('dialog').getByRole('region', { name: 'About' });
  // The repository is public (SOURCE_PUBLIC in src/lib/ui/links.ts): the source and the licence.
  const source = about.getByRole('link', { name: 'Source code' });
  await expect(source).toHaveAttribute('href', 'https://github.com/fasaled/xakolimpo');
  await expect(source).toHaveAttribute('target', '_blank');
  await expect(about).toContainText('GPL-3.0');
  const author = about.getByRole('link', { name: /fasl\.dev/ });
  await expect(author).toHaveAttribute('href', 'https://fasl.dev');
  await expect(author).toHaveAttribute('target', '_blank');
});

test('settings › licences lists the third-party licences, shipped with the app', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Licences' }).click();
  const list = page.getByRole('dialog', { name: 'Licences' });
  await expect(list).toBeVisible();
  for (const name of [
    'stockfish',
    'chess.js',
    'svelte',
    '@sveltejs/kit',
    'uqr',
    'jsqr',
    '@fontsource/nunito',
  ])
    // The name runs into its version: "svelte" does not also match "@sveltejs/kit".
    await expect(
      list.locator('summary .name', { hasText: new RegExp(`^${name.replace(/[./]/g, '\\$&')}\\d`) }),
    ).toHaveCount(1);
  await list.locator('summary', { hasText: '@fontsource/nunito' }).click();
  await expect(list.getByText('SIL OPEN FONT LICENSE').first()).toBeVisible();
  // Back returns to Settings.
  await list.getByRole('button', { name: 'Back to Settings' }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  const text = await (await page.request.get('licenses.txt')).text();
  expect(text).toContain('SIL OPEN FONT LICENSE');
  // Names the app's own licence and where its source is (the repository is public).
  expect(text).toContain('Xakolimpo is free software under the GNU General Public License');
  expect(text).toContain('https://github.com/fasaled/xakolimpo');
});

test('settings › the record against the bots can be reset', async ({ page }) => {
  await openFresh(page);
  await page.evaluate(() => {
    const progress = {
      onboardingDone: true,
      lastLevel: 2,
      lastColor: 'w',
      lastClock: null,
      levels: { 2: { wins: 3, losses: 1, draws: 2, streak: 1 } },
    };
    localStorage.setItem('xakolimpo:progress', JSON.stringify({ v: 1, data: progress }));
  });
  await reloadApp(page);

  await page.getByRole('button', { name: 'Play the bot' }).click();
  await expect(page.getByText('3 won, 1 lost, 2 drawn')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /Reset your record against the bots/ }).click();
  await expect(page.getByRole('heading', { name: 'Reset your record?' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'Play the bot' }).click();
  await expect(page.getByText('3 won, 1 lost, 2 drawn')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back' }).click();

  // Once empty, the row says so and there is nothing left to reset.
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('button', { name: /Reset your record against the bots/ })).toBeDisabled();
  await expect(page.getByText('No games against the bots yet')).toBeVisible();
});

test('settings › anonymous statistics are on by default and can be switched off', async ({ page }) => {
  const insights: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/_vercel/insights')) insights.push(r.url());
  });
  await openFresh(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  const statistics = page.getByRole('switch', { name: /Anonymous usage statistics/ });
  await expect(statistics).toBeChecked();
  await statistics.uncheck({ force: true });
  await expect(statistics).not.toBeChecked();

  await reloadApp(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('switch', { name: /Anonymous usage statistics/ })).not.toBeChecked();
  // A build made anywhere but on Vercel carries no statistics at all.
  expect(insights).toEqual([]);
});

test('a level too slow for the device is shown but cannot be chosen', async ({ page }) => {
  // A slow device, measured on an earlier visit (the engine is kept from measuring it again).
  await page.route('**/engine/**', (route) => route.abort());
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e-speed')) {
      localStorage.setItem('xakolimpo:engine-speed', JSON.stringify({ v: 1, data: 20_000 }));
      sessionStorage.setItem('e2e-speed', '1');
    }
  });
  await page.goto('./?e2e');
  await page.getByRole('button', { name: 'Play the bot' }).click();
  await page.getByRole('button', { name: 'I play a lot' }).click();
  await expect(page.getByRole('radio', { name: /Oracle/ })).toBeEnabled();
  await expect(page.getByRole('radio', { name: /Olympian/ })).toBeDisabled();
  await expect(page.getByRole('radio', { name: /Zeus/ })).toBeDisabled();
  await expect(page.getByText('Too demanding for this device')).toHaveCount(2);
});
