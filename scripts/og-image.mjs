// Makes the picture shown when a link to the app is shared (static/og-image.jpg, 1200×630;
// PLAN.md §7 quater): the wordmark and what the app is, beside the real menu and a real game,
// captured from the app itself so the picture never drifts from what people find.
// Usage: npm run og
import { readFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';
import { createServer } from 'vite';

const OUT = 'static/og-image.jpg';
const LOCALE = 'es-ES';
const TEXT = {
  headline: 'Ajedrez sin internet con rivales del Olimpo',
  features: ['Sin conexión', 'Sin anuncios', 'Para uno o dos', 'Código abierto'],
  vsBot: /^Jugar contra el bot/,
  learning: 'Estoy aprendiendo',
  start: /^Empezar partida/,
};

const server = await createServer({ logLevel: 'error', server: { port: 5199, strictPort: true } });
await server.listen();
const base = 'http://localhost:5199/';
const browser = await chromium.launch();

try {
  // The app on a phone, light theme (the default follows the time of day).
  const phone = await browser.newPage({ ...devices['Pixel 7'], locale: LOCALE, colorScheme: 'light' });
  await phone.goto(`${base}?e2e`);
  await phone.waitForFunction(() => Boolean(window.__xakolimpo));
  await phone.evaluate(() => window.__xakolimpo.updateSettings({ theme: 'light' }));
  await phone.waitForTimeout(1500);
  const menu = await phone.screenshot();

  await phone.getByRole('button', { name: TEXT.vsBot }).click();
  await phone.getByRole('button', { name: TEXT.learning }).click();
  await phone.getByRole('button', { name: TEXT.start }).click();
  await phone.waitForTimeout(1200);
  for (const [from, to] of [
    ['e2', 'e4'],
    ['g1', 'f3'],
    ['f1', 'c4'],
  ]) {
    const before = await phone.evaluate(() => window.__xakolimpo.view.plies);
    await phone.locator(`[data-square="${from}"]`).click();
    await phone.locator(`[data-square="${to}"]`).click();
    await phone.waitForFunction((n) => window.__xakolimpo.view.plies >= n + 2, before, { timeout: 20_000 });
    await phone.waitForTimeout(900);
  }
  const game = await phone.screenshot();

  // The card, drawn with the app's own fonts and colours.
  const font = (pkg, file) =>
    readFileSync(`node_modules/@fontsource/${pkg}/files/${file}`).toString('base64');
  const png = (buffer) => `data:image/png;base64,${buffer.toString('base64')}`;
  const icon = readFileSync('static/pwa-192x192.png');
  const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await card.setContent(`<!doctype html>
<html><head><style>
  @font-face { font-family: Cinzel; font-weight: 700; src: url(data:font/woff2;base64,${font('cinzel', 'cinzel-latin-700-normal.woff2')}); }
  @font-face { font-family: Nunito; font-weight: 700; src: url(data:font/woff2;base64,${font('nunito', 'nunito-latin-700-normal.woff2')}); }
  @font-face { font-family: Nunito; font-weight: 800; src: url(data:font/woff2;base64,${font('nunito', 'nunito-latin-800-normal.woff2')}); }
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; overflow: hidden; position: relative;
    background: radial-gradient(circle at 78% 40%, #fffdf9 0, #f4f0e8 55%, #ebe4d6 100%);
    color: #1b2b34; font-family: Nunito; }
  .text { position: absolute; left: 72px; top: 0; bottom: 0; width: 560px;
    display: flex; flex-direction: column; justify-content: center; gap: 26px; }
  .brand { display: flex; align-items: center; gap: 22px; }
  .brand img { width: 92px; height: 92px; border-radius: 22px; box-shadow: 0 6px 18px #1b2b3426; }
  h1 { font-family: Cinzel; font-weight: 700; font-size: 74px; letter-spacing: 0.03em; line-height: 1; }
  p { font-weight: 800; font-size: 44px; line-height: 1.15; color: #0e5e6f; }
  ul { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 10px; }
  li { font-weight: 700; font-size: 24px; padding: 6px 16px; border-radius: 999px;
    background: #fffdf9; border: 1px solid #ddd4c3; color: #615a4e; }
  .phone { position: absolute; width: 270px; aspect-ratio: 1080 / 2400; border-radius: 34px;
    border: 9px solid #1b2b34; overflow: hidden; background: #1b2b34;
    box-shadow: 0 24px 50px #1b2b3440; }
  .phone img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
  .menu { left: 690px; top: 70px; transform: rotate(-5deg); }
  .game { left: 885px; top: 40px; transform: rotate(4deg); }
  .key { position: absolute; left: 0; right: 0; bottom: 0; height: 8px; background: #c8962e; opacity: 0.7; }
</style></head><body>
  <div class="text">
    <div class="brand"><img src="${png(icon)}" alt=""><h1>Xakolimpo</h1></div>
    <p>${TEXT.headline}</p>
    <ul>${TEXT.features.map((f) => `<li>${f}</li>`).join('')}</ul>
  </div>
  <div class="phone menu"><img src="${png(menu)}" alt=""></div>
  <div class="phone game"><img src="${png(game)}" alt=""></div>
  <div class="key"></div>
</body></html>`);
  await card.evaluate(() => document.fonts.ready);
  await card.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
  console.log(`Share image written to ${OUT}`);
} finally {
  await browser.close();
  await server.close();
}
