import type { PieceType } from '../core/types';

/**
 * Original piece drawings (PLAN.md §4 quater), viewBox 0 0 100 120. Staunton silhouettes first,
 * small Greek details. Each shape has a role that the stylesheet colours per side:
 * - `body` (fill + outline) and `detail` (accent fill + outline) are the volumes: each is drawn
 *   with a second tone down its right side, away from the light (Shapes.svelte);
 * - `limb` is a body too thin to shade (a staff, a blade);
 * - `line` (accent stroke) and `casing` (the outline under a free-standing line);
 * - `eye` (outline colour, filled);
 * - `fine` (a thin ink line for the finish: mouldings, feathers, folds) and `glint` (a highlight
 *   on the side of the light). Both fade away when the piece is small, so its silhouette and its
 *   few bold marks are all that is left to read.
 * A third element, `'drop'`, marks what a bot lets fall when it is mated (bots.ts).
 */
export type ShapeRole = 'body' | 'limb' | 'detail' | 'line' | 'casing' | 'eye' | 'fine' | 'glint';
export type Shape = readonly [role: ShapeRole, d: string, tag?: 'drop'];

/** The volumes: what Shapes.svelte shades, and so what needs a clip path (ArtDefs.svelte). */
export const isVolume = (role: ShapeRole): boolean => role === 'body' || role === 'detail';

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;

/** The plinth every figure stands on, with its moulding. */
export const BASE: readonly Shape[] = [
  ['body', 'M20 114h60c3 0 4-2 3-5l-3-6H20l-3 6c-1 3 0 5 3 5z'],
  ['fine', 'M20.5 108.8h59'],
  ['glint', 'M22.5 106.1h10'],
  ['detail', 'M24 103h52l-2-5H26z'],
];

export const PIECE_SHAPES: Record<PieceType, readonly Shape[]> = {
  // Hoplite: helmet with crest and T visor.
  p: [
    ...BASE,
    ['body', 'M33 98c3-12 7-20 10-26h14c3 6 7 14 10 26z'],
    ['fine', 'M40.6 80c6 2.2 12.8 2.2 18.8 0'],
    ['glint', 'M39.4 92c1.6-5 3.6-9.4 5.6-13.4'],
    ['detail', ellipse(50, 71, 15, 4.5)],
    ['body', circle(50, 55, 13)],
    ['glint', 'M41 59.4c-1.6-4-.8-8.6 2-11.8'],
    ['line', 'M44 54h12M50 54v8'],
    ['detail', 'M37 47c2-14 22-18 30-4c-7-1-13 0-19 4z'],
    ['fine', 'M42.6 43.4c4.6-4.6 11-6.4 17.4-5M46.6 39c3.6-2 7.6-2.4 11.4-1.4'],
  ],
  // Fluted column with merlons.
  r: [
    ...BASE,
    ['body', 'M33 98V54h34v44z'],
    ['line', 'M41 58v36M50 58v36M59 58v36'],
    ['fine', 'M34.6 94.6h30.8'],
    ['detail', 'M27 54h46v-8H27z'],
    ['fine', 'M29 50h42'],
    ['body', 'M27 46V28h9v8h9v-8h10v8h9v-8h9v18z'],
    ['fine', 'M29 41h42'],
    ['glint', 'M30.4 43.4V31.6'],
  ],
  // Winged horse.
  n: [
    ...BASE,
    [
      'body',
      'M31 98c2-10 7-17 12-22c-6 0-13-2-17-7c-3-4-2-8 2-10l16-9c2-8 6-14 10-18l2-9l5 8c12 4 21 17 21 33c0 15-5 26-8 34z',
    ],
    ['fine', 'M27.6 68.4c2.2 1.2 4.6.8 6.2-1M45.6 56.4c3.4 3 4 8 1.4 12.6M37 96c1.6-6 4.4-11.4 8.4-16'],
    ['glint', 'M31 61.4l12.4-7M48.6 44c1.6-4.6 3.8-8.4 6.4-11.6'],
    ['detail', 'M61 32c10 4 17 16 17 30c0 6-1 11-3 16c-4-10-6-22-14-30z'],
    ['fine', 'M65.4 38.6c5.2 5.8 8.2 13.4 9 22.4M63.6 44c4.6 6 7.4 13.4 8.8 21.6'],
    ['detail', 'M57 70c8-8 18-11 27-9c-6 4-10 9-14 15c-4 0-9-2-13-6z'],
    ['fine', 'M62 69.4c5.6-3.8 11.4-5.8 17.4-6.2M64.6 72.4c3.8-2.8 7.6-4.6 11.6-5.6'],
    ['eye', circle(47, 47, 3)],
    ['eye', circle(30, 64, 1.6)],
  ],
  // Mitre with slit and ball.
  b: [
    ...BASE,
    ['body', 'M35 98c3-10 6-18 8-24h14c2 6 5 14 8 24z'],
    ['fine', 'M41.4 81.4c5.6 2 11.6 2 17.2 0'],
    ['glint', 'M40.6 92.6c1.4-4.6 3-8.6 4.6-12.4'],
    ['detail', ellipse(50, 73, 14, 4.5)],
    ['body', 'M50 24c13 12 18 26 13 40c-8 5-18 5-26 0c-5-14 0-28 13-40z'],
    ['fine', 'M38 59.4c7.6 4 16.4 4 24 0'],
    ['glint', 'M40.6 54c-.8-8 2-15.6 7.4-22'],
    ['line', 'M56 38l-11 16'],
    ['detail', circle(50, 19, 5)],
  ],
  // Diadem with orbs.
  q: [
    ...BASE,
    ['body', 'M33 98c3-12 6-22 8-32h18c2 10 5 20 8 32z'],
    ['fine', 'M39.6 75c6.6 2.4 14.2 2.4 20.8 0'],
    ['glint', 'M38.8 92.6c1.8-6 3.4-11.6 4.8-17'],
    ['detail', ellipse(50, 66, 16, 4.5)],
    ['body', 'M35 60l-7-26l12 13l4-18l6 16l6-16l4 18l12-13l-7 26z'],
    ['glint', 'M33.6 44.4l3 8.6'],
    ['detail', 'M36 60h28v-6H36z'],
    ['fine', 'M43 57h.01M50 57h.01M57 57h.01'],
    ['detail', circle(28, 32, 3.5) + circle(44, 27, 3.5) + circle(56, 27, 3.5) + circle(72, 32, 3.5)],
  ],
  // Crown with a laurel line and a cross.
  k: [
    ...BASE,
    ['body', 'M33 98c3-12 6-22 8-34h18c2 12 5 22 8 34z'],
    ['fine', 'M39.6 73.6c6.6 2.4 14.2 2.4 20.8 0'],
    ['glint', 'M38.8 92.6c1.8-6.4 3.4-12.4 4.8-18.4'],
    ['detail', ellipse(50, 64, 16, 4.5)],
    ['body', 'M34 58c-3-9-1-17 6-20h20c7 3 9 11 6 20z'],
    ['fine', 'M40.4 41.6h19.2'],
    ['glint', 'M36.6 54c-1.2-4.4-.2-8.6 2.6-11.4'],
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
