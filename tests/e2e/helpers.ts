import { expect, type Page } from '@playwright/test';

interface TestHook {
  view: { plies: number; turn: 'w' | 'b'; outcome: unknown };
}

declare global {
  interface Window {
    __xakolimpo: TestHook;
  }
}

/** Opens the app with a clean slate and the test hook enabled. */
export async function openFresh(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e-init')) {
      localStorage.clear();
      sessionStorage.setItem('e2e-init', '1');
    }
  });
  await page.goto('./?e2e');
  await page.waitForFunction(() => Boolean(window.__xakolimpo));
}

/**
 * Reloads the page and waits for the app to start (it boots after the load event). The app opens
 * again on the screen it was on.
 */
export async function reloadApp(page: Page): Promise<void> {
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__xakolimpo));
}

/** Taps a square on the board. */
export async function tapSquare(page: Page, square: string): Promise<void> {
  await page.locator(`[data-square="${square}"]`).click();
}

/**
 * Drags the piece on `from` to `to` with the pointer, the way a finger would. The piece is lifted
 * above the finger, towards the top of the screen, or towards the bottom for the player across
 * the table (`facingTop`), so the finger ends just past the target square.
 */
/**
 * Drags a piece with the mouse, which carries it right under the pointer: the drop is where the
 * pointer is.
 */
export async function dragPiece(page: Page, from: string, to: string): Promise<void> {
  await settleScreen(page);
  const a = await page.locator(`[data-square="${from}"]`).boundingBox();
  const b = await page.locator(`[data-square="${to}"]`).boundingBox();
  if (!a || !b) throw new Error('Square not on screen');
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}

/**
 * Drags a piece with a finger (real touch events, Chromium only). The piece rides above the finger,
 * towards the player holding it, so the finger stops short of the square: below it, or above it
 * for the player across the table (`facingTop`).
 */
export async function touchDragPiece(page: Page, from: string, to: string, facingTop = false): Promise<void> {
  await settleScreen(page);
  const a = await page.locator(`[data-square="${from}"]`).boundingBox();
  const b = await page.locator(`[data-square="${to}"]`).boundingBox();
  if (!a || !b) throw new Error('Square not on screen');
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });
  const x0 = a.x + a.width / 2;
  const y0 = a.y + a.height / 2;
  const x1 = b.x + b.width / 2;
  const y1 = facingTop ? b.y - b.height * 0.2 : b.y + b.height * 1.2;
  await touch('touchStart', x0, y0);
  for (let i = 1; i <= 8; i++) await touch('touchMove', x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8);
  await touch('touchEnd', x1, y1);
  await cdp.detach();
}

/** Plays a move by tapping origin then destination, waiting for it to be applied. */
export async function playMove(page: Page, from: string, to: string): Promise<void> {
  const before = await plies(page);
  await tapSquare(page, from);
  await tapSquare(page, to);
  await page.waitForFunction((n) => window.__xakolimpo.view.plies > n, before);
}

export function plies(page: Page): Promise<number> {
  return page.evaluate(() => window.__xakolimpo.view.plies);
}

export async function waitForPlies(page: Page, n: number, timeout = 20_000): Promise<void> {
  await page.waitForFunction((target) => window.__xakolimpo.view.plies >= target, n, { timeout });
}

/** Waits for a screen change to finish sliding: until then the page does not take raw pointer input. */
export async function settleScreen(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      Boolean(document.querySelector('.board')) &&
      !document.documentElement.matches(':active-view-transition'),
  );
}

/** Starts a two-player game from the main menu, with whatever clock was last chosen. */
export async function startTwoPlayers(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Two players On this device/ }).click();
  await page.getByRole('button', { name: /^On this device Taking turns/ }).click();
  await page.getByRole('button', { name: 'Start the game' }).click();
}

/** Fool's mate between two players: White's g4 lets Black mate at once. */
export async function playFoolsMate(page: Page): Promise<void> {
  await startTwoPlayers(page);
  await playMove(page, 'f2', 'f3');
  await playMove(page, 'e7', 'e5');
  await playMove(page, 'g2', 'g4');
  await playMove(page, 'd8', 'h4');
  await expect(page.getByRole('dialog')).toContainText('Checkmate.');
}
