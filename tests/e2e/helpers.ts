import type { Page } from '@playwright/test';

interface TestHook {
  squareOnScreen(square: string): { x: number; y: number } | null;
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

/** Taps a square once its on-screen position has settled (layout and camera transitions). */
export async function tapSquare(page: Page, square: string): Promise<void> {
  const where = () => page.evaluate((s) => window.__xakolimpo.squareOnScreen(s), square);
  let point = await where();
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(100);
    const next = await where();
    const settled = point && next && Math.abs(point.x - next.x) < 0.5 && Math.abs(point.y - next.y) < 0.5;
    point = next;
    if (settled) break;
  }
  if (!point) throw new Error(`Square ${square} is not on screen`);
  await page.mouse.click(point.x, point.y);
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
