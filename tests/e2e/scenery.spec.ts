import { expect, test, type Page } from '@playwright/test';
import { openFresh, reloadApp } from './helpers';

test.use({ locale: 'en-US' });

/** The scenery's running animations (styles.css, scenery-*, and the backdrop's own, bd-*). */
const moving = (page: Page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((a) => a instanceof CSSAnimation && /(^scenery-|bd-)/.test(a.animationName)).length,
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

test('behind the board the scenery moves too, in both views, and the board casts its shadow', async ({
  page,
}) => {
  await openFresh(page);
  await page.getByRole('button', { name: 'Play the bot' }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await page.getByRole('button', { name: /Start game/ }).click();
  await expect(page.locator('.backdrop')).toBeVisible();
  await expect.poll(() => moving(page)).toBeGreaterThan(3);

  // One shadow for the tilted board, another for the flat one.
  const shadows = page.locator('.backdrop .board-shadow');
  await expect(shadows.nth(0)).toHaveClass(/\bon\b/);
  await expect(shadows.nth(1)).not.toHaveClass(/\bon\b/);
  await page.evaluate(() => {
    const c = (window as unknown as { __xakolimpo: { settings: { view: string } } }).__xakolimpo;
    c.settings.view = 'flat';
  });
  await expect(shadows.nth(1)).toHaveClass(/\bon\b/);
  await expect(shadows.nth(0)).not.toHaveClass(/\bon\b/);
  await expect.poll(() => moving(page)).toBeGreaterThan(3);

  // Switched off (as Settings does, on the page's root), everything stops.
  await page.evaluate(() => (document.documentElement.dataset.scenery = 'still'));
  await expect.poll(() => moving(page)).toBe(0);
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the scenery stays still even when switched on', async ({ page }) => {
    await openFresh(page);
    await expect(page.locator('html')).toHaveAttribute('data-scenery', 'live');
    expect(await moving(page)).toBe(0);
  });
});
