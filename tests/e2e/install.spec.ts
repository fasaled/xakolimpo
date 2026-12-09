import { expect, test } from '@playwright/test';
import { openFresh } from './helpers';

test.use({ locale: 'en-US' });

test('on iOS the menu explains how to add the app to the home screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone-14', 'iOS only: other browsers have their own prompt');
  await openFresh(page);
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
  await page.getByRole('button', { name: /Install the app/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Install on iPhone' });
  await expect(dialog).toContainText('open this page in Safari');
  await expect(dialog.getByRole('button', { name: 'Copy link' })).toBeVisible();
});
