import { expect, test, type Browser, type Page } from '@playwright/test';
import { openFresh, playMove, waitForPlies } from './helpers';

/**
 * Two devices, each its own browser context, pair with the codes pasted as text (the way round the
 * camera) and play over a direct connection on this machine.
 */
test.use({ locale: 'en-GB' });

type Remote = { remote: { code: string }; humanColor: string };

async function device(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext({ locale: 'en-GB' })).newPage();
  await openFresh(page);
  return page;
}

const hook = (page: Page): Promise<{ code: string; humanColor: string }> =>
  page.evaluate(() => {
    const c = window.__xakolimpo as unknown as Remote;
    return { code: c.remote.code, humanColor: c.humanColor };
  });

/** The test browser has no camera: the reader says so and opens the paste box by itself. */
async function paste(page: Page, code: string): Promise<void> {
  await expect(page.getByText(/No camera permission|cannot read codes/)).toBeVisible();
  await expect(page.getByPlaceholder('Code')).toBeVisible();
  await page.getByPlaceholder('Code').fill(code);
  await page.getByRole('button', { name: 'Use this code' }).click();
}

/** Ana invites, Bea joins; each writes their name before showing their code. */
async function pair(a: Page, b: Page): Promise<void> {
  await a.getByRole('button', { name: /^Two players/ }).click();
  await a.getByRole('button', { name: /^Invite another device/ }).click();
  await expect(a.getByRole('heading', { name: "What's your name?" })).toBeVisible();
  await expect(a.getByRole('button', { name: 'Show my code' })).toBeDisabled();
  await a.getByRole('textbox', { name: 'Your name' }).fill('Ana');
  await a.getByRole('button', { name: 'Show my code' }).click();
  await expect(a.getByRole('img', { name: 'QR code to pair the devices' })).toBeVisible();
  await expect(a.getByText('Step 1 of 2')).toBeVisible();
  const invite = (await hook(a)).code;
  expect(invite).toContain('#join=');

  await b.getByRole('button', { name: /^Two players/ }).click();
  await b.getByRole('button', { name: /^Join another device/ }).click();
  await paste(b, invite);
  await expect(b.getByRole('heading', { name: 'Ana invites you' })).toBeVisible();
  await b.getByRole('textbox', { name: 'Your name' }).fill('Bea');
  await b.getByRole('button', { name: 'Accept and show my code' }).click();
  await expect(b.getByText('Step 2 of 2')).toBeVisible();
  await expect(b.getByRole('heading', { name: 'Now Ana scans your code' })).toBeVisible();
  const reply = (await hook(b)).code;

  await a.getByRole('button', { name: 'Next: scan their code' }).click();
  await paste(a, reply);
  await expect(a.getByRole('heading', { name: 'Bea' })).toBeVisible({ timeout: 30_000 });
  await expect(b.getByRole('heading', { name: 'Ana' })).toBeVisible({ timeout: 30_000 });
}

/** From the room: Ana proposes a game with white; Bea accepts. */
async function play(a: Page, b: Page): Promise<void> {
  await a.getByText('White', { exact: true }).click();
  await a.getByRole('button', { name: 'Propose a game' }).click();
  await expect(a.getByText('Waiting for Bea to accept…')).toBeVisible();
  await expect(b.getByRole('heading', { name: 'Ana proposes a game' })).toBeVisible();
  await expect(b.getByText('You play black · No clock')).toBeVisible();
  await b.getByRole('button', { name: 'Accept' }).click();
  for (const p of [a, b])
    await p.waitForFunction(() => document.querySelector('[data-square="e2"]') !== null);
  expect((await hook(a)).humanColor).toBe('w');
  expect((await hook(b)).humanColor).toBe('b');
}

test('two devices pair, play, agree a draw and keep the connection for a rematch', async ({ browser }) => {
  test.setTimeout(90_000);
  const a = await device(browser);
  const b = await device(browser);
  await pair(a, b);
  await play(a, b);
  await expect(a.getByText('Bea', { exact: true })).toBeVisible();

  // Each side may only move its own pieces, and sees the other's moves arrive.
  await playMove(a, 'e2', 'e4');
  await waitForPlies(b, 1);
  await playMove(b, 'e7', 'e5');
  await waitForPlies(a, 2);

  // Declined, the news shows a while and then goes.
  await b.getByRole('button', { name: 'Menu', exact: true }).click();
  await b.getByRole('button', { name: /^Offer a draw/ }).click();
  await expect(a.getByRole('heading', { name: 'Bea offers a draw' })).toBeVisible();
  await a.getByRole('button', { name: 'Decline' }).click();
  await expect(b.getByRole('main').getByText('Ana declines the draw.')).toBeVisible();
  await expect(b.getByRole('main').getByText('Ana declines the draw.')).toBeHidden({ timeout: 8_000 });

  await b.getByRole('button', { name: 'Menu', exact: true }).click();
  await b.getByRole('button', { name: /^Offer a draw/ }).click();
  await expect(b.getByText('Draw offered. Waiting for an answer…')).toBeVisible();
  await expect(a.getByRole('heading', { name: 'Bea offers a draw' })).toBeVisible();
  await a.getByRole('button', { name: 'Accept' }).click();
  for (const p of [a, b]) await expect(p.getByText('Draw agreed.')).toBeVisible({ timeout: 10_000 });

  // A rematch over the same connection swaps colours.
  await a.getByRole('button', { name: 'Rematch' }).click();
  await expect(b.getByRole('heading', { name: 'Ana proposes a game' })).toBeVisible();
  await b.getByRole('button', { name: 'Accept' }).click();
  await a.waitForFunction(() => (window.__xakolimpo as unknown as Remote).humanColor === 'b');
  expect((await hook(b)).humanColor).toBe('w');
  await playMove(b, 'd2', 'd4');
  await waitForPlies(a, 1);

  // Back in the menu the friend is still connected: one tap to their room.
  await a.getByRole('button', { name: 'Menu', exact: true }).click();
  await a.getByRole('button', { name: /^Back to menu/ }).click();
  await a.getByRole('button', { name: /^Two players/ }).click();
  await a.getByRole('button', { name: /^Play with Bea/ }).click();
  await expect(a.getByText('Connected', { exact: true })).toBeVisible();
});

test('a resignation reaches the other device', async ({ browser }) => {
  test.setTimeout(90_000);
  const a = await device(browser);
  const b = await device(browser);
  await pair(a, b);
  await play(a, b);
  await playMove(a, 'e2', 'e4');
  await waitForPlies(b, 1);
  await b.getByRole('button', { name: 'Menu', exact: true }).click();
  await b.getByRole('button', { name: /^Resign/ }).click();
  await b.getByRole('button', { name: 'Resign', exact: true }).click();
  await expect(a.getByRole('heading', { name: 'You won!' })).toBeVisible({ timeout: 10_000 });
  await expect(b.getByRole('heading', { name: 'You lost' })).toBeVisible();
});

test('a game is left, carried on, cut off and resumed after pairing again', async ({ browser }) => {
  test.setTimeout(120_000);
  const a = await device(browser);
  const b = await device(browser);
  await pair(a, b);
  await play(a, b);
  await playMove(a, 'e2', 'e4');
  await waitForPlies(b, 1);
  await playMove(b, 'c7', 'c5');
  await waitForPlies(a, 2);

  // Ana goes to the menu: Bea is told; Ana carries on over the same connection.
  await a.getByRole('button', { name: 'Menu', exact: true }).click();
  await a.getByRole('button', { name: /^Back to menu/ }).click();
  await expect(b.locator('.notice').getByText('Ana went back to the menu. The game is saved.')).toBeVisible();
  await a.getByRole('button', { name: /^Continue game With Bea/ }).click();
  await expect(b.locator('.notice')).toBeHidden();
  await playMove(a, 'g1', 'f3');
  await waitForPlies(b, 3);

  // Ana disconnects: Bea sees the connection is gone and that pairing again is needed.
  await a.getByRole('button', { name: 'Menu', exact: true }).click();
  await a.getByRole('button', { name: /^Back to menu/ }).click();
  await a.getByRole('button', { name: /^Two players/ }).click();
  await a.getByRole('button', { name: /^Play with Bea/ }).click();
  await a.getByRole('button', { name: 'Disconnect' }).click();
  await expect(b.locator('.notice').getByText('The connection with Ana was lost.')).toBeVisible({
    timeout: 15_000,
  });

  // Ana's friends list says Bea is not reachable and keeps the unfinished game.
  await a.getByRole('button', { name: /^Two players/ }).click();
  await a.getByRole('button', { name: /^Friends \(1\)/ }).click();
  await expect(a.getByText('Not available · pair again to play')).toBeVisible();
  await expect(a.getByText('Unfinished game, move 2')).toBeVisible();
  await a.getByRole('button', { name: /^Bea/ }).click();
  await expect(a.getByRole('heading', { name: 'Pair with Bea' })).toBeVisible();
  await expect(a.getByRole('textbox', { name: 'Your name' })).toHaveValue('Ana');
  await a.getByRole('button', { name: 'Show my code' }).click();
  await expect(a.getByRole('img', { name: 'QR code to pair the devices' })).toBeVisible();
  const invite = (await hook(a)).code;

  await b.getByRole('button', { name: 'Pair again' }).click();
  await expect(b.getByRole('heading', { name: 'Pair with Ana' })).toBeVisible();
  await b.getByRole('button', { name: 'Scan their code' }).click();
  await paste(b, invite);
  await expect(b.getByRole('textbox', { name: 'Your name' })).toHaveValue('Bea');
  await b.getByRole('button', { name: 'Accept and show my code' }).click();
  await expect(b.getByText('Step 2 of 2')).toBeVisible();
  const reply = (await hook(b)).code;
  await a.getByRole('button', { name: 'Next: scan their code' }).click();
  await paste(a, reply);

  // Recognised: the unfinished game comes back on both, where it was.
  for (const p of [a, b]) await waitForPlies(p, 3);
  await playMove(b, 'b8', 'c6');
  await waitForPlies(a, 4);
});

const startOf = (page: Page): Promise<string> =>
  page.evaluate(() => (window.__xakolimpo as unknown as { game: { initialFen: string } }).game.initialFen);

test('an odds game and a free-board position, between two devices', async ({ browser }) => {
  test.setTimeout(120_000);
  const a = await device(browser);
  const b = await device(browser);
  await pair(a, b);

  // A friend on an older version would start from the usual position: the sheet says so instead.
  await a.evaluate(() => ((window.__xakolimpo as unknown as { peerVersion: number }).peerVersion = 1));
  await a.getByRole('button', { name: /^Advantage/ }).click();
  const sheet = a.getByRole('dialog', { name: 'Odds game' });
  await expect(sheet.getByText(/Bea has an older version/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Done' }).click();
  await a.evaluate(() => ((window.__xakolimpo as unknown as { peerVersion: number }).peerVersion = 2));

  // Ana takes a knight's odds and white.
  await a.getByRole('button', { name: /^Advantage/ }).click();
  await sheet.locator('label').getByText('You', { exact: true }).click();
  await sheet.locator('label').getByText('A knight', { exact: true }).click();
  await sheet.getByRole('button', { name: 'Done' }).click();
  await a.getByText('White', { exact: true }).click();
  await a.getByRole('button', { name: 'Propose a game' }).click();
  await expect(b.getByRole('heading', { name: 'Ana proposes a game' })).toBeVisible();
  await expect(b.getByText('For Ana: a knight')).toBeVisible();
  await b.getByRole('button', { name: 'Accept' }).click();
  const odds = 'r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  for (const p of [a, b]) await expect.poll(() => startOf(p)).toBe(odds);
  await playMove(a, 'e2', 'e4');
  await waitForPlies(b, 1);
  await b.getByRole('button', { name: 'Menu', exact: true }).click();
  await b.getByRole('button', { name: /^Resign/ }).click();
  await b.getByRole('button', { name: 'Resign', exact: true }).click();
  await expect(a.getByRole('heading', { name: 'You won!' })).toBeVisible({ timeout: 10_000 });

  // Then a position from Ana's free board, proposed from there.
  await a.getByRole('button', { name: 'Back to menu' }).click();
  await a.getByRole('button', { name: /^Free board/ }).click();
  await a.getByRole('button', { name: 'Position in FEN' }).click();
  const fen = a.getByRole('dialog', { name: 'Position in FEN' });
  const position = '4k3/pppp4/8/8/8/8/4PPPP/4K3 w - - 0 1';
  await fen.getByRole('textbox').fill(position);
  await fen.getByRole('button', { name: 'Load' }).click();
  await a.getByRole('button', { name: /Play from here/ }).click();
  await a.getByRole('button', { name: /^Play with Bea/ }).click();
  await expect(a.getByText('From your position')).toBeVisible();
  await a.getByRole('button', { name: 'Propose a game' }).click();
  await expect(b.getByRole('heading', { name: 'Ana proposes a game' })).toBeVisible();
  await expect(b.getByText('From a set-up position')).toBeVisible();
  await b.getByRole('button', { name: 'Accept' }).click();
  for (const p of [a, b]) await expect.poll(() => startOf(p)).toBe(position);
});
