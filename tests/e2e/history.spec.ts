import { expect, test, type Page } from '@playwright/test';
import { openFresh, playMove, startTwoPlayers } from './helpers';

test.use({ locale: 'en-US' });

/** Fool's mate between two players: White's g4 lets Black mate at once. */
async function playFoolsMate(page: Page): Promise<void> {
  await startTwoPlayers(page);
  await playMove(page, 'f2', 'f3');
  await playMove(page, 'e7', 'e5');
  await playMove(page, 'g2', 'g4');
  await playMove(page, 'd8', 'h4');
  await expect(page.getByRole('dialog')).toContainText('Checkmate.');
}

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
  await page.reload();
  await openGames(page);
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
  await page.evaluate(() => {
    const c = window.__xakolimpo as unknown as { undo(): void; goToMenu(): void };
    c.undo();
    c.goToMenu();
  });
  await openGames(page);
  await expect(page.getByText('Your games will appear here once they end.')).toBeVisible();
});
