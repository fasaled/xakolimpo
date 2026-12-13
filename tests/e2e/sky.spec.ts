import { expect, test, type Page } from '@playwright/test';
import { openFresh, reloadApp } from './helpers';

// Madrid, where the sun rises at 06:45 and sets at 21:48 on 21 June (CEST).
test.use({ locale: 'en-US', timezoneId: 'Europe/Madrid' });

const at = (time: string) => new Date(`2026-06-21T${time}:00+02:00`);
const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);
/** Where the hero's sun or moon stands, from its CSS transform. */
const body = (page: Page) => page.locator('.hero .body').evaluate((g) => getComputedStyle(g).transform);

test('by default the theme follows the sun: light by day, dark by night', async ({ page }) => {
  await page.clock.setFixedTime(at('09:00'));
  await openFresh(page);
  expect(await theme(page)).toBe('light');
  const morning = await body(page);

  await page.clock.setFixedTime(at('16:00'));
  await reloadApp(page);
  expect(await theme(page)).toBe('light');
  // The sun has crossed the sky.
  expect(await body(page)).not.toBe(morning);
  await expect(page.locator('.hero .glow')).toHaveCSS('opacity', '0');

  // Just before sunset the sky glows.
  await page.clock.setFixedTime(at('21:40'));
  await reloadApp(page);
  expect(await theme(page)).toBe('light');
  expect(
    Number(await page.locator('.hero .glow').evaluate((r) => getComputedStyle(r).opacity)),
  ).toBeGreaterThan(0.5);

  await page.clock.setFixedTime(at('23:30'));
  await reloadApp(page);
  expect(await theme(page)).toBe('dark');
  await expect(page.locator('.hero .moon')).toBeVisible();
});

test('the other themes keep the sun still', async ({ page }) => {
  await page.clock.setFixedTime(at('23:30'));
  await openFresh(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Light', { exact: true }).click();
  await page.keyboard.press('Escape');
  expect(await theme(page)).toBe('light');
  await expect(page.locator('.hero .sun')).toBeVisible();
});
