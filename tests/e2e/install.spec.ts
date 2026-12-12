import { expect, test } from '@playwright/test';
import { openFresh, playFoolsMate } from './helpers';

test.use({ locale: 'en-US' });

test('on iOS, Settings explains how to add the app to the home screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone-14', 'iOS only: other browsers have their own prompt');
  await openFresh(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /Install the app/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Install on iPhone' });
  await expect(dialog).toContainText('Add to Home Screen');
  await expect(dialog.getByRole('listitem')).toHaveCount(4);
  await dialog.getByRole('button', { name: 'Got it' }).click();
  await expect(dialog).toBeHidden();
});

test('outside Safari on iOS it asks to open the page in Safari', async ({ browser }, info) => {
  test.skip(info.project.name !== 'iphone-14', 'iOS only');
  const context = await browser.newContext({
    locale: 'en-US',
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1',
  });
  const page = await context.newPage();
  await openFresh(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /Install the app/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Install on iPhone' });
  await expect(dialog).toContainText('open this page in Safari');
  await expect(dialog.getByRole('button', { name: 'Copy link' })).toBeVisible();
});

test('installing is suggested once, on the menu after the first finished game', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone-14', 'iOS only: the install prompt cannot be faked elsewhere');
  test.setTimeout(90_000);
  await openFresh(page);
  // Never on the main menu by itself.
  await expect(page.getByRole('button', { name: /Install/ })).toHaveCount(0);
  await playFoolsMate(page);
  await page.getByRole('button', { name: 'Back to menu' }).click();
  const toast = page.getByRole('status').filter({ hasText: 'Install Xakolimpo' });
  await expect(toast).toBeVisible();
  await toast.getByRole('button', { name: 'Not now' }).click();
  await expect(toast).toBeHidden();
  await playFoolsMate(page);
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await expect(page.getByText('Install Xakolimpo')).toHaveCount(0);
});
