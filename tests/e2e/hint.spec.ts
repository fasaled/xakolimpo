import { expect, test } from '@playwright/test';
import { openFresh, plies, tapSquare } from './helpers';

test.use({ locale: 'en-US' });

test('the hint points out a move, which can then be played', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: 'Play the bot' }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await page.getByRole('radio', { name: /White/ }).check({ force: true });
  await page.getByRole('button', { name: /Start game/ }).click();

  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.getByText(/^Hint: /)).toBeVisible({ timeout: 20_000 });
  const ring = page.locator('.hint-ring');
  await expect(ring).toHaveCount(1);
  const target = await ring.locator('xpath=..').getAttribute('data-square');
  await tapSquare(page, target!);
  await expect.poll(() => plies(page)).toBeGreaterThan(0);
  await expect(ring).toHaveCount(0);
});
