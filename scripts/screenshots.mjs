// Captures README screenshots from a running preview server (npm run build && npm run preview).
// Usage: node scripts/screenshots.mjs [outDir] [locale] [light|dark]
import { chromium, devices } from '@playwright/test';

const out = process.argv[2] ?? 'docs/screenshots';
const locale = process.argv[3] ?? 'en-US';
const colorScheme = process.argv[4] === 'dark' ? 'dark' : 'light';
const base = process.env.BASE_URL ?? 'http://127.0.0.1:4173/';
const es = locale.startsWith('es');
const label = {
  vsBot: es ? 'Jugar contra el bot' : 'Play the bot',
  learning: es ? 'Estoy aprendiendo' : "I'm learning",
  start: es ? /Empezar partida/ : /Start game/,
};

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ ...devices['Pixel 7'], locale, colorScheme });
await page.goto(`${base}?e2e`);
await page.waitForTimeout(2000);
await page.screenshot({ path: `${out}/menu.png` });
await page.getByRole('button', { name: label.vsBot }).click();
await page.getByRole('button', { name: label.learning }).click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/levels.png` });
await page.getByRole('button', { name: label.start }).click();
await page.waitForTimeout(1200);

const tap = async (square) => {
  const p = await page.evaluate((s) => window.__xakolimpo.squareOnScreen(s), square);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(250);
};
for (const [from, to] of [
  ['e2', 'e4'],
  ['g1', 'f3'],
  ['f1', 'c4'],
]) {
  const before = await page.evaluate(() => window.__xakolimpo.view.plies);
  await tap(from);
  await tap(to);
  await page.waitForFunction((n) => window.__xakolimpo.view.plies >= n + 2, before, { timeout: 20_000 });
  await page.waitForTimeout(900);
}
await tap('d2');
await page.screenshot({ path: `${out}/game.png` });
await browser.close();
console.log(`Screenshots written to ${out}/`);
