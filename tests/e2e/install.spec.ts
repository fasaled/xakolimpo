import { expect, test } from '@playwright/test';
import { openFresh } from './helpers';

test.use({ locale: 'en-US' });

test('on iOS the menu explains how to add the app to the home screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone-14', 'iOS only: other browsers have their own prompt');
  await openFresh(page);
  await page.getByRole('button', { name: /Install the app/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Install on iPhone or iPad' });
  await expect(dialog).toContainText('Add to Home Screen');
  await dialog.getByRole('button', { name: 'Got it' }).click();
  await expect(dialog).toBeHidden();
});
