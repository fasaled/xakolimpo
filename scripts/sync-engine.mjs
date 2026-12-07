// Copies the Stockfish lite single-threaded WASM build from node_modules into
// public/engine/ so Vite serves it as a static asset and the service worker
// can precache it. The copied files are build artifacts (git-ignored).
import { copyFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'node_modules', 'stockfish', 'bin');
const outDir = join(root, 'public', 'engine');
const files = [
  ['stockfish-19-lite-single.js', 'stockfish.js'],
  ['stockfish-19-lite-single.wasm', 'stockfish.wasm'],
  [join('..', 'Copying.txt'), 'COPYING.txt'],
];

mkdirSync(outDir, { recursive: true });
for (const [from, to] of files) {
  const src = join(srcDir, from);
  const dest = join(outDir, to);
  if (!existsSync(src)) throw new Error(`Missing engine file: ${src}. Run npm install.`);
  if (existsSync(dest) && statSync(dest).size === statSync(src).size) continue;
  copyFileSync(src, dest);
  console.log(`engine: ${from} -> public/engine/${to}`);
}
