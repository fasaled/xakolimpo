import { expect, test, type APIRequestContext } from '@playwright/test';
import { DEFAULT_ORIGIN } from '../../src/lib/seo/origin';
import { openFresh } from './helpers';

// What search engines, link previews and AI agents read (PLAN.md §7 quater): the HTML as served,
// before any JavaScript runs, and what the app does with it once it starts.

const ORIGIN = (process.env.SITE_URL ?? DEFAULT_ORIGIN).replace(/\/$/, '');

/** The page as a crawler without JavaScript gets it. */
async function raw(request: APIRequestContext, path: string): Promise<string> {
  const response = await request.get(path);
  expect(response.status(), path).toBe(200);
  return response.text();
}

const meta = (html: string, attr: 'name' | 'property', key: string) =>
  html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1] ?? null;

test('the home page says what the app is, in plain HTML, with its structured data', async ({ request }) => {
  const html = await raw(request, './');
  expect(html).toContain('<title>Ajedrez sin internet con rivales del Olimpo · Xakolimpo</title>');
  expect(meta(html, 'name', 'description')).toMatch(/sin conexión.*del Mortal a Zeus/);
  expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/" />`);
  expect(html).not.toContain('noindex');
  expect(meta(html, 'property', 'og:image')).toBe(`${ORIGIN}/og-image.jpg`);
  expect(meta(html, 'property', 'og:url')).toBe(`${ORIGIN}/`);
  expect(meta(html, 'name', 'twitter:card')).toBe('summary_large_image');

  // Readable without JavaScript: a heading and what the app offers.
  expect(html).toMatch(/<h1>Xakolimpo<span>Ajedrez sin internet con rivales del Olimpo<\/span><\/h1>/);
  expect(html.match(/<li>/g)).toHaveLength(4);

  const json = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1];
  expect(json).toBeTruthy();
  const graph = (JSON.parse(json!) as { '@graph': { '@type': string | string[]; url?: string }[] })['@graph'];
  const app = graph.find((node) => [node['@type']].flat().includes('WebApplication'));
  expect(app).toMatchObject({ url: `${ORIGIN}/`, isAccessibleForFree: true, operatingSystem: 'Any' });
  expect(graph.map((node) => node['@type']).flat()).toEqual(
    expect.arrayContaining(['WebSite', 'WebApplication', 'VideoGame', 'SoftwareSourceCode']),
  );
});

test('the screens that show the player’s own state ask not to be listed, each with its title', async ({
  request,
}) => {
  const screens = {
    'setup/': 'Elige rival',
    'play/': 'Partida',
    'games/': 'Partidas',
    'games/review/': 'Revisión',
    'pair/': 'Emparejar',
    'friends/': 'Amigos',
    'editor/': 'Tablero libre',
  };
  for (const [path, title] of Object.entries(screens)) {
    const html = await raw(request, `./${path}`);
    expect(html, path).toContain(`<title>${title} · Xakolimpo</title>`);
    expect(meta(html, 'name', 'robots'), path).toBe('noindex');
    expect(html, path).not.toContain('rel="canonical"');
    expect(html, path).not.toContain('id="intro"');
  }
});

test('robots.txt, the sitemap and llms.txt welcome crawlers and point to the home page', async ({
  request,
}) => {
  const robots = await raw(request, './robots.txt');
  expect(robots).toMatch(/^User-agent: \*\nAllow: \/$/m);
  expect(robots).toContain('User-agent: GPTBot');
  expect(robots).toContain('User-agent: ClaudeBot');
  expect(robots).not.toMatch(/Disallow/);
  expect(robots).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);

  const sitemap = await raw(request, './sitemap.xml');
  expect(sitemap.match(/<loc>(.*?)<\/loc>/g)).toEqual([`<loc>${ORIGIN}/</loc>`]);

  const llms = await raw(request, './llms.txt');
  expect(llms).toMatch(/^# Xakolimpo\n/);
  expect(llms).toContain(`Play: ${ORIGIN}/`);
  expect(llms).toContain('10. Zeus: The engine at full strength.');
});

test('the share image is there, at the size the page announces', async ({ request }) => {
  const response = await request.get('./og-image.jpg');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toBe('image/jpeg');
  const jpeg = await response.body();
  // The frame header (SOF0 or SOF2) holds the height and then the width.
  let at = 2;
  while (jpeg[at + 1] !== 0xc0 && jpeg[at + 1] !== 0xc2) at += 2 + jpeg.readUInt16BE(at + 2);
  expect([jpeg.readUInt16BE(at + 7), jpeg.readUInt16BE(at + 5)]).toEqual([1200, 630]);
  expect(jpeg.length).toBeLessThan(300_000);
});

test('before the app starts, the introduction reads whole with large text on a small phone', async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true });
  // The app's scripts never arrive, as on a slow network or with JavaScript off; its styles do.
  await context.route('**/_app/**/*.js', (route) => route.abort());
  const page = await context.newPage();
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  const intro = page.locator('#intro');
  await expect(intro.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /^Cinzel/);
  const box = await intro.evaluate((el) => ({
    across: el.scrollWidth - el.clientWidth,
    down: el.scrollHeight - el.clientHeight,
    scrolls: getComputedStyle(el).overflowY,
  }));
  expect(box.across).toBe(0);
  expect(box.down).toBeGreaterThan(0);
  expect(box.scrolls).toBe('auto');
  await context.close();
});

test.describe('once the app starts', () => {
  test.use({ locale: 'en-US' });

  test('the introduction gives way to the app, and the title follows the screen', async ({ page }) => {
    await openFresh(page);
    await expect(page.locator('#intro')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Xakolimpo');
    await expect(page).toHaveTitle('Offline chess with rivals from Mount Olympus · Xakolimpo');

    await page.getByRole('button', { name: /^Games/ }).click();
    await expect(page).toHaveTitle('Games · Xakolimpo');
    // The title changes as soon as the screen does; the address follows a moment later.
    await expect(page).toHaveURL(/\/games\/$/);
    await page.goBack();
    await expect(page).toHaveTitle('Offline chess with rivals from Mount Olympus · Xakolimpo');
  });
});
