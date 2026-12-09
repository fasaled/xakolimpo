import type { PieceType } from '../core/types';

/**
 * Original flat piece drawings (PLAN.md §4 quater), viewBox 0 0 100 120. Staunton silhouettes
 * first, small Greek details. Each shape has a role that the stylesheet colours per side:
 * `body` (fill + outline), `detail` (accent fill), `line` (accent stroke), `eye` (outline colour).
 */
export type ShapeRole = 'body' | 'detail' | 'line' | 'casing' | 'eye';
export type Shape = readonly [ShapeRole, string];

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;

const BASE: Shape[] = [
  ['body', 'M20 114h60c3 0 4-2 3-5l-3-6H20l-3 6c-1 3 0 5 3 5z'],
  ['detail', 'M24 103h52l-2-5H26z'],
];

export const PIECE_SHAPES: Record<PieceType, readonly Shape[]> = {
  // Hoplite: helmet with crest and T visor.
  p: [
    ...BASE,
    ['body', 'M33 98c3-12 7-20 10-26h14c3 6 7 14 10 26z'],
    ['detail', ellipse(50, 71, 15, 4.5)],
    ['body', circle(50, 55, 13)],
    ['line', 'M44 54h12M50 54v8'],
    ['detail', 'M37 47c2-14 22-18 30-4c-7-1-13 0-19 4z'],
  ],
  // Fluted column with merlons.
  r: [
    ...BASE,
    ['body', 'M33 98V54h34v44z'],
    ['line', 'M41 58v36M50 58v36M59 58v36'],
    ['detail', 'M27 54h46v-8H27z'],
    ['body', 'M27 46V28h9v8h9v-8h10v8h9v-8h9v18z'],
  ],
  // Winged horse.
  n: [
    ...BASE,
    [
      'body',
      'M31 98c2-10 7-17 12-22c-6 0-13-2-17-7c-3-4-2-8 2-10l16-9c2-8 6-14 10-18l2-9l5 8c12 4 21 17 21 33c0 15-5 26-8 34z',
    ],
    ['detail', 'M61 32c10 4 17 16 17 30c0 6-1 11-3 16c-4-10-6-22-14-30z'],
    ['detail', 'M57 70c8-8 18-11 27-9c-6 4-10 9-14 15c-4 0-9-2-13-6z'],
    ['eye', circle(47, 47, 3)],
    ['eye', circle(30, 64, 1.6)],
  ],
  // Mitre with slit and ball.
  b: [
    ...BASE,
    ['body', 'M35 98c3-10 6-18 8-24h14c2 6 5 14 8 24z'],
    ['detail', ellipse(50, 73, 14, 4.5)],
    ['body', 'M50 24c13 12 18 26 13 40c-8 5-18 5-26 0c-5-14 0-28 13-40z'],
    ['line', 'M56 38l-11 16'],
    ['detail', circle(50, 19, 5)],
  ],
  // Diadem with orbs.
  q: [
    ...BASE,
    ['body', 'M33 98c3-12 6-22 8-32h18c2 10 5 20 8 32z'],
    ['detail', ellipse(50, 66, 16, 4.5)],
    ['body', 'M35 60l-7-26l12 13l4-18l6 16l6-16l4 18l12-13l-7 26z'],
    ['detail', 'M36 60h28v-6H36z'],
    ['detail', circle(28, 32, 3.5) + circle(44, 27, 3.5) + circle(56, 27, 3.5) + circle(72, 32, 3.5)],
  ],
  // Crown with a laurel line and a cross.
  k: [
    ...BASE,
    ['body', 'M33 98c3-12 6-22 8-34h18c2 12 5 22 8 34z'],
    ['detail', ellipse(50, 64, 16, 4.5)],
    ['body', 'M34 58c-3-9-1-17 6-20h20c7 3 9 11 6 20z'],
    ['line', 'M38 52c4-4 8-4 12 0c4-4 8-4 12 0'],
    ['detail', 'M46 37V24h-6v-6h6v-6h8v6h6v6h-6v13z'],
  ],
};

/**
 * Shards a captured piece breaks into: a fan of triangles around an off-centre point, as
 * percentages of the piece box. Each has the direction it flies in.
 */
const CENTRE = [47, 60] as const;
const RIM: readonly (readonly [number, number])[] = [
  [0, 0],
  [38, 0],
  [70, 0],
  [100, 0],
  [100, 45],
  [100, 100],
  [62, 100],
  [30, 100],
  [0, 100],
  [0, 52],
];

export interface Shard {
  clip: string;
  dx: number;
  dy: number;
  rot: number;
}

export const SHARDS: readonly Shard[] = RIM.map((a, i) => {
  const b = RIM[(i + 1) % RIM.length] ?? a;
  const cx = (a[0] + b[0] + CENTRE[0]) / 3 - CENTRE[0];
  const cy = (a[1] + b[1] + CENTRE[1]) / 3 - CENTRE[1];
  const len = Math.hypot(cx, cy) || 1;
  return {
    clip: `polygon(${CENTRE[0]}% ${CENTRE[1]}%, ${a[0]}% ${a[1]}%, ${b[0]}% ${b[1]}%)`,
    dx: Math.round((cx / len) * 60),
    // Shards are thrown up a little before they fall.
    dy: Math.round((cy / len) * 45 - 10),
    rot: (i % 2 ? 1 : -1) * (25 + ((i * 37) % 50)),
  };
});
