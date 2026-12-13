import { expect, test, type Page } from '@playwright/test';
import {
  openFresh,
  playFoolsMate,
  playMove,
  plies,
  reloadApp,
  settleScreen,
  startTwoPlayers,
  waitForPlies,
} from './helpers';

test.use({ locale: 'en-US' });

/** Waits until IndexedDB holds `n` games: writes finish a moment after the screen shows them. */
async function waitForStored(page: Page, n: number): Promise<void> {
  await page.waitForFunction(
    (expected) =>
      new Promise<boolean>((resolve) => {
        const open = indexedDB.open('xakolimpo');
        open.onsuccess = () => {
          const count = open.result.transaction('games').objectStore('games').count();
          count.onsuccess = () => {
            open.result.close();
            resolve(count.result === expected);
          };
        };
        open.onerror = () => resolve(false);
      }),
    n,
  );
}

async function openGames(page: Page): Promise<void> {
  // On iOS the one-time suggestion to install covers the lower menu after the first game.
  const later = page.getByRole('button', { name: 'Not now' });
  if (await later.isVisible()) await later.click();
  await page.getByRole('button', { name: /^Games/ }).click();
  await expect(page.getByRole('heading', { name: 'Games' })).toBeVisible();
}

test('a finished game is reviewed: the losing move is explained and the summary appears', async ({
  page,
}) => {
  await openFresh(page);
  await playFoolsMate(page);
  await page.getByRole('button', { name: 'Review the game' }).click();
  await expect(page.getByRole('heading', { name: 'Review' })).toBeVisible();

  // Analysed with the bundled engine: g4 allowed mate in one.
  await expect(page.getByRole('heading', { name: 'Key moments' })).toBeVisible({ timeout: 30_000 });
  // The key moment says what went wrong without opening anything.
  const moment = page.getByRole('button', { name: /^2\. g4 Blunder/ });
  await expect(moment).toContainText('Allows mate in one.');
  await moment.click();
  await expect(page.locator('.card')).toContainText('Allows mate in one.');
  await expect(page.locator('.card')).toContainText('Blunder');

  // Step through the game with the buttons and the keyboard.
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('.card')).toContainText('Starting position');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.card')).toContainText('1. f3');

  // Every move is there too, folded away.
  await expect(page.getByRole('list', { name: 'Moves' })).toBeHidden();
  await page.getByText('All moves (4)').click();
  await page.getByRole('button', { name: '1… e5' }).click();
  await expect(page.locator('.card')).toContainText('1… e5');

  // The review is kept with the game.
  await page.getByRole('button', { name: 'Back' }).click();
  await openGames(page);
  await expect(page.getByRole('list', { name: 'Games' })).toContainText('Reviewed');
});

test('games are deleted one at a time, by selection or all at once, with undo', async ({ page }) => {
  test.setTimeout(120_000);
  await openFresh(page);
  for (let i = 0; i < 3; i++) {
    await playFoolsMate(page);
    await page.getByRole('button', { name: 'Back to menu' }).click();
  }
  await openGames(page);
  const rows = page.getByRole('list', { name: 'Games' }).getByRole('listitem');
  await expect(rows).toHaveCount(3);

  // One, then undo.
  await page
    .getByRole('button', { name: /^Delete this game/ })
    .first()
    .click();
  await expect(rows).toHaveCount(2);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(rows).toHaveCount(3);

  // A selection.
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await rows.nth(0).getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Delete (1)' }).click();
  await expect(rows).toHaveCount(2);

  // Survives a reload (IndexedDB).
  await waitForStored(page, 2);
  await reloadApp(page);
  await expect(page.getByRole('heading', { name: 'Games' })).toBeVisible();
  await expect(rows).toHaveCount(2);

  // All, after confirming.
  await page.getByRole('button', { name: 'Delete all' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete all' }).click();
  await expect(page.getByText('Your games will appear here once they end.')).toBeVisible();
  await waitForStored(page, 0);
});

test('a finished game taken back and played on leaves the history', async ({ page }) => {
  await openFresh(page);
  await playFoolsMate(page);
  await page.getByRole('button', { name: 'View the board' }).click();
  // Against the bot the Undo button does this after a loss; the hook stands in for a bot game.
  await page.evaluate(() => (window.__xakolimpo as unknown as { undo(): void }).undo());
  // The result leaves the history: it asks first.
  await expect(page.getByRole('dialog', { name: 'Take back the last move?' })).toBeVisible();
  await page.getByRole('button', { name: 'Take back', exact: true }).click();
  await expect.poll(() => plies(page)).toBe(3);
  await page.evaluate(() => (window.__xakolimpo as unknown as { goToMenu(): void }).goToMenu());
  await openGames(page);
  await expect(page.getByText('Your games will appear here once they end.')).toBeVisible();
});

test('a game in progress replaced by a new one stays in the history as unfinished', async ({ page }) => {
  await openFresh(page);
  await startTwoPlayers(page);
  await playMove(page, 'e2', 'e4');
  await playMove(page, 'e7', 'e5');
  await page.getByRole('button', { name: 'White’s menu' }).click();
  await page.getByRole('button', { name: /^Back to menu/ }).click();
  await expect(page.getByRole('button', { name: /^Continue game/ })).toBeVisible();

  // Another game takes the saved one's place without a question, and the first is kept.
  await startTwoPlayers(page);
  await expect.poll(() => plies(page)).toBe(0);
  await page.getByRole('button', { name: 'White’s menu' }).click();
  await page.getByRole('button', { name: /^Back to menu/ }).click();
  await expect(page.getByRole('button', { name: /^Continue game/ })).toHaveCount(0);
  await waitForStored(page, 1);
  await openGames(page);
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('listitem')).toContainText('Unfinished');
  await expect(page.getByRole('listitem')).toContainText('1 move');
  await page.getByRole('listitem').click();
  await expect(page.getByRole('heading', { name: 'Review' })).toBeVisible();
  await expect(page.getByText('Two players · Unfinished')).toBeVisible();
});

test('a game without moves stays on the board after a reload but is not offered to continue', async ({
  page,
}) => {
  await openFresh(page);
  await startTwoPlayers(page);
  await expect(page).toHaveURL(/\/play\//);
  await reloadApp(page);
  await expect(page).toHaveURL(/\/play\//);
  await expect(page.getByRole('button', { name: 'White’s menu' })).toBeVisible();
  await page.getByRole('button', { name: 'White’s menu' }).click();
  await page.getByRole('button', { name: /^Back to menu/ }).click();
  await expect(page.getByRole('button', { name: /^Two players/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Continue game/ })).toHaveCount(0);
  await reloadApp(page);
  await expect(page.getByRole('button', { name: /^Two players/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Continue game/ })).toHaveCount(0);
});

test('a finished game shows as finished in its menu, and undoing a resignation asks first', async ({
  page,
}) => {
  await openFresh(page);
  await page.getByRole('button', { name: /^Play the bot/ }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await page.getByRole('button', { name: /^Start game/ }).click();
  await playMove(page, 'e2', 'e4');
  await waitForPlies(page, 2);
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: /^Resign/ }).click();
  await page.getByRole('button', { name: 'Resign', exact: true }).click();
  await page.getByRole('button', { name: 'View the board' }).click();

  // The menu of a finished game does not say it is paused or saved, and leads back to the result.
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu).toContainText('Game over');
  await expect(menu).not.toContainText('Keep playing');
  await expect(menu).not.toContainText('Your game stays saved');
  await menu.getByRole('button', { name: 'See the result' }).click();
  await expect(page.getByRole('dialog', { name: 'You lost' })).toBeVisible();
  await page.getByRole('button', { name: 'View the board' }).click();

  // Taking back the resignation removes the loss from the history: it asks, and can be cancelled.
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Take back the last move?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(await plies(page)).toBe(2);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.getByRole('button', { name: 'Take back', exact: true }).click();
  await expect.poll(() => plies(page)).toBe(0);
});

test('trying a position again from «Edit position» does not fill the history', async ({ page }) => {
  const practise = async (): Promise<void> => {
    await page.getByRole('button', { name: /Play from here/ }).click();
    await page.getByRole('button', { name: /^I move both sides/ }).click();
    await settleScreen(page);
  };
  const openMenu = (): Promise<void> => page.getByRole('button', { name: 'Menu', exact: true }).click();
  const editPosition = async (): Promise<void> => {
    await openMenu();
    await page.getByRole('button', { name: /^Edit position/ }).click();
    await expect(page.getByRole('heading', { name: 'Free board' })).toBeVisible();
  };
  const backToMenu = async (): Promise<void> => {
    await openMenu();
    await page.getByRole('button', { name: /^Back to menu/ }).click();
    await expect(page.getByRole('button', { name: /^Continue game/ })).toBeVisible();
  };

  await openFresh(page);
  await page.getByRole('button', { name: /^Free board/ }).click();
  await practise();
  await playMove(page, 'e2', 'e4');
  await editPosition();
  await practise();
  await playMove(page, 'e7', 'e5');
  await editPosition();
  // Each try carries the last one on: the free board holds its position, nothing is lost.
  await practise();
  await playMove(page, 'g1', 'f3');
  await backToMenu();

  // Played on from «Continue game», it is a practice of its own again: replacing it keeps it.
  await page.getByRole('button', { name: /^Continue game/ }).click();
  await playMove(page, 'b8', 'c6');
  await backToMenu();
  await page.getByRole('button', { name: /^Free board/ }).click();
  await practise();
  await page.goBack();
  await waitForStored(page, 1);
  await openGames(page);
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('listitem')).toContainText('Practice');
  await expect(page.getByRole('listitem')).toContainText('Unfinished');
});
