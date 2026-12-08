import { expect, test } from '@playwright/test';
import { openFresh, playMove } from './helpers';

test.use({ locale: 'en-US' });

test('checkmate: the beaten king falls before the result is shown', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: /Two players/ }).click();
  await playMove(page, 'f2', 'f3');
  await playMove(page, 'e7', 'e5');
  await playMove(page, 'g2', 'g4');
  await playMove(page, 'd8', 'h4');
  await expect(page.locator('.piece.fallen')).toHaveCount(1);
  await expect(page.locator('.piece.victor')).toHaveCount(1);
  await expect(page.getByRole('dialog')).toContainText('Checkmate.');
});
