import type { LevelId } from '../core/levels';
import type { DropSound } from '../audio/sfx';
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
  // Hero: Heracles under the lion's head, its fangs over his brow, the club on his shoulder.
  5: [
    ...BASE,
    ['body', 'M59.8 74.8L76.8 37.1A6 6 0 0 1 87.2 42.9L64.2 77.2z'],
    ['body', circle(78.6, 56.6, 2.3) + circle(74.4, 42.6, 2.3) + circle(85.6, 48.4, 2.1)],
    ...STEM,
    ['detail', mane(50, 45, 18, 27)],
    ['detail', circle(37, 28, 4) + circle(63, 28, 4)],
    ['detail', 'M33 52c-3 6-2 12 1 16l4-2c-2-4-3-9-2-13zM67 52c3 6 2 12-1 16l-4-2c2-4 3-9 2-13z'],
    ['body', circle(50, 58, 11)],
    ['detail', 'M32 52c-3-14 4-26 18-27c14 1 21 13 18 27c-5-3-11-5-18-5s-13 2-18 5z'],
    ['body', 'M41 49.6l2 5l2-5.6zM55 49l2 5.6l2-5z'],
    ['eye', circle(43, 36.5, 1.8) + circle(57, 36.5, 1.8) + 'M46.5 40h7l-3.5 3.5z'],
    ['eye', 'M50 43.5v2M44.5 45q2.8 2.2 5.5 0q2.7 2.2 5.5 0v1.2q-2.8 2-5.5 0q-2.7 2-5.5 0z'],
    ['eye', 'M42.5 54.6l5 .9v1.6l-5-.5zM57.5 54.6l-5 .9v1.6l5-.5z'],
    ['eye', eyes(59, 50, 4.5, 1.9)],
    ['eye', 'M46 63.5q4.5 2.6 8.5-1.2q-4.3 1.3-8.5 1.2z'],
    ['detail', 'M40 72c4 6 16 6 20 0c-1 5-4 8-10 9c-6-1-9-4-10-9z'],
  ],
  // Demigod: Perseus in the winged helmet, sword raised, his polished shield at his side.
  6: [
    ...BASE,
    ['body', 'M28 64V30l2.5-6l2.5 6v34z'],
    ['detail', 'M23 64h15v3.5H23z'],
    ['body', 'M28.5 67.5h4v7h-4z'],
    ['detail', circle(30.5, 76.5, 2.4)],
    ['detail', [200, 222, 244].map((a, i) => leaf(38, 45 - i * 1.5, a, 24 - i * 3.5, 5.5)).join('')],
    ['detail', [340, 318, 296].map((a, i) => leaf(62, 45 - i * 1.5, a, 24 - i * 3.5, 5.5)).join('')],
    ...STEM,
    ['body', circle(30.5, 70.5, 3.8)],
    ['body', circle(50, 58, 12)],
    ['body', 'M35 52c-1-11 6-19 15-19s16 8 15 19c-4-2-9-3-15-3s-11 1-15 3z'],
    ['detail', 'M35 52c5-2.5 10-3.5 15-3.5s10 1 15 3.5l-.6 3.2c-5-2.2-9.4-3.2-14.4-3.2s-9.4 1-14.4 3.2z'],
    ['eye', 'M41.5 57.4l6 .8v1.6l-6-.6zM58.5 57.4l-6 .8v1.6l6-.6z'],
    ['eye', eyes(61.5, 50, 5, 1.9)],
    ['eye', 'M47 66h6v1.5h-6z'],
    ['detail', circle(67, 81, 12)],
    ['body', circle(67, 81, 8)],
    ['detail', circle(67, 81, 3)],
  ],
  // Titan: Atlas, straining under the sphere of the heavens.
  7: [
    ...BASE,
    [
      'body',
      'M31 73L19.5 56.5Q18 54 20 51.5L28.5 39.5L35.5 43L28 54.5Q27 56 28 57.5L38 68zM69 73L80.5 56.5Q82 54 80 51.5L71.5 39.5L64.5 43L72 54.5Q73 56 72 57.5L62 68z',
    ],
    ['body', circle(50, 27, 19)],
    ['line', 'M32 31c12 1 26-4 36-13'],
    ['line', 'M40 18h.01M47 14h.01M56 22h.01M42 38h.01M58 36h.01M36 26h.01'],
    ['line', 'M61 23.5v9M56.5 28h9'],
    ['body', circle(32, 40.5, 4.3) + circle(68, 40.5, 4.3)],
    ...STEM,
    ['body', 'M29 72c2-7 10-11 21-11s19 4 21 11z'],
    ['body', circle(50, 55, 11)],
    ['eye', 'M42 51.2l6 1.6v1.6l-6-1.2zM58 51.2l-6 1.6v1.6l6-1.2z'],
    ['eye', 'M42.8 56q2.6-2.4 5.2 0v1.3q-2.6-2-5.2 0zM52 56q2.6-2.4 5.2 0v1.3q-2.6-2-5.2 0z'],
    ['eye', 'M45 60.5h10c0 3-2 4.5-5 4.5s-5-1.5-5-4.5z'],
    ['detail', 'M63.5 47c2 3 3 5 1.5 6.5s-3.5 0-3.5-2c0-1 1-2.5 2-4.5z'],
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

/**
 * What each bot lets fall when it is mated (PLAN.md, v1.5): the parts of its figure that go (by
 * their place in BOT_SHAPES), the point they turn about, where they end up, all in the figure's
 * units (viewBox 0 0 100 120), and the sound they make. `front` draws them over the rest of the
 * figure while they fall: the Hoplite's crest flops forward over its visor.
 */
export interface BotDrop {
  parts: readonly number[];
  origin: readonly [number, number];
  to: { x?: number; y?: number; rot?: number; sx?: number; sy?: number; opacity?: number };
  front?: boolean;
  sound: DropSound;
}

export const BOT_DROPS: Record<LevelId, BotDrop> = {
  // The cowlick flattens.
  1: { parts: [5], origin: [50, 52], to: { y: 1.5, sx: 1.05, sy: 0.72 }, sound: 'soft' },
  // The crook falls away to the side.
  2: { parts: [2, 3], origin: [72.5, 99], to: { y: 6, rot: 62 }, sound: 'wood' },
  // The crest flops over the visor.
  3: { parts: [4], origin: [72, 30], to: { rot: -38 }, front: true, sound: 'soft' },
  // The discus slips from the hand and drops.
  4: { parts: [2, 3], origin: [27, 61], to: { x: -6, y: 40, rot: -50 }, sound: 'bronze' },
  // The club slides off the shoulder.
  5: { parts: [2, 3], origin: [62, 76], to: { y: 10, rot: 55 }, sound: 'wood' },
  // The sword drops.
  6: { parts: [2, 3, 4, 5], origin: [30.5, 76], to: { y: 10, rot: -70 }, sound: 'bronze' },
  // The sphere of the heavens rolls off his shoulders.
  7: { parts: [3, 4, 5, 6], origin: [50, 27], to: { x: 40, y: 45, rot: 120 }, sound: 'stone' },
  // The smoke goes out.
  8: { parts: [2, 3, 9, 10], origin: [50, 62], to: { y: -8, sy: 1.25, opacity: 0 }, sound: 'hiss' },
  // The lyre falls.
  9: { parts: [9, 10, 11], origin: [68, 97], to: { y: 8, rot: 60 }, sound: 'strings' },
  // The thunderbolt falls from the hand.
  10: { parts: [2], origin: [75, 58], to: { x: 6, y: 30, rot: 75 }, sound: 'stone' },
};
