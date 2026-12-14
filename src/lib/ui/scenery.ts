// The geometry of the game backdrops (Backdrop.svelte, PLAN.md §4 quater): path data for the floors,
// drawn with the board's own perspective, and for the landscapes behind them. Pure functions and
// fixed numbers: no DOM, no Math.random, so every screen draws the same scene.
//
// Coordinates: 400 units are one board width. The landscape has its horizon at y = 0 and rises
// into negative y; the floor starts at the horizon and runs down into positive y. x = 0..400 is
// the board's span, and the drawings cover x = LEFT..RIGHT.
import { DEPTH, TILT_DEG, footprint, project, unproject } from './projection';

/** One board width, in scene units. */
export const S = 400;
/** The drawings' span either side of the board. */
export const LEFT = -800;
export const RIGHT = 1200;
/** How much sky a screen ever shows above the horizon (the landscape shrinks to fit it). */
export const SKY_H = 150;
/** Height of the floor drawing, in scene units (2.6 board widths). */
export const FLOOR_H = 1040;
export const FOOTPRINT = footprint();

const TILT = { size: S, angle: TILT_DEG, distance: DEPTH * S };
/** Where the horizon falls in the tilted board's own drawing: the top of its box. */
const DROP = S * (1 - FOOTPRINT);
/** The floor in the board's flat coordinates: its far edge (behind the board) and near edge. */
export const BACK = unproject(TILT, S / 2, DROP).y;
export const FRONT = unproject(TILT, S / 2, DROP + FLOOR_H).y;
/** Wide enough for the floor to reach both sides of a desktop window. */
export const X_MIN = -1300;
export const X_MAX = 1700;

const r1 = (v: number) => Math.round(v * 10) / 10;

type Point = readonly [number, number];

/** The same numbers every time: a small fixed generator, not Math.random. */
export function random(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

// ------------------------------------------------------------------ The floor's perspective

/** A point of the floor (flat board coordinates) where it appears in the scene. */
function spot(x: number, y: number): { x: number; y: number } {
  const p = project(TILT, x, y);
  return { x: p.x, y: p.y - DROP };
}

function at(x: number, y: number): string {
  const p = spot(x, y);
  return `${r1(p.x)} ${r1(p.y)}`;
}

/** Whether a point of the floor falls inside the drawing: nothing is drawn where no one looks. */
function seen(x: number, y: number, margin = 30): boolean {
  const p = spot(x, y);
  return p.x > LEFT - margin && p.x < RIGHT + margin && p.y > -margin && p.y < FLOOR_H + margin;
}

/** A shape on the floor: straight edges stay straight in perspective. */
export function poly(points: readonly Point[], close = true): string {
  return `M${points.map(([x, y]) => at(x, y)).join('L')}${close ? 'z' : ''}`;
}

/** A straight line across the floor. */
export const line = (x1: number, y1: number, x2: number, y2: number) => `M${at(x1, y1)}L${at(x2, y2)}`;

/** A band across the floor, from y to y + h. */
export const band = (y: number, h: number) =>
  poly([
    [X_MIN, y],
    [X_MAX, y],
    [X_MAX, y + h],
    [X_MIN, y + h],
  ]);

const rect = (x: number, y: number, w: number, h: number) =>
  poly([
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);

export const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${r1(cx - rx)} ${r1(cy)}a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(2 * rx)} 0a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(-2 * rx)} 0z`;

export const dot = (x: number, y: number, r: number) => ellipse(x, y, r, r);

/**
 * The board's shadow on the floor, a little wider than the board and falling towards the viewer,
 * in the coordinates of the board's own box (its top-left corner at (0, 0)). The tilted board lies
 * on the floor's perspective; the flat one is seen from above, a plain square.
 */
export const BOARD_SHADOW = {
  tilted: poly([
    [-7, -3],
    [407, -3],
    [410, 414],
    [-10, 414],
  ]),
  flat: 'M-5-1H405V411H-5z',
};

// ------------------------------------------------------------------ Floors

export interface Slabs {
  /** The joints between slabs. */
  joints: string;
  /** Slabs a shade apart, one path per shade, for the stone's own variation. */
  tones: string[];
  /** Veins wandering across some slabs. */
  veins: string;
}

/**
 * Slabs in running bond: rows `depths` deep, of widths drawn from `widths`. `tints` is the share
 * of slabs in each other shade, and `veined` the share that carry a vein.
 */
export function slabs(
  seed: number,
  depths: readonly number[],
  widths: readonly [number, number],
  tints: readonly number[],
  veined = 0,
): Slabs {
  const next = random(seed);
  let joints = '';
  let veins = '';
  const tones = tints.map(() => '');
  let y = BACK;
  let row = 0;
  while (y < FRONT) {
    const depth = depths[row % depths.length] ?? 80;
    const y2 = Math.min(y + depth, FRONT);
    joints += line(X_MIN, y2, X_MAX, y2);
    let x = X_MIN - next() * widths[1];
    while (x < X_MAX) {
      const w = widths[0] + next() * (widths[1] - widths[0]);
      const pick = next();
      const vein = next();
      const visible = seen(x, y, 0) || seen(x + w, y, 0) || seen(x, y2, 0) || seen(x + w, y2, 0);
      if (visible) {
        joints += line(x, y, x, y2);
        let share = 0;
        for (let k = 0; k < tints.length; k++) {
          share += tints[k] ?? 0;
          if (pick < share) {
            tones[k] += rect(x, y, w, y2 - y);
            break;
          }
        }
        if (vein < veined) veins += veinAcross(next, x, y, w, y2 - y);
      }
      x += w;
    }
    y = y2;
    row++;
  }
  return { joints, tones, veins };
}

/** A vein from one side of a slab to the other, with a short branch. */
function veinAcross(next: () => number, x: number, y: number, w: number, h: number): string {
  const steps = 5;
  let v = 0.2 + next() * 0.6;
  const slope = (next() - 0.5) * 0.5;
  const points: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    points.push([x + (w * i) / steps, y + h * Math.min(0.94, Math.max(0.06, v))]);
    v += slope / steps + (next() - 0.5) * 0.16;
  }
  const from = points[2] ?? [x, y];
  const branch: Point[] = [
    from,
    [from[0] + w * 0.12, Math.min(y + h * 0.95, from[1] + h * (0.1 + next() * 0.14))],
  ];
  return poly(points, false) + poly(branch, false);
}

export interface Tiles {
  joints: string;
  /** Tiles a shade apart. */
  tinted: string;
  /** A small dark square where four tiles meet. */
  studs: string;
}

/** Square tiles laid on the diagonal, `size` along each edge's run. */
export function diamonds(seed: number, size: number, tint: number, stud: number): Tiles {
  const next = random(seed);
  let joints = '';
  let tinted = '';
  let studs = '';
  const c0 = X_MIN - FRONT;
  const n = Math.ceil((X_MAX + FRONT - c0) / size);
  for (let i = 0; i <= n; i++) {
    const c = c0 + i * size;
    joints += line(c + BACK, BACK, c + FRONT, FRONT);
    joints += line(c - BACK, BACK, c - FRONT, FRONT);
  }
  // The joints are x − y = c and x + y = c: they cross at ((u + v) / 2, (v − u) / 2).
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const u = c0 + i * size;
      const v = c0 + j * size;
      const x = (u + v) / 2;
      const y = (v - u) / 2;
      const pick = next();
      if (y < BACK - size || y > FRONT || !seen(x, Math.max(y, BACK), size)) continue;
      const h = size / 2;
      if (pick < tint && y + h > BACK) {
        tinted += poly([
          [x, Math.max(y, BACK)],
          ...(y < BACK ? ([[x + (BACK - y), BACK]] as Point[]) : []),
          [x + h, y + h],
          [x, y + size],
          [x - h, y + h],
          ...(y < BACK ? ([[x - (BACK - y), BACK]] as Point[]) : []),
        ]);
      }
      if (y > BACK + stud) {
        studs += poly([
          [x, y - stud],
          [x + stud, y],
          [x, y + stud],
          [x - stud, y],
        ]);
      }
    }
  }
  return { joints, tinted, studs };
}

/** The Greek key along a band of the floor from y to y + h, one turn per h of width. */
export function meander(y: number, h: number): string {
  // One turn of the key on a 24-unit tile, as in the vase frieze: up, round and in.
  const turn = [
    [20, 22],
    [20, 2],
    [4, 2],
    [4, 16],
    [14, 16],
    [14, 8],
    [10, 8],
  ] as const;
  let d = line(X_MIN, y + h * (22 / 24), X_MAX, y + h * (22 / 24));
  for (let x = Math.floor(X_MIN / h) * h; x < X_MAX; x += h) {
    d += poly(
      turn.map(([u, v]) => [x + (u / 24) * h, y + (v / 24) * h] as const),
      false,
    );
  }
  return d;
}

/** A row of glazed tiles from y to y + h, each with a small lozenge set in its middle. */
export function tileRow(y: number, h: number, w: number, gap: number): { tiles: string; inlay: string } {
  let tiles = '';
  let inlay = '';
  const r = h * 0.2;
  for (let x = Math.floor(X_MIN / w) * w; x < X_MAX; x += w) {
    if (!seen(x, y, w) && !seen(x + w, y, w)) continue;
    tiles += rect(x + gap / 2, y, w - gap, h);
    const cx = x + w / 2;
    const cy = y + h / 2;
    inlay += poly([
      [cx, cy - r],
      [cx + r, cy],
      [cx, cy + r],
      [cx - r, cy],
    ]);
  }
  return { tiles, inlay };
}

/** Stripes of a mown lawn: they run towards the board, so they meet where its sides would. */
export function stripes(width: number): string {
  let d = '';
  for (let x = Math.floor(X_MIN / width / 2) * width * 2; x < X_MAX; x += width * 2) {
    d += rect(x, BACK, width, FRONT - BACK);
  }
  return d;
}

export interface Flower {
  petals: string;
  heart: string;
  shadow: string;
  /** Which of the lawn's flowers it is: mostly daisies, a few in colour. */
  kind: 0 | 1 | 2;
}

/** A flower lying on the floor: petals foreshortened like everything else there. */
function flower(x: number, y: number, r: number, kind: Flower['kind']): Flower {
  const centre = spot(x, y);
  const rx = Math.abs(spot(x + r, y).x - centre.x);
  const ry = Math.abs(spot(x, y + r).y - centre.y);
  let petals = '';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    petals += ellipse(centre.x + Math.cos(a) * rx, centre.y + Math.sin(a) * ry, rx * 0.62, ry * 0.62);
  }
  return {
    petals,
    heart: ellipse(centre.x, centre.y, rx * 0.55, ry * 0.55),
    shadow: ellipse(centre.x + rx * 0.25, centre.y + ry * 0.55, rx * 1.55, ry * 1.5),
    kind,
  };
}

/** Whether a point of the lawn is clear of the board, in either view, and of what stands near it. */
const clearOfBoard = (x: number, y: number) => !(x > -70 && x < 470 && y > -70 && y < 450);

export function daisies(seed: number): Flower[] {
  const next = random(seed);
  const out: Flower[] = [];
  // Most in front of the board, where a phone shows the lawn; the rest anywhere, for wide screens.
  for (let i = 0; i < 420 && out.length < 120; i++) {
    const near = i < 70;
    const x = near ? -160 + next() * 720 : -760 + next() * 1920;
    const y = near ? 430 + next() * (FRONT - 430) * 0.55 : BACK + 20 + next() ** 1.3 * (FRONT - BACK);
    const r = 5.5 + next() * 3;
    const pick = next();
    if (!clearOfBoard(x, y) || !seen(x, y)) continue;
    out.push(flower(x, y, r, pick < 0.7 ? 0 : pick < 0.87 ? 1 : 2));
  }
  return out;
}

/** Tufts of grass standing on the lawn: three blades from one root, smaller far away. */
export function tufts(seed: number, count: number): string {
  const next = random(seed);
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = X_MIN / 2 + next() * (X_MAX - X_MIN) * 0.6;
    const y = BACK + 12 + next() ** 1.4 * (FRONT - BACK - 12);
    const lean = (next() - 0.5) * 1.2;
    if (!clearOfBoard(x, y) || !seen(x, y)) continue;
    const p = spot(x, y);
    const s = Math.abs(spot(x + 1, y).x - p.x) * 3.2;
    const root = `M${r1(p.x)} ${r1(p.y)}`;
    d += `${root}l${r1(-s + lean)} ${r1(-2 * s)}${root}l${r1(lean)} ${r1(-2.7 * s)}${root}l${r1(s + lean)} ${r1(-1.9 * s)}`;
  }
  return d;
}

// ------------------------------------------------------------------ Sky

/** Three clouds, their flat bottoms on y = 0: a tall one, a long one and a small puff. */
export const CLOUDS = [
  'M0-6c0-9 13-12 18-5c3-9 18-9 20 1c8-2 13 4 10 10H2c-4 0-4-3-2-6z',
  'M5 0C-3 0-3-9 6-9C7-18 21-20 26-12C31-22 48-21 50-10C57-14 67-9 64-3C69-2 69 0 65 0z',
  'M4 0C-2 0-2-7 5-7C6-14 18-15 21-8C27-11 33-6 30-2C33-1 33 0 30 0z',
] as const;

/** A crescent moon, lit on its left side. */
export const moon = (x: number, y: number, r: number) =>
  `M${x} ${y - r}A${r} ${r} 0 1 0 ${x} ${y + r}A${r * 0.68} ${r} 0 1 1 ${x} ${y - r}z`;

/** A four-pointed sparkle centred on (x, y). */
export const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${r1(y - r)}Q${x} ${y} ${r1(x + r)} ${y}Q${x} ${y} ${x} ${r1(y + r)}Q${x} ${y} ${r1(x - r)} ${y}Q${x} ${y} ${x} ${r1(y - r)}z`;

/** Sun rays: short strokes around (x, y). */
export const rays = (x: number, y: number, from: number, to: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    return `M${r1(x + Math.cos(a) * from)} ${r1(y + Math.sin(a) * from)}L${r1(x + Math.cos(a) * to)} ${r1(y + Math.sin(a) * to)}`;
  }).join('');

/**
 * Stars over the whole sky, in `sets` that twinkle in turn: thicker towards the top, thinning out
 * over the horizon, most of them points and one in `bright` a small sparkle.
 */
export function starField(seed: number, sets: number, count: number, bright: number): string[] {
  const next = random(seed);
  const out = Array.from({ length: sets }, () => '');
  for (let i = 0; i < count; i++) {
    const x = LEFT + next() * (RIGHT - LEFT);
    const y = -SKY_H + 4 + next() ** 1.5 * (SKY_H - 22);
    const r = 0.45 + next() ** 2 * 0.75;
    out[i % sets] += i % bright === 0 ? sparkle(r1(x), r1(y), r1(2.4 + r * 1.6)) : dot(x, y, r);
  }
  return out;
}

// ------------------------------------------------------------------ Olympus

export interface Range {
  /** The silhouette. */
  d: string;
  /** The faces turned away from the sun. */
  shade: string;
  snow: string;
  snowShade: string;
}

/** A mountain range across the whole width: peaks between `low` and `high`, snow above `snowline`. */
export function range(
  seed: number,
  low: number,
  high: number,
  step: readonly [number, number],
  snowline: number,
  quiet: readonly [number, number] = [0, 0],
): Range {
  const next = random(seed);
  const points: [number, number][] = [];
  let x = LEFT - 40;
  let peak = next() < 0.5;
  while (x < RIGHT + 40) {
    const calm = x > quiet[0] && x < quiet[1];
    const top = calm ? low * 0.7 : low + (high - low) * next();
    const y = peak ? -top : -(low * (0.35 + 0.4 * next()));
    points.push([r1(x), r1(y)]);
    x += step[0] + (step[1] - step[0]) * next();
    peak = !peak;
  }
  let shade = '';
  let snow = '';
  let snowShade = '';
  for (let i = 1; i < points.length - 1; i++) {
    const [l, p, r] = [points[i - 1], points[i], points[i + 1]];
    if (!l || !p || !r || p[1] > l[1] || p[1] > r[1]) continue;
    // The sun stands to the left: from each peak a ragged ridge runs down, and what lies to its
    // right is in shade.
    const h = 6 - p[1];
    const ridge = (dx: number, f: number) => `${r1(p[0] + h * dx)} ${r1(p[1] + h * f)}`;
    shade += `M${p[0]} ${p[1]}L${r[0]} ${r[1]}L${r1(r[0] - (6 - r[1]) * 0.25)} 6L${ridge(0.22, 1)}L${ridge(0.1, 0.66)}L${ridge(0.16, 0.5)}L${ridge(0.02, 0.26)}z`;
    if (-p[1] < snowline) continue;
    const cap = snowCap(l, p, r, 0.3);
    snow += cap.snow;
    snowShade += cap.shade;
  }
  return {
    d: `M${LEFT - 40} 6L${points.map(([px, py]) => `${px} ${py}`).join('L')}L${RIGHT + 40} 6z`,
    shade,
    snow,
    snowShade,
  };
}

/** A cap of snow on the peak `p` between its valleys `l` and `r`, with a ragged lower edge. */
function snowCap(
  [lx, ly]: Point,
  [px, py]: Point,
  [rx, ry]: Point,
  f: number,
): { snow: string; shade: string } {
  const ax = px + (lx - px) * f;
  const ay = py + (ly - py) * f;
  const bx = px + (rx - px) * f;
  const by = py + (ry - py) * f;
  const mid = (t: number, dy: number) => `${r1(ax + (bx - ax) * t)} ${r1(ay + (by - ay) * t + dy)}`;
  return {
    snow: `M${px} ${py}L${r1(ax)} ${r1(ay)}L${mid(0.25, -3)}L${mid(0.45, 2)}L${mid(0.7, -2)}L${r1(bx)} ${r1(by)}z`,
    shade: `M${px} ${py}L${r1(bx)} ${r1(by)}L${mid(0.7, -2)}L${mid(0.56, 0.2)}z`,
  };
}

// ------------------------------------------------------------------ The Aegean

/**
 * Little waves on the sea, between `top` and the shore: short arcs, sparse far away and closer
 * together nearer. `rows` picks which of the seven rows, so that near and far can sway apart.
 */
export function waves(seed: number, rows: readonly number[], top = -50): string {
  const next = random(seed);
  let d = '';
  for (const row of rows) {
    const y = top + row * row * 1.05 + row * 1.6;
    const size = 3 + row * 1.2;
    for (let x = LEFT - 20 + next() * 40; x < RIGHT + 20; x += size * 4 + next() * size * 5) {
      d += `M${r1(x)} ${r1(y)}q${r1(size / 2)} ${r1(-size / 3)} ${r1(size)} 0`;
    }
  }
  return d;
}

/** Light glinting on the sea below the sun or the moon (at x = 0): a path that widens towards the
 * shore, in two sets that sparkle in turn. */
export function glitter(seed: number, top: number, bottom: number): [string, string] {
  const next = random(seed);
  const sets: [string, string] = ['', ''];
  for (let i = 0; i < 44; i++) {
    const t = next();
    const y = top + 2 + t * (bottom - top - 2);
    const spread = 5 + t * 26;
    const x = (next() + next() - 1) * spread;
    const w = 1.4 + t * 3.4 * (0.5 + next() * 0.5);
    sets[i % 2] += `M${r1(x - w)} ${r1(y)}H${r1(x + w)}`;
  }
  return sets;
}

/** An island on the sea's horizon (`base`), `w` wide and `h` high: two humps, the right one shaded. */
export function island(x: number, base: number, w: number, h: number): { d: string; shade: string } {
  const p = (u: number, v: number) => `${r1(x + u * w)} ${r1(base - v * h)}`;
  const hump = `C${p(0.68, 1)} ${p(0.86, 0.85)} ${p(1, 0)}`;
  return {
    d: `M${p(0, 0)}C${p(0.16, 0.62)} ${p(0.36, 0.9)} ${p(0.55, 0.64)}${hump}z`,
    shade: `M${p(0.55, 0.64)}${hump}H${r1(x + 0.62 * w)}C${p(0.7, 0.3)} ${p(0.66, 0.5)} ${p(0.55, 0.64)}z`,
  };
}

/** A cypress: a tall dark flame, and the side of it that catches the light. */
export function cypress(x: number, y: number, h: number): { d: string; light: string } {
  const p = (u: number, v: number) => `${r1(x + u * h)} ${r1(y - v * h)}`;
  return {
    d: `M${p(0, 0)}C${p(-0.16, 0.3)} ${p(-0.1, 0.75)} ${p(0, 1)}C${p(0.1, 0.75)} ${p(0.16, 0.3)} ${p(0, 0)}z`,
    light: `M${p(-0.035, 0.16)}C${p(-0.1, 0.36)} ${p(-0.07, 0.68)} ${p(-0.012, 0.88)}`,
  };
}

/** A gull far away. */
export const gull = (x: number, y: number, s: number) =>
  `M${r1(x - 5 * s)} ${r1(y - 1 * s)}q${r1(2.5 * s)} ${r1(-3 * s)} ${r1(5 * s)} ${r1(1 * s)}q${r1(2.5 * s)} ${r1(-4 * s)} ${r1(5 * s)} ${r1(-1 * s)}`;

// ------------------------------------------------------------------ The potter's courtyard

export interface Amphora {
  body: string;
  handles: string;
  /** The bands of clay left bare round its belly. */
  band: string;
  /** A line of added colour between them. */
  accent: string;
  /** Rays of bare clay rising from its foot, and a line under its lip. */
  reserve: string;
}

/** An amphora standing at x on the horizon, h tall. */
export function amphora(x: number, h: number): Amphora {
  const p = (u: number, v: number) => `${r1(x + u * h)} ${r1(v * h)}`;
  const side = (s: number) =>
    `${p(0.13 * s, -1)}L${p(0.15 * s, -0.97)}L${p(0.085 * s, -0.92)}L${p(0.085 * s, -0.8)}C${p(0.09 * s, -0.71)} ${p(0.3 * s, -0.7)} ${p(0.29 * s, -0.52)}C${p(0.28 * s, -0.33)} ${p(0.13 * s, -0.22)} ${p(0.075 * s, -0.1)}L${p(0.14 * s, -0.035)}L${p(0.14 * s, 0)}`;
  const body = `M${side(1)}L${p(-0.14, 0)}L${p(-0.14, -0.035)}L${p(-0.075, -0.1)}C${p(-0.13, -0.22)} ${p(-0.28, -0.33)} ${p(-0.29, -0.52)}C${p(-0.3, -0.7)} ${p(-0.09, -0.71)} ${p(-0.085, -0.8)}L${p(-0.085, -0.92)}L${p(-0.15, -0.97)}L${p(-0.13, -1)}z`;
  const handle = (s: number) =>
    `M${p(0.085 * s, -0.89)}C${p(0.23 * s, -0.9)} ${p(0.25 * s, -0.8)} ${p(0.2 * s, -0.66)}`;
  const across = (v: number, half: number) => `M${p(-half, v)}H${r1(x + half * h)}`;
  // Five rays from the foot, shorter towards the sides as the belly narrows.
  let reserve = across(-0.955, 0.105);
  for (const [u, top] of [
    [-0.09, -0.19],
    [-0.045, -0.23],
    [0, -0.24],
    [0.045, -0.23],
    [0.09, -0.19],
  ] as const) {
    reserve += `M${p(u - 0.016, -0.115)}L${p(u, top)}L${p(u + 0.016, -0.115)}z`;
  }
  return {
    body,
    handles: handle(1) + handle(-1),
    band: across(-0.6, 0.27) + across(-0.45, 0.285),
    accent: across(-0.525, 0.287),
    reserve,
  };
}

export interface Figure {
  /** The black glaze. */
  fill: string;
  /** Limbs: thick strokes, as a brush would leave them. */
  limbs: string;
  /** Details scratched through the glaze down to the clay. */
  incised: string;
}

// The procession painted round the wall, as on the body of a vase: original figures in the
// black-figure manner, facing the way they go. Each is drawn from its feet at (0, 0), 24 tall.
/** A runner in full stride, arms bent. */
const RUNNER: Figure = {
  fill: 'M16.8-21a2.8 2.8 0 1 0-5.6 0a2.8 2.8 0 1 0 5.6 0z',
  limbs: 'M12.5-17L9-9M12-15.5L16-12.5L19.5-15M11.5-15.5L7.5-13L4-16M9-9L15-6L17-1M9-9L5-4L0-3.5',
  incised: 'M11.6-22.3L16-22.6',
};
/** A horse at the gallop with its rider. */
const HORSE: Figure = {
  fill:
    'M5-15C7-18 17-18 21-16L25-24L27-25L28-23L32-19L31-17.5L27-19.5L24-12C20-9 9-9 6-11z' +
    'M16.2-25a2.2 2.2 0 1 0-4.4 0a2.2 2.2 0 1 0 4.4 0z',
  limbs:
    'M22-11L26-6L28-3M20-10L20-5L23-1M8-11L4-7L1-5M10-10L11-5L9-1M5.5-14C2-13 0-10 0-7' +
    'M13.5-22.5L13-17M13.5-21L17-18.5M13-17L16-13L15-10',
  incised:
    'M23.2-18.6L24.6-17.8M23.9-20.4L25.3-19.6M24.6-22.2L26-21.4M8.4-16.4C7-14.6 7.2-12.4 8.6-10.8' +
    'M20.4-15.6C19.2-14 19.4-12.4 20.6-11.2M28.2-22.4L28.5-22.2M27.6-19.6L29.9-21',
};
/** A dolphin leaping. */
const DOLPHIN: Figure = {
  fill:
    'M4-8C10-18 22-20 30-14L33-13L30-12C23-13 14-11 8-5z' +
    'M15-17.5L13.5-23L20-18zM5-7L0-11L1.5-6.5L-0.5-2.5zM19-13L17.5-9L22-12.5z',
  limbs: '',
  incised: 'M27.2-14.5L27.6-14.4M9.5-8.5C14-12.6 21-14.4 28.4-12.6M25.2-16L24.6-13.2',
};
/** The procession repeats every PROCESSION_PERIOD units, so it can roll round for ever without a seam. */
export const PROCESSION_PERIOD = 200;
export const PROCESSION: (Figure & { x: number })[] = (() => {
  const one: [Figure, number][] = [
    [RUNNER, 4],
    [RUNNER, 36],
    [HORSE, 70],
    [DOLPHIN, 114],
    [HORSE, 156],
  ];
  const out: (Figure & { x: number })[] = [];
  for (let start = LEFT; start < RIGHT + PROCESSION_PERIOD; start += PROCESSION_PERIOD) {
    for (const [figure, dx] of one) out.push({ ...figure, x: start + dx });
  }
  return out;
})();

// ------------------------------------------------------------------ The children's garden

/** Rolling hills, soft instead of jagged: a smooth curve through alternate tops and dips. */
export function hills(seed: number, low: number, high: number, step: readonly [number, number]): string {
  const next = random(seed);
  let d = `M${LEFT - 40} 6L${LEFT - 40} ${-low}`;
  let x = LEFT - 40;
  while (x < RIGHT + 40) {
    const w = step[0] + next() * (step[1] - step[0]);
    const top = -(low + (high - low) * next());
    d += `Q${r1(x + w / 2)} ${r1(top * 2 + low)} ${r1(x + w)} ${-low}`;
    x += w;
  }
  return `${d}L${RIGHT + 40} 6z`;
}

/**
 * The far edge of a lawn: a low rise that rolls gently, and clumps of bushes here and there along
 * it, with the light on each bush and flowers in two colours. Not a wall of bushes: drawn as one
 * even row it read as a scalloped border.
 */
export function hedge(
  seed: number,
  base: number,
): { rise: string; bushes: string; light: string; a: string; b: string } {
  const next = random(seed);
  const from = LEFT - 40;
  const to = RIGHT + 40;
  let rise = `M${from} 6V${base}`;
  for (let x = from, up = true; x < to; up = !up) {
    const w = 90 + next() * 70;
    rise += `q${r1(w / 2)} ${r1((up ? -1 : 1) * (2 + next() * 2.5))} ${r1(w)} 0`;
    x += w;
  }
  rise += `V6z`;
  let bushes = '';
  let light = '';
  let a = '';
  let b = '';
  for (let x = from + next() * 60; x < to; x += 70 + next() * 90) {
    const lobes = 2 + Math.floor(next() * 2);
    let cx = x;
    bushes += `M${r1(x)} ${base + 3}`;
    for (let i = 0; i < lobes; i++) {
      const w = 15 + next() * 11;
      // The middle of a clump stands taller than its ends.
      const h = (i === 1 ? 13 : 8) + next() * 4;
      bushes += `a${r1(w / 2)} ${r1(h)} 0 0 1 ${r1(w)} 0`;
      const mid = cx + w / 2;
      light += `M${r1(mid - w * 0.27)} ${r1(base + 3 - h * 0.42)}A${r1(w * 0.34)} ${r1(h * 0.68)} 0 0 1 ${r1(mid + w * 0.04)} ${r1(base + 3 - h * 0.68)}`;
      const flower = dot(
        mid + (next() - 0.3) * w * 0.4,
        base + 3 - h * (0.25 + next() * 0.35),
        1.6 + next() * 0.7,
      );
      if (next() < 0.5) a += flower;
      else b += flower;
      cx += w;
    }
    bushes += 'z';
    x = cx;
  }
  return { rise, bushes, light, a, b };
}

/** An olive tree on a hill: a crooked trunk, a round, lumpy crown, its lit side and its shadow. */
export function olive(
  x: number,
  y: number,
  s: number,
): { trunk: string; crown: string; light: string; shadow: string } {
  const p = (u: number, v: number) => `${r1(x + u * s)} ${r1(y + v * s)}`;
  return {
    trunk: `M${p(-1.2, 0)}L${p(-0.6, -5)}L${p(-1.6, -9)}L${p(0.4, -9)}L${p(0.6, -5)}L${p(1.4, 0)}z`,
    crown: `M${p(-7, -11)}c${r1(-2 * s)} ${r1(-6 * s)} ${r1(4 * s)} ${r1(-9 * s)} ${r1(6 * s)} ${r1(-7 * s)}c${r1(2 * s)} ${r1(-4 * s)} ${r1(9 * s)} ${r1(-3 * s)} ${r1(9 * s)} ${r1(1 * s)}c${r1(4 * s)} ${r1(0)} ${r1(5 * s)} ${r1(6 * s)} ${r1(1 * s)} ${r1(7 * s)}c${r1(-1 * s)} ${r1(3 * s)} ${r1(-11 * s)} ${r1(3 * s)} ${r1(-13 * s)} ${r1(0)}c${r1(-3 * s)} ${r1(0)} ${r1(-4 * s)} ${r1(-1 * s)} ${r1(-3 * s)} ${r1(-1 * s)}z`,
    light: `M${p(-5.2, -14)}C${p(-4.6, -17.6)} ${p(-1.8, -18.6)} ${p(0.2, -18)}M${p(2.6, -20)}C${p(4.6, -21.4)} ${p(7, -21)} ${p(8.4, -19.6)}`,
    shadow: ellipse(x + 1.5 * s, y, 7.5 * s, 1.5 * s),
  };
}

/** A butterfly seen from the side of its flight: the wings on one side, to be mirrored. */
export const BUTTERFLY_WING =
  'M0-0.4C1.6-4.6 6.2-5.2 5.8-1.6C5.6 0 3.2 0.8 0 0.4C2.6 1.2 4.2 2.6 3.4 4.2C2.4 5.6 0.6 3.6 0 0.6z';
