// Piece legibility check (PLAN.md §4): every piece must be identifiable in a 360 px wide
// screenshot, in greyscale and blurred. Needs a running preview server.
// Usage: node scripts/legibility.mjs [outDir] [--perspective]
// With --perspective the check runs on the tilted board against the bot, on the far half, where
// pieces are smallest.
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const perspective = args.includes('--perspective');
const out =
  args.find((a) => !a.startsWith('--')) ?? `artifacts/legibility${perspective ? '-perspective' : ''}`;
const base = process.env.BASE_URL ?? 'http://127.0.0.1:4173/';

// Every piece type on both square colours, both sides, in the middle of the board.
const ROWS = (perspective ? [8, 7, 6, 5] : [6, 5, 4, 3]).map((rank, i) => ({
  rank,
  color: i % 2 ? 'w' : 'b',
}));
const TYPES = ['p', 'n', 'b', 'r', 'q', 'k', 'p', 'n'];
const pieces = ROWS.flatMap(({ rank, color }, row) =>
  TYPES.map((type, file) => ({
    square: `${'abcdefgh'[file]}${rank}`,
    type: row % 2 ? TYPES[(file + 2) % 8] : type,
    color,
  })),
);

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 360, height: 740 },
  deviceScaleFactor: 2,
  locale: 'en-US',
});
await page.goto(`${base}?e2e`);
if (perspective) {
  await page.getByRole('button', { name: /^Play the bot/ }).click();
  await page.getByRole('button', { name: "I'm learning" }).click();
  await page.getByRole('button', { name: /^Start/ }).click();
} else {
  await page.getByRole('button', { name: /^Two players/ }).click();
  await page.getByRole('button', { name: 'Start the game' }).click();
}
await page.waitForTimeout(800);
for (const style of ['marble', 'pottery', 'lapis', 'kids']) {
  await page.evaluate(
    ([list, style]) => {
      const c = window.__xakolimpo;
      c.updateSettings({ pieceStyle: style, view: 'perspective' });
      c.pieces = list.map((p, i) => ({ id: 10_000 + i, ...p }));
      document.querySelector('.board').style.filter = '';
    },
    [pieces, style],
  );
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${style}-colour.png` });
  await page.evaluate(() => {
    document.querySelector('.board').style.filter = 'grayscale(1) blur(1.5px)';
  });
  await page.screenshot({ path: `${out}/${style}-grey-blur.png` });
}
await browser.close();
console.log(`Legibility shots in ${out}/`);
