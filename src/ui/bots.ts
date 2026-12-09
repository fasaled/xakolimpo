import type { LevelId } from '../core/levels';
import type { Shape } from './pieces';

/**
 * A figure for each rung of the bot's ladder, drawn like the pieces (PLAN.md §4 quater): the same
 * viewBox (0 0 100 120), base, stem and collar, the same roles and so the same colours in every
 * style. The head is the character: each its own silhouette, most of them off-centre, with eyes
 * that give it a mood, as the winged horse's eye gives the knight one. From the mortal to Zeus.
 */

const r = (v: number) => Math.round(v * 10) / 10;
const circle = (cx: number, cy: number, rad: number) =>
  `M${cx - rad} ${cy}a${rad} ${rad} 0 1 0 ${2 * rad} 0a${rad} ${rad} 0 1 0 ${-2 * rad} 0z`;
const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;

/** The pieces' plinth, stem and collar. */
const BASE: Shape[] = [
  ['body', 'M20 114h60c3 0 4-2 3-5l-3-6H20l-3 6c-1 3 0 5 3 5z'],
  ['detail', 'M24 103h52l-2-5H26z'],
];
const STEM: Shape[] = [
  ['body', 'M35 98c3-11 6-19 8-27h14c2 8 5 16 8 27z'],
  ['detail', ellipse(50, 71, 15, 4.5)],
];

/** Two round eyes at height y, centred on x. */
const eyes = (y: number, x = 50, gap = 5.5, size = 2) => circle(x - gap, y, size) + circle(x + gap, y, size);
/** A small smile under the eyes. */
const smile = (x: number, y: number, w = 5) => `M${x - w} ${y}q${w} 3.6 ${2 * w} 0q${-w} 1.6 ${-2 * w} 0z`;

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
  // Mortal: a tousled youngster with a cowlick, eager and smiling.
  1: [
    ...BASE,
    ...STEM,
    ['body', circle(50, 53, 14)],
    [
      'detail',
      'M36 51c-2-10 4-18 14-18c1-5 5-8 9-7c-2 2-3 4-3 8c6 2 9 8 8 14c-3-3-7-4-10-3c0-3-2-5-5-5c-2 2-3 4-3 6c-4-1-7 1-10 5z',
    ],
    ['eye', eyes(56)],
    ['eye', smile(50, 61)],
  ],
  // Shepherd: a tilted petasos, the crook over his shoulder.
  2: [
    ...BASE,
    ['body', 'M70 99l5-57h5l-5 57z'],
    ['body', 'M75 42c-2-10 3-17 10-16c6 1 8 8 4 13l-4-3c2-3 1-6-1-6c-4-1-6 4-4 12z'],
    ...STEM,
    ['body', circle(50, 55, 13)],
    ['eye', eyes(58)],
    ['eye', smile(50, 62.5, 4.5)],
    ['body', 'M38 46c-1-8 4-14 11-14s12 4 12 11z'],
    ['detail', 'M38 46c7-2 15-3 23-3l-.2-4c-8 0-15 1-22.6 3z'],
    ['body', 'M24 50c1-5 13-9 26-10s22 1 23 5c0 4-11 6-23 7s-25 2-26-2z'],
  ],
  // Hoplite: a Corinthian helmet seen side on, its crest swept back.
  3: [
    ...BASE,
    ...STEM,
    ['detail', 'M37 34c4-11 16-17 29-14c9 2 15 9 17 19c-4-3-8-4-12-3c-3-6-9-9-16-9c-7 0-13 3-18 7z'],
    ['body', 'M35 70c-3-10-4-20-1-28c3-9 11-14 20-14c11 0 19 8 19 19c0 6-2 11-4 14l6 9z'],
    ['line', 'M44 39c8-4 18-4 25 2'],
    ['eye', 'M35 47c5-2.5 12-2.5 17 0c-5 3-12 3-17 0zM36 52h4v14h-4z'],
  ],
  // Athlete: the discus raised, ribbons flying from his headband.
  4: [
    ...BASE,
    ['body', circle(27, 61, 11)],
    ['detail', circle(27, 61, 4)],
    ...STEM,
    ['body', circle(37.5, 64, 4)],
    ['body', circle(52, 54, 13)],
    ['body', 'M39 51c-2-9 4-16 13-16s15 6 13 15c-2-3-5-4-8-4c-2-2-5-3-8-2c-4-1-7 2-10 7z'],
    ['detail', 'M64 47c5 0 10-2 14-6c-1 5-4 8-8 9c4 1 8 1 11-1c-3 5-9 6-16 2z'],
    ['detail', 'M39 47c8-3 18-3 26 0l-1 4c-8-3-16-3-24 0z'],
    ['eye', eyes(57, 52)],
    ['eye', smile(52, 61.5, 4)],
  ],
  // Hero: Heracles in the lion's skin, its jaws over his brow, and his club.
  5: [
    ...BASE,
    ['body', 'M66 99l7-52c1-4 9-4 9 1l-9 51z'],
    ['body', circle(80, 50, 2.6) + circle(75, 62, 2.3) + circle(79, 74, 2)],
    ...STEM,
    ['detail', mane(50, 49, 18, 23)],
    ['detail', circle(35, 32, 5.5) + circle(65, 32, 5.5)],
    ['detail', 'M30 64c-4-17 4-34 20-35c16 1 24 18 20 35c-3-3-6-4-9-4H39c-3 0-6 1-9 4z'],
    ['eye', circle(42.5, 37.5, 1.8) + circle(57.5, 37.5, 1.8) + 'M46.5 41h7l-3.5 3.5z'],
    ['body', circle(50, 58, 10)],
    ['eye', eyes(58, 50, 4.5, 1.8)],
    ['detail', 'M40 72c4 6 16 6 20 0c-1 5-4 8-10 9c-6-1-9-4-10-9z'],
  ],
  // Demigod: Perseus in the winged cap, a star above.
  6: [
    ...BASE,
    ['detail', star(50, 17, 6)],
    ['detail', [195, 218, 241].map((a, i) => leaf(38, 47 - i * 1.5, a, 22 - i * 3, 5)).join('')],
    ['detail', [345, 322, 299].map((a, i) => leaf(62, 47 - i * 1.5, a, 22 - i * 3, 5)).join('')],
    ...STEM,
    ['body', circle(50, 56, 13)],
    ['body', 'M36 51c-1-10 5-17 14-17s15 7 14 17c-4-2-9-3-14-3s-10 1-14 3z'],
    ['eye', eyes(59)],
    ['eye', smile(50, 63.5, 4)],
  ],
  // Titan: Atlas, arms up under the sky's orb, straining.
  7: [
    ...BASE,
    ['body', 'M35 73c-7-5-11-14-10-25l7-1c0 9 3 16 8 21zM65 73c7-5 11-14 10-25l-7-1c0 9-3 16-8 21z'],
    ['body', circle(50, 30, 20)],
    ['line', 'M31 26c12 5 26 5 38 0M50 10c-8 9-8 31 0 40M50 10c8 9 8 31 0 40'],
    ['body', circle(28.5, 46, 4.5) + circle(71.5, 46, 4.5)],
    ['body', 'M33 98c3-11 6-19 9-27h16c3 8 6 16 9 27z'],
    ['detail', ellipse(50, 71, 17, 4.5)],
    ['body', circle(50, 58, 10.5)],
    ['body', 'M40 60c0 9 4 14 10 14s10-5 10-14c-3 2-6 3-10 3s-7-1-10-3z'],
    ['eye', 'M42.5 54l5 2l-5 2l1.2-2zM57.5 54l-5 2l5 2l-1.2-2z'],
    ['detail', 'M64 49c2 3 3 5 1.5 6.5s-3.5 0-3.5-2c0-1 1-2.5 2-4.5z'],
  ],
  // Oracle: the Pythia, veiled, eyes closed over her smoking bowl.
  8: [
    ...BASE,
    ['casing', 'M22 62c-6-7 5-12-1-19c-4-5 1-9 0-13M78 62c6-7-5-12 1-19c4-5-1-9 0-13'],
    ['line', 'M22 62c-6-7 5-12-1-19c-4-5 1-9 0-13M78 62c6-7-5-12 1-19c4-5-1-9 0-13'],
    ['body', 'M30 98c1-18 3-34 7-46c3-11 8-18 13-18s10 7 13 18c4 12 6 28 7 46z'],
    ['body', circle(50, 55, 10)],
    ['detail', 'M39 48c7-4 15-4 22 0l-1 4c-7-3-13-3-20 0z'],
    ['eye', 'M42 56q3 2.6 6 0q-3 1.2-6 0zM52 56q3 2.6 6 0q-3 1.2-6 0z'],
    ['detail', 'M36 82h28c-1.5 7-7.5 10-14 10s-12.5-3-14-10z'],
    ['casing', 'M50 80c-3-3 3-5 0-9'],
    ['line', 'M50 80c-3-3 3-5 0-9'],
  ],
  // Olympian: Apollo, radiant, curly-haired, with his lyre.
  9: [
    ...BASE,
    ['detail', rays(50, 52, 22, 32)],
    ...STEM,
    ['body', circle(50, 53, 13)],
    [
      'detail',
      'M36 53c-4-3-3-9 1-11c0-6 6-9 10-7c3-4 10-4 12 1c5-1 9 4 7 9c4 2 4 8 0 10c-3-4-9-6-16-6s-11 1-14 4z',
    ],
    ['eye', eyes(56.5)],
    ['eye', smile(50, 61, 4)],
    ['body', 'M59 97c-3-9-3-19 1-26l3 1c-3 7-3 15-1 22h10c2-7 2-15-1-22l3-1c4 7 4 17 1 26z'],
    ['body', 'M58 71h21v4H58z'],
    ['line', 'M65.5 77v16M69 77v16M72.5 77v16'],
  ],
  // Zeus: crowned and bearded, brows drawn, the thunderbolt held high.
  10: [
    ...BASE,
    ['detail', 'M82 13l-14 26h9l-9 24l20-32h-9l9-18z'],
    ['body', 'M62 74c6-4 10-10 11-20l5 1c-1 11-5 19-12 23z'],
    ['body', circle(75, 53, 4.5)],
    ...STEM,
    ['body', circle(50, 52, 14)],
    ['body', 'M36 52c-2-11 4-19 14-19s16 8 14 19c-4-4-9-6-14-6s-10 2-14 6z'],
    ['detail', 'M37 39l2-12l5 6l6-10l6 10l5-6l2 12z'],
    [
      'body',
      'M36 56c-1 8 1 15 5 19c-1 3 1 5 3 5c1 2 4 3 6 3s5-1 6-3c2 0 4-2 3-5c4-4 6-11 5-19c-4 4-9 6-14 6s-10-2-14-6z',
    ],
    ['body', 'M42 63c3-2.5 6-2.5 8-.5c2-2 5-2 8 .5c-2 2.5-5.5 2.5-8 1c-2.5 1.5-6 1.5-8-1z'],
    ['eye', 'M40.5 49.5l7.5 2.2v1.9l-7.5-1.6zM59.5 49.5l-7.5 2.2v1.9l7.5-1.6z'],
    ['eye', eyes(56, 50, 5, 1.9)],
  ],
};
