import { expect, test, type Page } from '@playwright/test';
import { openFresh, reloadApp } from './helpers';

test.use({ locale: 'en-US' });

/** The scenery's running animations (styles.css, scenery-*). */
const moving = (page: Page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((a) => a instanceof CSSAnimation && a.animationName.startsWith('scenery-')).length,
  );

test('the scenery moves by default, and stops when switched off', async ({ page }) => {
  await openFresh(page);
  await expect(page.locator('html')).toHaveAttribute('data-scenery', 'live');
  await expect.poll(() => moving(page)).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Settings' }).click();
  const toggle = page.getByRole('switch', { name: 'Animated scenery' });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('data-scenery', 'still');
  await expect.poll(() => moving(page)).toBe(0);

  // Remembered.
  await reloadApp(page);
  await expect(page.locator('html')).toHaveAttribute('data-scenery', 'still');
  expect(await moving(page)).toBe(0);
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the scenery stays still even when switched on', async ({ page }) => {
    await openFresh(page);
    await expect(page.locator('html')).toHaveAttribute('data-scenery', 'live');
    expect(await moving(page)).toBe(0);
  });
});
