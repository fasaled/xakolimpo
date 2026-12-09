/** One third-party component and its licence, as listed in licenses.txt. */
export interface LicenseEntry {
  name: string;
  version: string;
  license: string;
  text: string;
}

/**
 * Reads licenses.txt (scripts/sync-notices.mjs): an introduction, then for each component a
 * rule, a `name version (licence): use` line, another rule and the licence text.
 */
export function parseLicenses(file: string): LicenseEntry[] {
  const blocks = file.replace(/\r\n/g, '\n').split(/\n-{20,}\n/);
  const entries: LicenseEntry[] = [];
  for (let i = 1; i + 1 < blocks.length; i += 2) {
    const head = /^(\S+) (\S+) \(([^)]+)\)/.exec((blocks[i] ?? '').trim());
    if (head?.[1] && head[2] && head[3])
      entries.push({ name: head[1], version: head[2], license: head[3], text: (blocks[i + 1] ?? '').trim() });
  }
  return entries;
}

// Starts a list item: a line that must keep its break. (Headings stand alone or open a paragraph.)
const LINE_START = /^\s*(\d+\.|\(?[a-z0-9]\)|[-*•])\s/;

/**
 * Licence files are hard-wrapped at ~80 columns, which a phone re-wraps into ragged lines. Join
 * each paragraph's lines into one so the text flows, keeping the breaks that start list items.
 */
export function paragraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n[ \t]*\n/)
    .map((block) =>
      block
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .reduce((out, line, i) => (i === 0 ? line : out + (LINE_START.test(line) ? '\n' : ' ') + line), ''),
    )
    .filter(Boolean);
}
