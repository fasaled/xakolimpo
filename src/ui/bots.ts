import type { LevelId } from '../core/levels';
import type { Shape } from './pieces';

/**
 * A portrait for each rung of the bot's ladder, drawn like the pieces (PLAN.md §4 quater): the
 * same viewBox (0 0 100 120), the same base, the same roles and so the same colours in every
 * style. Each is a bust on the pieces' plinth, told apart by what it wears or carries, from the
 * bare-headed mortal to Zeus with his thunderbolt. No faces, as the pieces have none.
 */

const r = (v: number) => Math.round(v * 10) / 10;
const circle = (cx: number, cy: number, rad: number) =>
  `M${cx - rad} ${cy}a${rad} ${rad} 0 1 0 ${2 * rad} 0a${rad} ${rad} 0 1 0 ${-2 * rad} 0z`;

/** The pieces' plinth. */
const BASE: Shape[] = [
  ['body', 'M20 114h60c3 0 4-2 3-5l-3-6H20l-3 6c-1 3 0 5 3 5z'],
  ['detail', 'M24 103h52l-2-5H26z'],
];

const SHOULDERS = 'M26 98c0-16 10-26 24-26s24 10 24 26z';
const HEAD = circle(50, 54, 14);
/** Short hair over the crown of the head. */
const HAIR = 'M36 52c-1-12 5-20 14-20s15 8 14 20c-4-5-9-7-14-7s-10 2-14 7z';

/** A laurel leaf from (x, y), pointing at `angle` degrees. */
function leaf(x: number, y: number, angle: number, len = 8, width = 3): string {
  const a = (angle * Math.PI) / 180;
  const tx = x + Math.cos(a) * len;
  const ty = y + Math.sin(a) * len;
  const nx = -Math.sin(a) * width;
  const ny = Math.cos(a) * width;
  const mx = (x + tx) / 2;
  const my = (y + ty) / 2;
  return `M${r(x)} ${r(y)}Q${r(mx + nx)} ${r(my + ny)} ${r(tx)} ${r(ty)}Q${r(mx - nx)} ${r(my - ny)} ${r(x)} ${r(y)}z`;
}

/** A wreath round the head: leaves on both sides, pointing up towards the brow's middle. */
function wreath(cx: number, cy: number, radius: number): string {
  let d = '';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const deg = side < 0 ? 200 + i * 22 : 340 - i * 22;
      const a = (deg * Math.PI) / 180;
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      // Each leaf follows the head round, towards the top.
      d += leaf(x, y, deg + (side < 0 ? 70 : -70));
    }
  }
  return d;
}

/** Rays round the head, as on a radiate crown. */
function rays(cx: number, cy: number, from: number, to: number): string {
  let d = '';
  for (let i = 0; i < 7; i++) {
    const deg = 195 + 25 * i;
    const a = (deg * Math.PI) / 180;
    const half = (4 * Math.PI) / 180;
    const p = (rad: number, da: number) =>
      `${r(cx + Math.cos(a + da) * rad)} ${r(cy + Math.sin(a + da) * rad)}`;
    d += `M${p(from, -half)}L${p(to, 0)}L${p(from, half)}z`;
  }
  return d;
}

/** A lion's mane round the face: tufts from one shoulder over the head to the other. */
function mane(cx: number, cy: number, inner: number, outer: number): string {
  const n = 11;
  const from = (150 * Math.PI) / 180;
  const to = (390 * Math.PI) / 180;
  const p = (a: number, rad: number) => `${r(cx + Math.cos(a) * rad)} ${r(cy + Math.sin(a) * rad)}`;
  let d = `M${p(from, inner)}`;
  for (let i = 0; i < n; i++) {
    const a1 = from + ((to - from) * i) / n;
    const a2 = from + ((to - from) * (i + 1)) / n;
    d += `Q${p((a1 + a2) / 2, outer + 4)} ${p(a2, i === n - 1 ? inner : outer - 3)}`;
  }
  // Down the sides to the shoulders, round under the chin.
  return `${d}L${r(cx + inner * 0.7)} ${r(cy + 22)}Q${cx} ${r(cy + 28)} ${r(cx - inner * 0.7)} ${r(cy + 22)}z`;
}

const star = (x: number, y: number, s: number) =>
  `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}z`;

export const BOT_SHAPES: Record<LevelId, readonly Shape[]> = {
  // Mortal: bare-headed, in a plain tunic.
  1: [...BASE, ['body', SHOULDERS], ['line', 'M42 77l8 9l8-9'], ['body', HEAD], ['body', HAIR]],
  // Shepherd: a broad-brimmed petasos, and the crook.
  2: [
    ...BASE,
    ['body', 'M74 98V36h5v62z'],
    ['body', 'M74 36c0-11 17-11 17 0v4h-5v-4c0-5-7-5-7 0z'],
    ['body', SHOULDERS],
    ['line', 'M42 77l8 9l8-9'],
    ['body', HEAD],
    ['body', 'M27 47c5-4 14-5 23-5s18 1 23 5c-3 3-12 4-23 4s-20-1-23-4z'],
    ['body', 'M38 43c0-8 5-12 12-12s12 4 12 12z'],
    ['detail', 'M38 43h24v-4H38z'],
  ],
  // Hoplite: a Corinthian helmet with its crest, the visor slit as on the pawn.
  3: [
    ...BASE,
    ['body', SHOULDERS],
    ['detail', 'M36 80c8 5 20 5 28 0l-2 7c-8 3-16 3-24 0z'],
    ['body', 'M35 68c-3-11-2-23 4-30c6-6 16-6 22 0c6 7 7 19 4 30h-9v-9h-12v9z'],
    ['eye', 'M42 50h16v3.4h-6.3v8h-3.4v-8H42z'],
    ['detail', 'M33 47c-3-18 6-28 17-28s20 10 17 28l-6-2c1-12-4-19-11-19s-12 7-11 19z'],
  ],
  // Athlete: a ribbon round the hair and the discus behind.
  4: [
    ...BASE,
    ['body', circle(27, 70, 13)],
    ['detail', circle(27, 70, 4.5)],
    ['body', SHOULDERS],
    ['body', HEAD],
    ['body', HAIR],
    ['detail', 'M36 46h28v-5H36z'],
    ['detail', 'M63 42l10 6l-2 4l-9-5zM63 44l7 10l-4 2l-5-8z'],
  ],
  // Hero: the lion's skin over the head, its paws knotted on the chest.
  5: [
    ...BASE,
    ['body', SHOULDERS],
    ['body', circle(50, 57, 10)],
    ['body', circle(37, 33, 5) + circle(63, 33, 5)],
    ['body', mane(50, 54, 17, 23)],
    ['body', circle(50, 56, 11)],
    ['body', 'M38 50c2-8 7-11 12-11s10 3 12 11c-4-3-8-4-12-4s-8 1-12 4z'],
    ['eye', circle(44, 45, 1.8) + circle(56, 45, 1.8)],
    ['detail', 'M40 82c5 5 15 5 20 0l-2 7c-5 2-11 2-16 0z'],
  ],
  // Demigod: a laurel wreath and a star above.
  6: [
    ...BASE,
    ['body', SHOULDERS],
    ['line', 'M31 92c10-10 24-16 40-18'],
    ['body', HEAD],
    ['body', HAIR],
    ['detail', wreath(50, 52, 15)],
    ['detail', star(50, 22, 7)],
  ],
  // Titan: broad as a mountain, the sky's orb on his shoulders, bearded.
  7: [
    ...BASE,
    ['body', circle(50, 33, 22)],
    ['line', 'M30 29c13 5 27 5 40 0M50 11c-8 9-8 35 0 44M50 11c8 9 8 35 0 44'],
    ['body', 'M17 98c0-18 14-28 33-28s33 10 33 28z'],
    ['body', circle(50, 58, 13)],
    ['body', 'M37 58c0 13 6 21 13 21s13-8 13-21c-4 3-8 5-13 5s-9-2-13-5z'],
    ['body', 'M38 56c-1-9 5-14 12-14s13 5 12 14c-3-3-7-4-12-4s-9 1-12 4z'],
  ],
  // Oracle: veiled, with the vapours rising either side.
  8: [
    ...BASE,
    ['casing', 'M24 54c-5-6 4-10-1-16M76 54c5-6-4-10 1-16'],
    ['line', 'M24 54c-5-6 4-10-1-16M76 54c5-6-4-10 1-16'],
    ['body', 'M28 98c2-20 4-36 8-48c3-10 8-17 14-17s11 7 14 17c4 12 6 28 8 48z'],
    ['body', circle(50, 56, 10.5)],
    ['detail', 'M38 48c7-5 17-5 24 0l-1 5c-7-4-15-4-22 0z'],
    ['line', 'M41 84c6 3 12 3 18 0'],
  ],
  // Olympian: curls, a radiate crown and a cloak pinned at the shoulder.
  9: [
    ...BASE,
    ['detail', rays(50, 51, 23, 33)],
    ['body', SHOULDERS],
    ['body', 'M26 98c2-12 10-22 22-25l-6 25z'],
    ['detail', circle(37, 80, 3.5)],
    ['body', HEAD],
    [
      'body',
      'M35 54c-4-4-2-11 3-13c0-6 7-9 11-6c4-4 11-3 12 3c5 0 9 7 5 11c3 3 2 8-1 9c-4-5-9-6-15-6s-11 1-15 6z',
    ],
  ],
  // Zeus: a full beard, a crown, and the thunderbolt.
  10: [
    ...BASE,
    ['detail', 'M82 34l-12 24h8l-7 22l17-29h-8l7-17z'],
    ['body', 'M23 98c0-17 12-27 27-27s27 10 27 27z'],
    ['body', HEAD],
    ['body', 'M35 55c-1 17 6 28 15 28s16-11 15-28c-4 4-9 6-15 6s-11-2-15-6z'],
    ['body', 'M36 52c-1-11 5-18 14-18s15 7 14 18c-4-4-9-6-14-6s-10 2-14 6z'],
    ['detail', 'M36 40l2-13l6 7l6-11l6 11l6-7l2 13z'],
  ],
};
