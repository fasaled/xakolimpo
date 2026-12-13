// Opens the built Xakolimpo on a simulated phone, the way a player holds it, for the user review.
//
// Write small scripts in the run folder that import this file by absolute path (Node then finds
// @playwright/test in the repository's node_modules):
//
//   import { phone, two } from '/abs/path/.claude/skills/user-review/scripts/phone.mjs';
//   const p = await phone({ device: 'iPhone 14', locale: 'en-GB', colorScheme: 'dark' });
//   await p.page.getByRole('button', { name: 'Play the bot' }).click();
//   await p.shot('screenshots/h-001-1.png');
//   console.log(p.log);           // console errors and warnings, page errors, outside requests
//   await p.reopen();             // close the app and open it again (storage kept)
//   await p.close();
//
// Serve the build first: `npm run build && npm run preview -- --host 127.0.0.1 --port 4173`.
//
// The controller hook. With `hook: true` (default) the app opens with `?e2e`, which exposes the
// app's controller as `window.__xakolimpo` for the tab. Use it to ARRANGE or READ state (e.g.
// `p.page.evaluate(() => window.__xakolimpo.screen)`), never to perform the action under review:
// players only have taps. Useful arrangements:
//   - A fixed date and time zone: `time` and `timezoneId` options (theme «Automática», sun, moon).
//   - A slow device: `slowEngine: 20000` stores 20 000 nodes/s and stops the engine from loading,
//     so it cannot measure itself faster (the bot then plays its weakest fallback: say so). The
//     console then shows «Stockfish failed to start»: expected here, not a finding.
//   - Offline: `await p.context.setOffline(true)` after the first load.
//   - Reduced motion and large text: `reducedMotion: 'reduce'`, then
//     `p.page.addStyleTag({ content: 'html { font-size: 200% }' })`.
//
// Storage keys (localStorage, each value wrapped as {v: 1, data}): xakolimpo:settings, :session,
// :progress, :friends, :editor, :engine-speed. `fresh: true` (default) starts with empty storage.
import { chromium, devices } from '@playwright/test';

export const BASE = process.env.REVIEW_URL ?? 'http://127.0.0.1:4173/';

/**
 * One device. Chromium with the device's size, touch and user agent (WebKit is not set up on this
 * machine; say so in the coverage section when Safari-only behaviour matters).
 */
export async function phone({
  device = 'Pixel 7',
  locale = 'es-ES',
  colorScheme = 'light',
  reducedMotion = 'no-preference',
  timezoneId = 'Europe/Madrid',
  time = null,
  fresh = true,
  hook = true,
  slowEngine = null,
  browser = null,
} = {}) {
  const own = !browser;
  const b = browser ?? (await chromium.launch());
  const { defaultBrowserType: _ignored, ...profile } = devices[device];
  const context = await b.newContext({ ...profile, locale, colorScheme, reducedMotion, timezoneId });
  const log = [];
  const origin = new URL(BASE).origin;

  if (slowEngine) await context.route('**/engine/**', (route) => route.abort());
  await context.addInitScript(
    ({ fresh, slowEngine }) => {
      // Once per device, not on every reload: later visits keep what the app stored.
      if (localStorage.getItem('review:started')) return;
      if (fresh) localStorage.clear();
      if (slowEngine) localStorage.setItem('xakolimpo:engine-speed', JSON.stringify({ v: 1, data: slowEngine }));
      localStorage.setItem('review:started', '1');
    },
    { fresh, slowEngine },
  );

  const watch = (page) => {
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') log.push(`[${m.type()}] ${m.text()}`);
    });
    page.on('pageerror', (e) => log.push(`[pageerror] ${e.message}`));
    page.on('request', (r) => {
      if (!r.url().startsWith(origin) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) {
        log.push(`[network] ${r.method()} ${r.url()}`);
      }
    });
  };

  const open = async (path = '') => {
    const page = await context.newPage();
    watch(page);
    if (time) await page.clock.setFixedTime(new Date(time));
    const url = new URL(path, BASE);
    if (hook) url.searchParams.set('e2e', '');
    await page.goto(url.href);
    // The app boots after the load event; with the hook, wait until it is up.
    if (hook) await page.waitForFunction(() => Boolean(window.__xakolimpo), null, { timeout: 15_000 });
    else await page.waitForLoadState('networkidle');
    return page;
  };

  const handle = {
    context,
    log,
    page: await open(),
    /** Screenshot of what the player sees now. */
    shot: (path) => handle.page.screenshot({ path }),
    /** Reload, as the player pulling down or the browser restoring the tab. */
    reload: async () => {
      await handle.page.reload();
      if (hook) await handle.page.waitForFunction(() => Boolean(window.__xakolimpo));
    },
    /** Close the app and open it again at `path` (default the front door); storage is kept. */
    reopen: async (path = '') => {
      await handle.page.close();
      handle.page = await open(path);
    },
    close: async () => {
      await context.close();
      if (own) await b.close();
    },
  };
  return handle;
}

/** Two devices on the same browser, for pairing (see tests/e2e/two-devices.spec.ts for the flow). */
export async function two(a = {}, b = {}) {
  const browser = await chromium.launch();
  const first = await phone({ ...a, browser });
  const second = await phone({ device: 'iPhone 14', ...b, browser });
  return {
    a: first,
    b: second,
    close: async () => {
      await first.close();
      await second.close();
      await browser.close();
    },
  };
}
