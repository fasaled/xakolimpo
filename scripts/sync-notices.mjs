// Writes static/licenses.txt: the licence of every third-party component that ships in dist/,
// copied from node_modules so it always matches the installed versions. Minified bundles lose
// their licence comments, and MIT, BSD, Apache and OFL all ask for the notice to travel with
// the software. A build artifact (git-ignored); Settings › Licences shows it, one block per
// component: a rule, `name version (licence): use`, a rule, then the text (src/lib/ui/licenses.ts).
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'static', 'licenses.txt');

/** Shipped packages and what each is for (see THIRD_PARTY_NOTICES.md). */
const COMPONENTS = [
  ['stockfish', 'Chess engine (source: https://github.com/official-stockfish/Stockfish)'],
  ['chess.js', 'Move generation and rules'],
  ['svelte', 'UI framework (compiled runtime)'],
  ['@sveltejs/kit', 'App framework: screens, navigation and the service worker (runtime)'],
  ['uqr', 'Draws the pairing QR codes'],
  ['jsqr', 'Reads the pairing QR codes'],
  ['@vercel/analytics', 'Anonymous visit counts, only in builds made on Vercel'],
  ['@fontsource/nunito', 'Nunito, the interface font'],
  ['@fontsource/cinzel', "Cinzel, the app's name on the main menu"],
];

// While the repository is private the app says nothing about its own licence; one switch,
// SOURCE_PUBLIC in src/lib/ui/links.ts, turns on this line and the Settings rows together.
const links = readFileSync(join(root, 'src', 'lib', 'ui', 'links.ts'), 'utf8');
const sourcePublic = /SOURCE_PUBLIC\s*=\s*true/.test(links);
const sourceUrl = /SOURCE_URL\s*=\s*'([^']+)'/.exec(links)?.[1];

const rule = '-'.repeat(72);
const parts = ['Xakolimpo: third-party licences', ''];
if (sourcePublic)
  parts.push(
    'Xakolimpo is free software under the GNU General Public License, version 3 or later;',
    `its source code is at ${sourceUrl}.`,
    '',
  );
parts.push('The components it is built with and their licences follow.');

for (const [name, use] of COMPONENTS) {
  const dir = join(root, 'node_modules', name);
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.md|\.txt)?$/i.test(f));
  if (!file) throw new Error(`No licence file in ${dir}. Run npm install.`);
  const text = readFileSync(join(dir, file), 'utf8').trim();
  parts.push('', rule, `${name} ${pkg.version} (${pkg.license}): ${use}`, rule, '', text);
}

const content = `${parts.join('\n')}\n`;
if (!existsSync(out) || readFileSync(out, 'utf8') !== content) {
  writeFileSync(out, content);
  console.log('notices: static/licenses.txt');
}
