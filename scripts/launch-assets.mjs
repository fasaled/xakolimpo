// Launch screens and the plain ("any") app icons, made after `pwa-assets-generator` (npm run icons).
//  - iOS launch screens: the knight alone (assets/splash.svg) on the app's own background, light
//    and dark, so opening the app flows straight into its first screen.
//  - The "any" icons, which Android draws on its launch screen and some launchers show as they
//    are: the app icon with rounded corners, transparent outside. The home screen on Android uses
//    the maskable icon, which the system crops itself.
import { readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import sharp from 'sharp';

const LIGHT = '#f4f0e8';
const DARK = '#161412';
/** Portrait screens in CSS px and their pixel ratio (current iPhones, the 4.7" SE and an iPad). */
const SCREENS = [
  [440, 956, 3],
  [402, 874, 3],
  [420, 912, 3],
  [430, 932, 3],
  [393, 852, 3],
  [390, 844, 3],
  [375, 812, 3],
  [375, 667, 2],
  [820, 1180, 2],
];
/** The knight's width as a share of the screen's width (a little larger than the old icon, which brought its own frame). */
const KNIGHT = 0.36;

// The generator writes next to its source: move what it made to static/. The plain icons are
// made again below, rounded.
for (const f of readdirSync('assets')) {
  if (!/\.(png|ico)$/.test(f)) continue;
  if (f.startsWith('pwa-')) rmSync(`assets/${f}`);
  else renameSync(`assets/${f}`, `static/${f}`);
}
for (const f of readdirSync('static')) if (f.startsWith('apple-splash-')) rmSync(`static/${f}`);

const splash = readFileSync('assets/splash.svg');
const links = [];
for (const [w, h, ratio] of SCREENS) {
  const width = w * ratio;
  const height = h * ratio;
  const knight = await sharp(splash, { density: 600 })
    .resize({ width: Math.round(width * KNIGHT) })
    .png()
    .toBuffer();
  for (const [scheme, background] of [
    ['light', LIGHT],
    ['dark', DARK],
  ]) {
    const name = `apple-splash-${scheme}-${width}x${height}.png`;
    await sharp({ create: { width, height, channels: 3, background } })
      .composite([{ input: knight, gravity: 'center' }])
      .png({ compressionLevel: 9, quality: 80 })
      .toFile(`static/${name}`);
    const media =
      `screen and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${ratio})` +
      ` and (orientation: portrait) and (prefers-color-scheme: ${scheme})`;
    links.push(
      `    <link rel="apple-touch-startup-image" media="${media}" href="%sveltekit.assets%/${name}" />`,
    );
  }
}

// The launch screens' links in src/app.html, between the two markers.
const html = readFileSync('src/app.html', 'utf8');
const start = '    <!-- launch screens -->\n';
const end = '    <!-- /launch screens -->\n';
const a = html.indexOf(start);
const b = html.indexOf(end);
if (a < 0 || b < 0) throw new Error('src/app.html: launch screen markers not found');
const updated = html.slice(0, a + start.length) + links.join('\n') + '\n' + html.slice(b);
writeFileSync(
  'src/app.html',
  await format(updated, { ...(await resolveConfig('src/app.html')), filepath: 'src/app.html' }),
);

// Rounded "any" icons: an iOS-like corner (about 22 % of the side).
const icon = readFileSync('assets/icon.svg');
for (const size of [64, 192, 512]) {
  const r = Math.round(size * 0.22);
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" ry="${r}"/></svg>`,
  );
  await sharp(icon, { density: Math.max(72, ((72 * size) / 512) * 2) })
    .resize(size, size)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png({ compressionLevel: 9 })
    .toFile(`static/pwa-${size}x${size}.png`);
}
console.log(`Launch screens: ${links.length}. Rounded icons: 3.`);
