// Piece legibility check (PLAN.md §4): every piece must be identifiable in a 360 px wide
// screenshot, in greyscale and blurred. Needs a running preview server.
// Usage: node scripts/legibility.mjs [outDir]
import { chromium } from '@playwright/test';

const out = process.argv[2] ?? 'artifacts/legibility';
const base = process.env.BASE_URL ?? 'http://127.0.0.1:4173/';

// Every piece type on both square colours, both sides, in the middle of the board.
const ROWS = [
  { rank: 6, color: 'b' },
  { rank: 5, color: 'w' },
  { rank: 4, color: 'b' },
  { rank: 3, color: 'w' },
];
const TYPES = ['p', 'n', 'b', 'r', 'q', 'k', 'p', 'n'];
const pieces = ROWS.flatMap(({ rank, color }, row) =>
  TYPES.map((type, file) => ({
    square: `${'abcdefgh'[file]}${rank}`,
    type: row % 2 ? TYPES[(file + 2) % 8] : type,
    color,
  })),
);

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({
  viewport: { width: 360, height: 740 },
  deviceScaleFactor: 2,
  locale: 'en-US',
});
await page.goto(`${base}?e2e`);
await page.getByRole('button', { name: /Two players/ }).click();
await page.waitForTimeout(800);
await page.evaluate((list) => {
  const c = window.__xakolimpo;
  c.scene.setPieces(list);
  c.scene.setHighlights();
}, pieces);
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/colour.png` });
await page.evaluate(() => {
  document.querySelector('canvas').style.filter = 'grayscale(1) blur(1.5px)';
});
await page.waitForTimeout(100);
await page.screenshot({ path: `${out}/grey-blur.png` });
await browser.close();
console.log(`Legibility shots in ${out}/`);
