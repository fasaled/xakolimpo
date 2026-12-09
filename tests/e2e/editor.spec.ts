import { expect, test, type Page } from '@playwright/test';
import { openFresh, playMove, settleScreen, tapSquare, waitForPlies } from './helpers';

test.use({ locale: 'en-US' });

type Hook = { game: { fen: string; initialFen: string }; mode: string; screen: string };

const game = (page: Page): Promise<{ fen: string; initialFen: string; mode: string }> =>
  page.evaluate(() => {
    const c = window.__xakolimpo as unknown as Hook;
    return { fen: c.game.fen, initialFen: c.game.initialFen, mode: c.mode };
  });

const STANDARD = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
/** White can take en passant on d6 and castle short. */
const STUDY = '4k3/8/8/3pP3/8/8/8/4K2R w K d6 0 1';

async function openEditor(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Free board/ }).click();
  await expect(page.getByRole('heading', { name: 'Free board' })).toBeVisible();
}

/** Picks a tool on the palette: a piece ("White’s King") or the pointer and eraser. */
async function tool(page: Page, name: string | RegExp): Promise<void> {
  await page.getByRole('radio', { name, exact: true }).check({ force: true });
}

async function loadFen(page: Page, fen: string): Promise<void> {
  await page.getByRole('button', { name: 'Position in FEN' }).click();
  const sheet = page.getByRole('dialog', { name: 'Position in FEN' });
  await sheet.getByRole('textbox').fill(fen);
  await sheet.getByRole('button', { name: 'Load' }).click();
  await expect(sheet).toBeHidden();
}

test('sets up a position piece by piece, with the problems it has on the way', async ({ page }) => {
  await openFresh(page);
  await openEditor(page);
  const play = page.getByRole('button', { name: /Play from here/ });
  await expect(play).toBeEnabled();

  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByText('The white king is missing.')).toBeVisible();
  await expect(play).toBeDisabled();

  await tool(page, 'White’s King');
  await tapSquare(page, 'e1');
  await tool(page, 'White’s Rook');
  await tapSquare(page, 'h1');
  await expect(page.getByText('The black king is missing.')).toBeVisible();

  // A pawn on the last rank is refused; tapping it again takes it off.
  await tool(page, 'Black’s Pawn');
  await tapSquare(page, 'a1');
  await tool(page, 'Black’s King');
  await tapSquare(page, 'e8');
  await expect(page.getByText('Pawns cannot stand on the first or the last rank.')).toBeVisible();
  await tool(page, 'Black’s Pawn');
  await tapSquare(page, 'a1');
  await expect(page.locator('[data-square="a1"]')).not.toHaveAccessibleName(/Pawn/);

  // The rook checks the king of the side not to move.
  await tool(page, 'Move pieces');
  await tapSquare(page, 'h1');
  await tapSquare(page, 'h8');
  await expect(page.getByText('Black is in check, but it is White’s move.')).toBeVisible();
  await page.getByRole('group', { name: 'To move' }).getByText('Black', { exact: true }).click();
  await expect(play).toBeEnabled();

  // The eraser, and the castling the rook has lost by leaving h1.
  await tool(page, 'Remove pieces');
  await tapSquare(page, 'h8');
  await expect(page.locator('[data-square="h8"]')).not.toHaveAccessibleName(/Rook/);
  await page.getByRole('button', { name: /^Castling and en passant/ }).click();
  const rights = page.getByRole('dialog', { name: 'Castling and en passant' });
  await expect(rights.getByRole('button', { name: 'White, short' })).toBeDisabled();
  await rights.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('button', { name: 'Position in FEN' }).click();
  await expect(page.getByRole('dialog', { name: 'Position in FEN' }).getByRole('textbox')).toHaveValue(
    '4k3/8/8/8/8/8/8/4K3 b - - 0 1',
  );
});

test('a FEN that is not one is turned down; a good one is loaded and kept', async ({ page }) => {
  await openFresh(page);
  await openEditor(page);
  await page.getByRole('button', { name: 'Position in FEN' }).click();
  const sheet = page.getByRole('dialog', { name: 'Position in FEN' });
  // Nothing to load until the box holds another position.
  await expect(sheet.getByRole('button', { name: 'Load' })).toBeDisabled();
  await sheet.getByRole('textbox').fill('not a position');
  await sheet.getByRole('button', { name: 'Load' }).click();
  await expect(sheet.getByText('That is not a position in FEN.')).toBeVisible();
  await sheet.getByRole('textbox').fill(STUDY);
  await sheet.getByRole('button', { name: 'Load' }).click();
  await expect(page.locator('[data-square="d5"]')).toHaveAccessibleName(/Black’s Pawn/);
  await expect(page.getByText(/en passant on d6/)).toBeVisible();

  // The free board remembers its position for next time.
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__xakolimpo));
  await openEditor(page);
  await expect(page.locator('[data-square="d5"]')).toHaveAccessibleName(/Black’s Pawn/);
});

test('Paste loads a FEN straight from the clipboard', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard permissions are granted in Chromium only');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openFresh(page);
  await openEditor(page);
  await page.evaluate((fen) => navigator.clipboard.writeText(`  ${fen}\n`), STUDY);
  await page.getByRole('button', { name: 'Position in FEN' }).click();
  await page.getByRole('dialog', { name: 'Position in FEN' }).getByRole('button', { name: 'Paste' }).click();
  await expect(page.getByRole('dialog', { name: 'Position in FEN' })).toBeHidden();
  await expect(page.locator('[data-square="d5"]')).toHaveAccessibleName(/Black’s Pawn/);
});

test('practice from a position: both sides, the rules, undo and back to editing', async ({ page }) => {
  await openFresh(page);
  await openEditor(page);
  await loadFen(page, STUDY);
  await page.getByRole('button', { name: /Play from here/ }).click();
  await page.getByRole('button', { name: /^I move both sides/ }).click();
  await settleScreen(page);
  expect(await game(page)).toMatchObject({ mode: 'practice', initialFen: STUDY });

  // En passant and castling, as set on the free board.
  await playMove(page, 'e5', 'd6');
  await expect(page.locator('[data-square="d5"]')).not.toHaveAccessibleName(/Pawn/);
  await playMove(page, 'e8', 'f7');
  await playMove(page, 'e1', 'g1');
  await expect(page.locator('[data-square="f1"]')).toHaveAccessibleName(/White’s Rook/);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await game(page)).fen).toBe('8/5k2/3P4/8/8/8/8/4K2R w K - 1 2');

  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Resign/ })).toHaveCount(0);
  await page.getByRole('button', { name: /^Edit position/ }).click();
  await expect(page.getByRole('heading', { name: 'Free board' })).toBeVisible();
  await expect(page.locator('[data-square="f7"]')).toHaveAccessibleName(/Black’s King/);
  await expect(page.locator('[data-square="d6"]')).toHaveAccessibleName(/White’s Pawn/);
});

test('plays the bot from a position, and the bot moves first when it is its turn', async ({ page }) => {
  await openFresh(page);
  await openEditor(page);
  await loadFen(page, '4k3/8/8/3q4/8/8/8/4K3 b - - 0 1');
  await page.getByRole('button', { name: /Play from here/ }).click();
  await page.getByRole('button', { name: /^Against the bot/ }).click();
  await page.getByRole('dialog').getByRole('radio', { name: 'White', exact: true }).check({ force: true });
  await page.getByRole('button', { name: /^Start game/ }).click();
  await waitForPlies(page, 1);
  expect(await game(page)).toMatchObject({ mode: 'bot', initialFen: '4k3/8/8/3q4/8/8/8/4K3 b - - 0 1' });
});

test('an odds game against the bot: the bot starts without its queen', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: 'Play the bot' }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await page.getByRole('button', { name: /^Advantage/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Odds game' });
  await sheet.locator('label').getByText('You', { exact: true }).click();
  await sheet.locator('label').getByText('The queen', { exact: true }).click();
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: /^Advantage/ })).toContainText('For you: the queen');
  await page.getByRole('radio', { name: /White/ }).check({ force: true });
  await page.getByRole('button', { name: /Start game/ }).click();
  await settleScreen(page);
  expect((await game(page)).initialFen).toBe(STANDARD.replace('rnbqkbnr', 'rnb1kbnr'));

  // Back in the menu the choice is forgotten: the next game starts even.
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: /^Back to menu/ }).click();
  await page.getByRole('button', { name: 'Play the bot' }).click();
  await expect(page.getByRole('button', { name: /^Advantage/ })).toContainText('None');
});

test('two players on one device, Black receiving a rook', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: /^Two players On this device/ }).click();
  await page.getByRole('button', { name: /^On this device Taking turns/ }).click();
  await page.getByRole('button', { name: /^Advantage/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Odds game' });
  await sheet.locator('label').getByText('Black', { exact: true }).click();
  await sheet.locator('label').getByText('A rook', { exact: true }).click();
  await sheet.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Start the game' }).click();
  await settleScreen(page);
  expect((await game(page)).initialFen).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBNR w Kkq - 0 1');
});
