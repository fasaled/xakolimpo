import { expect, test, type Page } from '@playwright/test';
import { openFresh, settleScreen } from './helpers';

async function startBotGame(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Play the bot/ }).click();
  const learning = page.getByRole('button', { name: "I'm learning" });
  const start = page.getByRole('button', { name: /^Start/ });
  await expect(learning.or(start)).toBeVisible();
  if (await learning.isVisible()) await learning.click();
  await start.click();
  await settleScreen(page);
}

type Hook = {
  settings: { view: string; backdrop: string };
  react: (kind: string) => void;
};
const hook = (page: Page, run: (c: Hook) => void) =>
  page.evaluate((body) => new Function('c', body)(window.__xakolimpo), `(${run.toString()})(c)`);

test('the bot stands across the table in perspective, and reacts', async ({ page }) => {
  await openFresh(page);
  await startBotGame(page);
  const figure = page.locator('.table .opponent');
  await expect(figure).toHaveCount(1);
  // Above the board: the figure's top is higher than the board's.
  const f = await figure.boundingBox();
  const b = await page.locator('.board-box').boundingBox();
  expect(f && b && f.y < b.y).toBe(true);

  await hook(page, (c) => c.react('gasp'));
  await expect(figure.locator('.bot-react.gasp')).toHaveCount(1);
});

test('mated, the bot lets fall what it holds and slumps', async ({ page }) => {
  await openFresh(page);
  await startBotGame(page);
  const figure = page.locator('.table .opponent');
  await hook(page, (c) => c.react('defeat'));
  await expect(figure.locator('.bot-react.defeat')).toHaveCount(1);
  // Whatever this rung holds (BOT_DROPS) ends up moved.
  const drop = figure.locator('.drop').first();
  await expect(drop).toBeAttached();
  await expect
    .poll(() => drop.evaluate((el) => getComputedStyle(el).transform), { timeout: 5000 })
    .not.toBe('none');
});

test('without the Olympus backdrop there is no figure, and the portrait reacts instead', async ({ page }) => {
  await openFresh(page);
  await startBotGame(page);
  await hook(page, (c) => {
    c.settings.backdrop = 'plain';
  });
  await expect(page.locator('.table .opponent')).toHaveCount(0);
  await hook(page, (c) => c.react('ouch'));
  await expect(page.locator('.strip .avatar.portrait.bot-react.ouch')).toHaveCount(1);
});
