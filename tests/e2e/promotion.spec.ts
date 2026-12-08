import { expect, test } from '@playwright/test';
import { dragPiece, openFresh, playMove, tapSquare, waitForPlies } from './helpers';

test.use({ locale: 'en-US' });

const SETUP: [string, string][] = [
  ['a2', 'a4'],
  ['h7', 'h5'],
  ['a4', 'a5'],
  ['h5', 'h4'],
  ['a5', 'a6'],
  ['h4', 'h3'],
  ['a6', 'b7'],
  ['h3', 'g2'],
];

async function reachPromotion(page: import('@playwright/test').Page): Promise<void> {
  await openFresh(page);
  await page.getByRole('button', { name: /Two players/ }).click();
  for (const [from, to] of SETUP) await playMove(page, from, to);
}

test('promotes by tapping', async ({ page }) => {
  await reachPromotion(page);
  await tapSquare(page, 'b7');
  await tapSquare(page, 'a8');
  const dialog = page.getByRole('dialog', { name: 'Choose a piece to promote to' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Knight' }).click();
  await waitForPlies(page, 9);
  await expect(page.locator('[data-square="a8"]')).toHaveAccessibleName(/White’s Knight/);
});

test('promotes by dragging', async ({ page }) => {
  await reachPromotion(page);
  await dragPiece(page, 'b7', 'a8');
  const dialog = page.getByRole('dialog', { name: 'Choose a piece to promote to' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Queen' }).click();
  await waitForPlies(page, 9);
  await expect(page.locator('[data-square="a8"]')).toHaveAccessibleName(/White’s Queen/);
});
