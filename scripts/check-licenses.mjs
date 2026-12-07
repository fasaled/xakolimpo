// Fails if any locked npm package uses a license outside the GPL-3.0-compatible allowlist.
// Build-only tools (sharp/libvips, lightningcss…) are included: they must at least be
// redistributable alongside a GPL project, even though they never reach dist/.
import { readFileSync } from 'node:fs';

const ALLOWED = new Set([
  'MIT',
  'ISC',
  '0BSD',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  'BlueOak-1.0.0',
  'MPL-2.0',
  'OFL-1.1',
  'CC0-1.0',
  'CC-BY-4.0',
  'LGPL-3.0-or-later',
  'GPL-3.0',
  'GPL-3.0-or-later',
]);

/** Accepts SPDX expressions made of allowed ids joined by AND/OR. */
function isAllowed(expr) {
  const ids = expr
    .replace(/[()]/g, ' ')
    .split(/\s+(?:AND|OR)\s+|\s+/)
    .filter(Boolean);
  return ids.length > 0 && ids.every((id) => ALLOWED.has(id));
}

const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
const problems = [];
let count = 0;
for (const [path, meta] of Object.entries(lock.packages)) {
  if (!path) continue;
  count++;
  const license = typeof meta.license === 'string' ? meta.license : undefined;
  if (!license || !isAllowed(license))
    problems.push(`${path.replace(/^.*node_modules\//, '')}: ${license ?? 'unknown'}`);
}

if (problems.length) {
  console.error(`License check failed for ${problems.length} package(s):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`License check passed: ${count} packages.`);
