<script lang="ts">
  // An Olympus scene behind the board, one per piece style, by day or by night (PLAN.md
  // §4 quater). The board stands on a floor of the scene, drawn with the board's own perspective
  // (the same `project`), so the two meet at one vanishing point; the landscape stands behind the
  // floor's far edge, the horizon, and never under the board. Both are sized in board widths and
  // placed from the board's box, so the scene keeps its proportions on any screen.
  //
  // Coordinates: 400 units are one board width. The landscape has its horizon at y = 0 and rises
  // into negative y; the floor starts at the horizon and runs down into positive y. x = 0..400 is
  // the board's span. Decorative only: the board keeps its squares and frame on top.
  import type { PieceStyle } from '../../core/settings';
  import { arcPoint, type Sky } from '../../core/sky';
  import { DEPTH, TILT_DEG, footprint, project, unproject } from '../projection';
  import Temple from './Temple.svelte';

  let {
    style,
    perspective,
    sky = null,
  }: {
    style: PieceStyle;
    perspective: boolean;
    /** With the theme by the hour, the sun or the moon crosses the sky with the clock. */
    sky?: Sky | null;
  } = $props();

  /** One board width, in scene units. */
  const S = 400;

  /**
   * The sky's arc over the board's span: up from behind the ranges (or the sea) on the left, down on
   * the right, rising steeply so that the sun soon clears the mountains.
   */
  const SKY_ARC = { cx: S / 2, rx: 175, base: 10, ry: 126, lift: 0.45 };
  /** How far the sun or the moon stands from where each scene draws it, `rest`. */
  function shift(rest: { x: number; y: number }): string {
    if (!sky) return 'none';
    const p = arcPoint(sky.progress, SKY_ARC);
    return `translate(${(p.x - rest.x).toFixed(1)}px, ${(p.y - rest.y).toFixed(1)}px)`;
  }

  /** Height of the floor drawing, in scene units (2.6 board widths). */
  const FLOOR_H = 1040;
  const FOOTPRINT = footprint();
  const TILT = { size: S, angle: TILT_DEG, distance: DEPTH * S };
  /** Where the horizon falls in the tilted board's own drawing: the top of its box. */
  const DROP = S * (1 - FOOTPRINT);
  /** The floor in the board's flat coordinates: its far edge (behind the board) and near edge. */
  const BACK = unproject(TILT, S / 2, DROP).y;
  const FRONT = unproject(TILT, S / 2, DROP + FLOOR_H).y;
  /** Wide enough for the floor to reach both sides of a desktop window. */
  const X_MIN = -1300;
  const X_MAX = 1700;

  const r1 = (v: number) => Math.round(v * 10) / 10;

  /** A point of the floor (flat board coordinates) where it appears in the scene. */
  function at(x: number, y: number): string {
    const p = project(TILT, x, y);
    return `${r1(p.x)} ${r1(p.y - DROP)}`;
  }

  /** A shape on the floor: straight edges stay straight in perspective. */
  function poly(points: readonly (readonly [number, number])[], close = true): string {
    return `M${points.map(([x, y]) => at(x, y)).join('L')}${close ? 'z' : ''}`;
  }

  /** A straight line across the floor. */
  const line = (x1: number, y1: number, x2: number, y2: number) => `M${at(x1, y1)}L${at(x2, y2)}`;

  /** The same numbers every time: a small fixed generator, not Math.random. */
  function random(seed: number): () => number {
    let s = seed;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  }

  // ------------------------------------------------------------------ Floors

  interface Floor {
    /** The joints between slabs. */
    joints: string;
    /** Slabs a shade apart, for the stone's own variation. */
    tinted: string;
  }

  /** Slabs in running bond: rows `depth` deep, of widths drawn from `widths`. */
  function slabs(
    seed: number,
    depths: readonly number[],
    widths: readonly [number, number],
    tint: number,
  ): Floor {
    const next = random(seed);
    let joints = '';
    let tinted = '';
    let y = BACK;
    let row = 0;
    while (y < FRONT) {
      const depth = depths[row % depths.length] ?? 80;
      const y2 = Math.min(y + depth, FRONT);
      joints += line(X_MIN, y2, X_MAX, y2);
      let x = X_MIN - next() * widths[1];
      while (x < X_MAX) {
        const w = widths[0] + next() * (widths[1] - widths[0]);
        joints += line(x, y, x, y2);
        if (next() < tint) {
          tinted += poly([
            [x, y],
            [x + w, y],
            [x + w, y2],
            [x, y2],
          ]);
        }
        x += w;
      }
      y = y2;
      row++;
    }
    return { joints, tinted };
  }

  /** Square tiles laid on the diagonal, `size` along each edge's run. */
  function diamonds(size: number): string {
    let d = '';
    for (let c = X_MIN - FRONT; c < X_MAX + FRONT; c += size) {
      d += line(c + BACK, BACK, c + FRONT, FRONT);
      d += line(c - BACK, BACK, c - FRONT, FRONT);
    }
    return d;
  }

  /** The Greek key along a band of the floor from y to y + h, one turn per h of width. */
  function meander(y: number, h: number): string {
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

  /** A band across the floor, from y to y + h. */
  const band = (y: number, h: number) =>
    poly([
      [X_MIN, y],
      [X_MAX, y],
      [X_MAX, y + h],
      [X_MIN, y + h],
    ]);

  /** Stripes of a mown lawn: they run towards the board, so they meet where its sides would. */
  function stripes(width: number): string {
    let d = '';
    for (let x = Math.floor(X_MIN / width / 2) * width * 2; x < X_MAX; x += width * 2) {
      d += poly([
        [x, BACK],
        [x + width, BACK],
        [x + width, FRONT],
        [x, FRONT],
      ]);
    }
    return d;
  }

  /** A flower lying on the floor: petals foreshortened like everything else there. */
  function flower(x: number, y: number, r: number): { petals: string; heart: string } {
    const centre = project(TILT, x, y);
    const side = project(TILT, x + r, y);
    const depth = project(TILT, x, y + r);
    const rx = Math.abs(side.x - centre.x);
    const ry = Math.abs(depth.y - centre.y);
    let petals = '';
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const cx = centre.x + Math.cos(a) * rx;
      const cy = centre.y - DROP + Math.sin(a) * ry;
      petals += ellipse(cx, cy, rx * 0.62, ry * 0.62);
    }
    return { petals, heart: ellipse(centre.x, centre.y - DROP, rx * 0.55, ry * 0.55) };
  }

  const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
    `M${r1(cx - rx)} ${r1(cy)}a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(2 * rx)} 0a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(-2 * rx)} 0z`;

  /** Just in front of the board, where it shows in both views: past the near edge of the tilted
   * board and below the flat one. */
  const BAND_Y = 512;

  const MARBLE = slabs(7, [84, 84], [120, 150], 0.28);
  /** The stone lip along the terrace's far edge. */
  const CURB = 18;
  const MARBLE_KEY = meander(BAND_Y + 7, 28);
  const POTTERY_TILES = diamonds(76);
  const POTTERY_KEY = meander(BAND_Y + 8, 30);
  const LAPIS = slabs(23, [62, 78, 56, 70, 84], [64, 128], 0.22);
  const LAWN = stripes(64);
  const DAISIES = (() => {
    const next = random(5);
    const out: { petals: string; heart: string }[] = [];
    // Most in front of the board, where a phone shows the lawn; the rest anywhere, for wide screens.
    for (let i = 0; i < 150 && out.length < 64; i++) {
      const near = i < 70;
      const x = near ? -160 + next() * 720 : X_MIN / 2 + next() * (X_MAX - X_MIN) * 0.6;
      const y = near ? 430 + next() * (FRONT - 430) * 0.55 : BACK + 20 + next() * (FRONT - BACK);
      const r = 6 + next() * 3;
      // None under the board or the band of the lawn just in front of it, where they would crowd.
      if (x > -70 && x < 470 && y > -70 && y < 450) continue;
      out.push(flower(x, y, r));
    }
    return out;
  })();

  // ------------------------------------------------------------------ Landscape

  /** The menu illustration's cloud, its flat bottom from (0, 0) to (48, 0). */
  const CLOUD = 'M0-6c0-9 13-12 18-5c3-9 18-9 20 1c8-2 13 4 10 10H2c-4 0-4-3-2-6z';

  /** A crescent moon, lit on its left side. */
  const moon = (x: number, y: number, r: number) =>
    `M${x} ${y - r}A${r} ${r} 0 1 0 ${x} ${y + r}A${r * 0.68} ${r} 0 1 1 ${x} ${y - r}z`;

  /** A four-pointed sparkle centred on (x, y). */
  const sparkle = (x: number, y: number, r: number) =>
    `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z`;

  const dot = (x: number, y: number, r: number) =>
    `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0z`;

  /** Sun rays: short strokes around (x, y). */
  const rays = (x: number, y: number, from: number, to: number, n: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n;
      return `M${r1(x + Math.cos(a) * from)} ${r1(y + Math.sin(a) * from)}L${r1(x + Math.cos(a) * to)} ${r1(y + Math.sin(a) * to)}`;
    }).join('');

  /** Stars across the sky, in two sets that twinkle in turn. */
  function starField(seed: number, sparkles: boolean): [string, string] {
    const next = random(seed);
    const sets: [string, string] = ['', ''];
    for (let i = 0; i < 90; i++) {
      const x = -800 + next() * 2000;
      const y = -580 + next() * 480;
      const r = 0.6 + next() * 1.1;
      sets[i % 2] += sparkles ? sparkle(r1(x), r1(y), r * 2.4) : dot(x, y, r * 0.8);
    }
    return sets;
  }

  interface Range {
    d: string;
    snow: string;
  }

  /** A mountain range across the whole width: peaks between `low` and `high`, snow above `snowline`. */
  function range(
    seed: number,
    low: number,
    high: number,
    step: readonly [number, number],
    snowline: number,
    quiet: readonly [number, number] = [0, 0],
  ): Range {
    const next = random(seed);
    const points: [number, number][] = [];
    let x = -840;
    let peak = next() < 0.5;
    while (x < 1240) {
      const calm = x > quiet[0] && x < quiet[1];
      const top = calm ? low * 0.7 : low + (high - low) * next();
      const y = peak ? -top : -(low * (0.35 + 0.4 * next()));
      points.push([r1(x), r1(y)]);
      x += step[0] + (step[1] - step[0]) * next();
      peak = !peak;
    }
    let snow = '';
    for (let i = 1; i < points.length - 1; i++) {
      const [l, p, r] = [points[i - 1], points[i], points[i + 1]];
      if (!l || !p || !r || -p[1] < snowline || p[1] > l[1] || p[1] > r[1]) continue;
      snow += cap(l, p, r, 0.3);
    }
    return { d: `M-840 6L${points.map(([px, py]) => `${px} ${py}`).join('L')}L1240 6z`, snow };
  }

  /** A cap of snow on the peak `p` between its valleys `l` and `r`, with a ragged lower edge. */
  type Point = readonly [number, number];
  function cap([lx, ly]: Point, [px, py]: Point, [rx, ry]: Point, f: number): string {
    const ax = px + (lx - px) * f;
    const ay = py + (ly - py) * f;
    const bx = px + (rx - px) * f;
    const by = py + (ry - py) * f;
    const mid = (t: number, dy: number) => `${r1(ax + (bx - ax) * t)} ${r1(ay + (by - ay) * t + dy)}`;
    return `M${px} ${py}L${r1(ax)} ${r1(ay)}L${mid(0.25, -3)}L${mid(0.45, 2)}L${mid(0.7, -2)}L${r1(bx)} ${r1(by)}z`;
  }

  /** A bank of cloud tops along the horizon, from x to x2, its bumps on `base`. */
  function cloudBank(seed: number, base: number, bump: readonly [number, number]): string {
    const next = random(seed);
    let d = `M-840 6L-840 ${base}`;
    let x = -840;
    while (x < 1240) {
      const w = 22 + next() * 26;
      const h = bump[0] + next() * (bump[1] - bump[0]);
      const dy = (next() - 0.5) * 4;
      d += `a${r1(w / 2)} ${r1(h)} 0 0 1 ${r1(w)} ${r1(dy)}`;
      x += w;
    }
    return `${d}L1240 6z`;
  }

  /** A bank of hedge, bush after round bush, from the left edge to the right. */
  function hedge(seed: number, base: number): string {
    const next = random(seed);
    let d = `M-840 6L-840 ${base}`;
    let x = -840;
    while (x < 1240) {
      const w = 18 + next() * 14;
      d += `a${r1(w / 2)} ${r1(8 + next() * 5)} 0 0 1 ${r1(w)} 0`;
      x += w;
    }
    return `${d}L1240 6z`;
  }

  /** Flowers dotted along a hedge. */
  function blossoms(seed: number, base: number): { a: string; b: string } {
    const next = random(seed);
    let a = '';
    let b = '';
    for (let x = -830; x < 1230; x += 7 + next() * 12) {
      const d = dot(x, base - 3 - next() * 11, 1.6 + next() * 0.8);
      if (next() < 0.5) a += d;
      else b += d;
    }
    return { a, b };
  }

  /** Rolling hills, soft instead of jagged: a smooth curve through alternate tops and dips. */
  function hills(seed: number, low: number, high: number, step: readonly [number, number]): string {
    const next = random(seed);
    let d = `M-840 6L-840 ${-low}`;
    let x = -840;
    while (x < 1240) {
      const w = step[0] + next() * (step[1] - step[0]);
      const top = -(low + (high - low) * next());
      d += `Q${r1(x + w / 2)} ${r1(top * 2 + low)} ${r1(x + w)} ${-low}`;
      x += w;
    }
    return `${d}L1240 6z`;
  }

  /** Little waves on the sea: short arcs, sparse far away and closer together near the shore. */
  function waves(seed: number): string {
    const next = random(seed);
    let d = '';
    for (let row = 0; row < 7; row++) {
      const y = -50 + row * row * 1.05 + row * 1.6;
      const size = 3 + row * 1.2;
      for (let x = -820 + next() * 40; x < 1220; x += size * 4 + next() * size * 5) {
        d += `M${r1(x)} ${r1(y)}q${r1(size / 2)} ${r1(-size / 3)} ${r1(size)} 0`;
      }
    }
    return d;
  }

  /** An amphora standing at x on the horizon, h tall: the black glaze, its handles and the band
   * of clay left bare round its belly. */
  function amphora(x: number, h: number): { body: string; handles: string; band: string } {
    const p = (u: number, v: number) => `${r1(x + u * h)} ${r1(v * h)}`;
    const side = (s: number) =>
      `${p(0.13 * s, -1)}L${p(0.15 * s, -0.97)}L${p(0.085 * s, -0.92)}L${p(0.085 * s, -0.8)}C${p(0.09 * s, -0.71)} ${p(0.3 * s, -0.7)} ${p(0.29 * s, -0.52)}C${p(0.28 * s, -0.33)} ${p(0.13 * s, -0.22)} ${p(0.075 * s, -0.1)}L${p(0.14 * s, -0.035)}L${p(0.14 * s, 0)}`;
    const body = `M${side(1)}L${p(-0.14, 0)}L${p(-0.14, -0.035)}L${p(-0.075, -0.1)}C${p(-0.13, -0.22)} ${p(-0.28, -0.33)} ${p(-0.29, -0.52)}C${p(-0.3, -0.7)} ${p(-0.09, -0.71)} ${p(-0.085, -0.8)}L${p(-0.085, -0.92)}L${p(-0.15, -0.97)}L${p(-0.13, -1)}z`;
    const handle = (s: number) =>
      `M${p(0.085 * s, -0.89)}C${p(0.23 * s, -0.9)} ${p(0.25 * s, -0.8)} ${p(0.2 * s, -0.66)}`;
    const band = `M${p(-0.27, -0.6)}H${x + 0.27 * h}M${p(-0.285, -0.45)}H${x + 0.285 * h}`;
    return { body, handles: handle(1) + handle(-1), band };
  }

  /** An olive tree on a hill: a crooked trunk and a round, lumpy crown. */
  function olive(x: number, y: number, s: number): { trunk: string; crown: string } {
    const p = (u: number, v: number) => `${r1(x + u * s)} ${r1(y + v * s)}`;
    return {
      trunk: `M${p(-1.2, 0)}L${p(-0.6, -5)}L${p(-1.6, -9)}L${p(0.4, -9)}L${p(0.6, -5)}L${p(1.4, 0)}z`,
      crown: `M${p(-7, -11)}c${r1(-2 * s)} ${r1(-6 * s)} ${r1(4 * s)} ${r1(-9 * s)} ${r1(6 * s)} ${r1(-7 * s)}c${r1(2 * s)} ${r1(-4 * s)} ${r1(9 * s)} ${r1(-3 * s)} ${r1(9 * s)} ${r1(1 * s)}c${r1(4 * s)} ${r1(0)} ${r1(5 * s)} ${r1(6 * s)} ${r1(1 * s)} ${r1(7 * s)}c${r1(-1 * s)} ${r1(3 * s)} ${r1(-11 * s)} ${r1(3 * s)} ${r1(-13 * s)} ${r1(0)}c${r1(-3 * s)} ${r1(0)} ${r1(-4 * s)} ${r1(-1 * s)} ${r1(-3 * s)} ${r1(-1 * s)}z`,
    };
  }

  /** A cypress: a tall dark flame. */
  const cypress = (x: number, y: number, h: number) =>
    `M${x} ${y}C${r1(x - h * 0.16)} ${r1(y - h * 0.3)} ${r1(x - h * 0.1)} ${r1(y - h * 0.75)} ${x} ${r1(y - h)}C${r1(x + h * 0.1)} ${r1(y - h * 0.75)} ${r1(x + h * 0.16)} ${r1(y - h * 0.3)} ${x} ${y}z`;

  /** A gull far away. */
  const gull = (x: number, y: number, s: number) =>
    `M${r1(x - 5 * s)} ${r1(y - 1 * s)}q${r1(2.5 * s)} ${r1(-3 * s)} ${r1(5 * s)} ${r1(1 * s)}q${r1(2.5 * s)} ${r1(-4 * s)} ${r1(5 * s)} ${r1(-1 * s)}`;

  const STARS_DOTS = starField(11, false);
  const STARS_SPARKLES = starField(17, true);
  /** A few glints of light on the open sea, between the islands, in two sets. */
  const GLINTS = (() => {
    const next = random(67);
    const sets: [string, string] = ['', ''];
    // Most where a phone shows the sea, beside the board; a few further out for wide screens.
    for (let i = 0; i < 36; i++) {
      const y = -52 + next() * 30;
      const x = i < 24 ? -120 + next() * 640 : -700 + next() * 1800;
      const w = 2 + (y + 52) * 0.12;
      sets[i % 2] += `M${r1(x - w)} ${r1(y)}H${r1(x + w)}`;
    }
    return sets;
  })();

  // Olympus: far peaks, the massif with the temple, nearer ridges and the sea of cloud below.
  const OLYMPUS_FAR = range(3, 46, 84, [44, 80], 66, [200, 470]);
  const OLYMPUS_NEAR = range(9, 20, 40, [50, 90], 99);
  const OLYMPUS_MASSIF =
    'M150 6L176-8L200-22L222-30L244-46L262-54L280-66H352L370-56L388-60L410-44L434-36L458-22L486-10L504 6z';
  const OLYMPUS_MASSIF_SNOW =
    'M280-66L262-54L244-46L250-42L258-47L266-44L274-52L280-55zM352-66L370-56L388-60L410-44L404-40L396-46L388-50L380-47L370-50L362-56L352-57z';
  const CLOUD_BACK = cloudBank(31, -10, [8, 14]);
  const CLOUD_FRONT = cloudBank(37, 1, [7, 12]);

  // The Aegean.
  const SEA_WAVES = waves(41);
  const HEADLAND = 'M-840 6V-64L-200-66L-120-70L-60-74L-20-72H104L118-60L124-40L132-20L140 6z';
  const HEADLAND_LINES = 'M118-60L112-48M124-40L116-34M132-20L124-12M-20-72L-30-62M-120-70L-128-58';
  const ISLANDS =
    'M160-56C176-66 196-70 214-66C226-72 244-70 256-58zM-360-56C-330-70-300-74-270-66C-250-72-226-66-214-56zM540-56C560-68 594-72 620-64C640-70 668-66 690-56z';
  const ISLANDS_HAZE = 'M300-56C312-62 330-63 342-58L346-56zM-90-56C-80-61-62-62-52-56z';

  // The children's garden.
  const KIDS_FAR = hills(43, 40, 70, [140, 220]);
  const KIDS_NEAR = hills(47, 16, 34, [110, 170]);
  const KIDS_MOUNT = 'M206 6C230-30 252-66 280-88C292-98 304-98 316-88C344-66 368-30 392 6z';
  const KIDS_MOUNT_SNOW =
    'M280-88C292-98 304-98 316-88L326-79C320-74 314-80 308-75C302-80 296-74 290-79C284-74 276-79 270-79z';
  const KIDS_HEDGE = hedge(53, -10);
  const KIDS_BLOSSOMS = blossoms(59, -10);
  const OLIVES = (
    [
      [-60, -28, 1.1],
      [36, -18, 1],
      [118, -24, 0.9],
      [430, -22, 1],
      [520, -30, 1.1],
      [-200, -20, 1],
      [700, -18, 0.95],
    ] as const
  ).map(([x, y, s]) => olive(x, y, s));

  const AMPHORAE = [24, 376, -170, 570, -360, 760].map((x) => amphora(x, 62));

  // The procession painted round the wall, as on the body of a vase: original figures in the
  // black-figure manner, facing the way they go. Each is drawn from its feet at (0, 0), 24 tall.
  /** A runner in full stride, arms bent: limbs are thick strokes, the head a disc. */
  const RUNNER = {
    fill: 'M16.8-21a2.8 2.8 0 1 0-5.6 0a2.8 2.8 0 1 0 5.6 0z',
    limbs: 'M12.5-17L9-9M12-15.5L16-12.5L19.5-15M11.5-15.5L7.5-13L4-16M9-9L15-6L17-1M9-9L5-4L0-3.5',
  };
  /** A horse at the gallop with its rider. */
  const HORSE = {
    fill:
      'M5-15C7-18 17-18 21-16L25-24L27-25L28-23L32-19L31-17.5L27-19.5L24-12C20-9 9-9 6-11z' +
      'M16.2-25a2.2 2.2 0 1 0-4.4 0a2.2 2.2 0 1 0 4.4 0z',
    limbs:
      'M22-11L26-6L28-3M20-10L20-5L23-1M8-11L4-7L1-5M10-10L11-5L9-1M5.5-14C2-13 0-10 0-7' +
      'M13.5-22.5L13-17M13.5-21L17-18.5M13-17L16-13L15-10',
  };
  /** A dolphin leaping. */
  const DOLPHIN = {
    fill:
      'M4-8C10-18 22-20 30-14L33-13L30-12C23-13 14-11 8-5z' +
      'M15-17.5L13.5-23L20-18zM5-7L0-11L1.5-6.5L-0.5-2.5zM19-13L17.5-9L22-12.5z',
    limbs: '',
  };
  /** The procession repeats every PERIOD units, so it can roll round for ever without a seam. */
  const PERIOD = 200;
  const PROCESSION = (() => {
    const one: [typeof RUNNER, number][] = [
      [RUNNER, 4],
      [RUNNER, 36],
      [HORSE, 70],
      [DOLPHIN, 114],
      [HORSE, 156],
    ];
    const out: { fill: string; limbs: string; x: number }[] = [];
    for (let start = -800; start < 1200 + PERIOD; start += PERIOD) {
      for (const [figure, dx] of one) out.push({ ...figure, x: start + dx });
    }
    return out;
  })();
  /** The oil lamp on the ledge above the frieze, lit by night. */
  const LAMP = { x: 330, y: -123.5 };

  const FIREFLIES = (() => {
    const next = random(61);
    return Array.from({ length: 22 }, () => ({
      x: -500 + next() * 1400,
      y: -6 - next() * 40,
      r: 1 + next(),
    }));
  })();

  /** The board's box height over its width, and how far the horizon stands above it. */
  const ratio = $derived(perspective ? FOOTPRINT : 1);
  const lift = $derived(perspective ? 0 : 0.03);
  /* How high the horizon may go. The tilted board's far edge sits low enough for the landscape to
     show behind it; the flat board would hide whatever stands below its top edge, so there the
     horizon always sits just above the board. */
  const skyMin = $derived(perspective ? '18cqh' : '0px');

  /** Every layer of the landscape: one drawing, stacked so that the parts that move go alone. */
  const FAR = { viewBox: '-800 -600 2000 600', preserveAspectRatio: 'xMidYMax meet' } as const;
  /** By day, with the theme by the hour, a patch of sunlight crosses the potter's wall. */
  const sunPatch = $derived(sky?.day ? -260 + sky.progress * 920 : null);
</script>

{#snippet cloud(x: number, y: number, s: number)}
  <path class="cloud" d={CLOUD} transform="translate({x} {y}) scale({s})" style:stroke-width="{1.5 / s}px" />
{/snippet}

<div
  class="backdrop"
  data-scene={style}
  style:--ratio={ratio}
  style:--lift={lift}
  style:--sky-min={skyMin}
  aria-hidden="true"
>
  <!-- Behind the floor: the landscape, its horizon at y = 0, in stacked layers (see FAR). -->
  <svg class="far" {...FAR}>
    <defs>
      <linearGradient id="bd-sky" x1="0" y1="-600" x2="0" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0.45" stop-color="var(--bd-sky-top)" />
        <stop offset="1" stop-color="var(--bd-sky-low)" />
      </linearGradient>
      <linearGradient id="bd-glow" x1="0" y1="-600" x2="0" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0.6" stop-color="#f0a35e" stop-opacity="0" />
        <stop offset="1" stop-color="#f0a35e" stop-opacity="0.8" />
      </linearGradient>
      <radialGradient id="bd-light">
        <stop offset="0" stop-color="var(--bd-light)" stop-opacity="0.5" />
        <stop offset="1" stop-color="var(--bd-light)" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect class="sky" x="-800" y="-600" width="2000" height="600" fill="url(#bd-sky)" />
    <!-- Sunrise and sunset warm the sky from the horizon up (a wall stands there in Pottery). -->
    {#if sky && sky.glow > 0 && style !== 'pottery'}
      <rect
        class="glow"
        x="-800"
        y="-600"
        width="2000"
        height="600"
        fill="url(#bd-glow)"
        style:opacity={sky.glow}
      />
    {/if}
    {#if style === 'marble'}
      <g class="body" style:transform={shift({ x: 52, y: -116 })}>
        <g class="day">
          <circle class="halo" cx="52" cy="-116" r="25" />
          <circle class="sun" cx="52" cy="-116" r="15" />
        </g>
        <path class="night moon" d={moon(52, -116, 13)} />
      </g>
    {:else if style === 'lapis'}
      <g class="night">
        <path class="chart" d="M262-128L290-140L322-132L314-108L280-112z" />
        <path
          class="star"
          d={sparkle(262, -128, 3.5) +
            sparkle(290, -140, 4.5) +
            sparkle(322, -132, 3.5) +
            sparkle(314, -108, 3.5) +
            sparkle(280, -112, 3.5)}
        />
      </g>
      <g class="body" style:transform={shift({ x: 338, y: -112 })}>
        <g class="day">
          <path class="ray" d={rays(338, -112, 20, 27, 12)} />
          <circle class="sun" cx="338" cy="-112" r="15" />
        </g>
        <path class="night moon" d={moon(338, -112, 13)} />
      </g>
    {:else if style === 'kids'}
      <g class="body" style:transform={shift({ x: 54, y: -116 })}>
        <g class="day">
          <path class="ray" d={rays(54, -116, 22, 30, 10)} />
          <circle class="sun" cx="54" cy="-116" r="16" />
        </g>
        <path class="night moon" d={moon(54, -116, 14)} />
      </g>
    {:else}
      <!-- A wall painted like the body of a vase, from the floor up: rays, key, procession, tongues. -->
      <defs>
        <pattern id="bd-rays" width="14" height="20" y="-27" patternUnits="userSpaceOnUse">
          <path class="figure" d="M1 20L7 0L13 20z" />
        </pattern>
        <pattern id="bd-key" width="24" height="24" y="-57" patternUnits="userSpaceOnUse">
          <path class="key" d="M0 22H24M20 22V2H4V16H14V8H10" />
        </pattern>
        <pattern id="bd-tongues" width="16" height="20" y="-119" patternUnits="userSpaceOnUse">
          <path class="figure" d="M2 0H14V10A6 6 0 0 1 2 10z" />
        </pattern>
      </defs>
      <path class="figure" d="M-800 0V-5H1200V0z" />
      <rect x="-800" y="-27" width="2000" height="20" fill="url(#bd-rays)" />
      <path class="figure" d="M-800-29V-31.5H1200V-29z" />
      <rect x="-800" y="-57" width="2000" height="24" fill="url(#bd-key)" />
      <path class="figure" d="M-800-59V-61.5H1200V-59z" />
      <path class="figure" d="M-800-95V-97.5H1200V-95z" />
      <rect x="-800" y="-119" width="2000" height="20" fill="url(#bd-tongues)" />
      <path class="figure" d="M-800-121V-123.5H1200V-121z" />
    {/if}
  </svg>

  {#if style === 'pottery'}
    <!-- The procession goes round the wall, slowly, as if the vase were turning. -->
    <svg class="far procession" {...FAR} style:--period="{(PERIOD / 2000) * 100}%">
      {#each PROCESSION as f, i (i)}
        <g transform="translate({f.x} -65)">
          <path class="figure" d={f.fill} />
          {#if f.limbs}<path class="limb" d={f.limbs} />{/if}
        </g>
      {/each}
    </svg>
    <svg class="far" {...FAR}>
      {#each AMPHORAE as a, i (i)}
        <path class="clearing" d={a.handles + a.body} />
        <path class="handle" d={a.handles} />
        <path class="amphora" d={a.body} />
        <path class="reserve" d={a.band} />
      {/each}
      <!-- The oil lamp on the ledge: dark by day, lit by night. -->
      <path
        class="lamp"
        d="M{LAMP.x - 11} {LAMP.y}C{LAMP.x - 11} {LAMP.y - 7} {LAMP.x + 5} {LAMP.y - 8} {LAMP.x + 9} {LAMP.y -
          5}L{LAMP.x + 14} {LAMP.y - 6}L{LAMP.x + 13} {LAMP.y - 3}L{LAMP.x + 6} {LAMP.y}zM{LAMP.x -
          11} {LAMP.y - 3}C{LAMP.x - 16} {LAMP.y - 4} {LAMP.x - 16} {LAMP.y - 9} {LAMP.x - 11} {LAMP.y - 6}"
      />
      {#if sunPatch !== null}
        <ellipse class="sun-patch day" cx={sunPatch} cy="-70" rx="150" ry="95" fill="url(#bd-light)" />
      {/if}
    </svg>
    <svg
      class="far night flame"
      {...FAR}
      style:transform-origin="{((LAMP.x + 13 + 800) / 2000) * 100}% {((600 + LAMP.y - 6) / 600) * 100}%"
    >
      <circle class="lamp-glow" cx={LAMP.x + 13} cy={LAMP.y - 10} r="34" fill="url(#bd-light)" />
      <path
        class="lamp-flame"
        d="M{LAMP.x + 13} {LAMP.y - 6}C{LAMP.x + 9} {LAMP.y - 9} {LAMP.x + 12} {LAMP.y - 14} {LAMP.x +
          14} {LAMP.y - 18}C{LAMP.x + 17} {LAMP.y - 13} {LAMP.x + 17} {LAMP.y - 8} {LAMP.x + 13} {LAMP.y -
          6}z"
      />
    </svg>
  {:else}
    <!-- Night skies twinkle, a set of stars at a time. -->
    {#each style === 'marble' ? STARS_DOTS : STARS_SPARKLES as stars, i (i)}
      <svg class="far night twinkle" {...FAR} style:animation-delay="{-i * 3}s">
        <path class="star" d={stars} />
      </svg>
    {/each}
    {#if style !== 'marble'}
      <!-- Gulls by day, gliding in small loops. -->
      <svg class="far day hover" {...FAR}>
        {#if style === 'lapis'}
          <path class="gull" d={gull(250, -100, 1) + gull(268, -90, 0.8) + gull(232, -86, 0.7)} />
        {:else}
          <path class="gull" d={gull(150, -112, 0.9) + gull(170, -104, 0.7)} />
        {/if}
      </svg>
    {/if}
    <!-- The clouds drift on the breeze. -->
    <svg class="far drift" {...FAR}>
      {#if style === 'marble'}
        {@render cloud(-150, -92, 0.9)}
        {@render cloud(118, -84, 0.62)}
        {@render cloud(540, -96, 0.8)}
      {:else if style === 'lapis'}
        {@render cloud(150, -118, 0.6)}
        {@render cloud(-260, -104, 0.8)}
        {@render cloud(600, -120, 0.75)}
      {:else}
        {@render cloud(-170, -96, 1.1)}
        {@render cloud(108, -86, 0.85)}
        {@render cloud(330, -130, 0.9)}
        {@render cloud(620, -104, 1.1)}
      {/if}
    </svg>
    {#if style === 'marble'}
      <svg class="far" {...FAR}>
        <path class="range far-range" d={OLYMPUS_FAR.d} />
        <path class="snow" d={OLYMPUS_FAR.snow} />
        <path class="range massif" d={OLYMPUS_MASSIF} />
        <path class="snow" d={OLYMPUS_MASSIF_SNOW} />
        <Temple x={316} y={-66} scale={0.3} />
        {@render cloud(236, -46, 0.55)}
        <path class="range near-range" d={OLYMPUS_NEAR.d} />
      </svg>
      <!-- The sea of cloud below the summit: two banks drifting apart and back. -->
      <svg class="far drift bank back" {...FAR}>
        <path class="cloud-bank back" d={CLOUD_BACK} />
      </svg>
      <svg class="far drift bank" {...FAR}>
        <path class="cloud-bank" d={CLOUD_FRONT} />
      </svg>
    {:else if style === 'lapis'}
      <svg class="far" {...FAR}>
        <path class="sea" d="M-800 0V-56H1200V0z" />
        <path class="horizon" d="M-800-56H1200" />
        <path class="island haze" d={ISLANDS_HAZE} />
        <path class="island" d={ISLANDS} />
        <path class="wave" d={SEA_WAVES} />
      </svg>
      <!-- Light glinting on the sea: the sun's by day, the moon's by night. -->
      {#each GLINTS as glints, i (i)}
        <svg class="far twinkle glints" {...FAR} style:animation-delay="{-i * 1.7}s">
          <path class="glint" d={glints} />
        </svg>
      {/each}
      <svg class="far" {...FAR}>
        <path class="rock" d={HEADLAND} />
        <path class="hatch" d={HEADLAND_LINES} />
      </svg>
      <!-- The cypresses sway in the wind, each from its foot on the headland (y = -72). -->
      <svg class="far sway" {...FAR}>
        <path class="cypress" d={cypress(4, -72, 34) + cypress(-10, -72, 24) + cypress(96, -72, 28)} />
      </svg>
      <svg class="far" {...FAR}>
        <Temple x={50} y={-72} scale={0.28} />
        <!-- The terrace wall, whitewashed, with a pot of geraniums at each corner of the view. -->
        <path class="parapet" d="M-800 0V-12H1200V0z" />
        <path class="coping" d="M-800-12V-15.5H1200V-12z" />
        {#each [16, 384, -220, 620] as px (px)}
          <path class="pot" d="M{px - 8} -16L{px - 6} -30H{px + 6}L{px + 8} -16z" />
          <path class="bush" d={dot(px - 6, -34, 6) + dot(px + 5, -35, 6) + dot(px, -41, 7)} />
          <path
            class="bloom"
            d={dot(px - 7, -37, 1.8) + dot(px + 4, -42, 1.8) + dot(px + 7, -33, 1.8) + dot(px - 1, -45, 1.8)}
          />
        {/each}
      </svg>
    {:else}
      <svg class="far" {...FAR}>
        <path class="hill far-hill" d={KIDS_FAR} />
        <path class="hill mount" d={KIDS_MOUNT} />
        <path class="snow" d={KIDS_MOUNT_SNOW} />
        <Temple x={298} y={-62} scale={0.26} />
        <path class="hill near-hill" d={KIDS_NEAR} />
        {#each OLIVES as o, i (i)}
          <path class="trunk" d={o.trunk} />
          <path class="crown" d={o.crown} />
        {/each}
        <path class="hedge" d={KIDS_HEDGE} />
        <path class="blossom a" d={KIDS_BLOSSOMS.a} />
        <path class="blossom b" d={KIDS_BLOSSOMS.b} />
      </svg>
      <!-- Fireflies by night, in two swarms that wander and glow in turn. -->
      {#each [0, 1] as swarm (swarm)}
        <svg class="far night fireflies" {...FAR} style:animation-delay="{-swarm * 4}s, {-swarm * 1.6}s">
          {#each FIREFLIES.filter((_, i) => i % 2 === swarm) as f, i (i)}
            <circle class="firefly-glow" cx={f.x} cy={f.y} r={f.r * 3.5} />
            <circle class="firefly" cx={f.x} cy={f.y} r={f.r} />
          {/each}
        </svg>
      {/each}
    {/if}
  {/if}

  <!-- The floor the board stands on, from the horizon down. -->
  <svg class="floor" viewBox="-800 0 2000 {FLOOR_H}" preserveAspectRatio="xMidYMin meet">
    <rect class="ground" x="-800" y="0" width="2000" height={FLOOR_H} />
    {#if style === 'marble'}
      <path class="tinted" d={MARBLE.tinted} />
      <path class="joints" d={MARBLE.joints} />
      <path class="curb" d={band(BACK, CURB)} />
      <path class="joints" d={line(X_MIN, BACK + CURB, X_MAX, BACK + CURB)} />
      <path class="band" d={band(BAND_Y, 42)} />
      <path class="band-key" d={MARBLE_KEY} />
      <path
        class="band-edge"
        d={line(X_MIN, BAND_Y, X_MAX, BAND_Y) + line(X_MIN, BAND_Y + 42, X_MAX, BAND_Y + 42)}
      />
    {:else if style === 'pottery'}
      <path class="joints" d={POTTERY_TILES} />
      <path class="band" d={band(BAND_Y, 46)} />
      <path class="band-key" d={POTTERY_KEY} />
      <path
        class="band-edge"
        d={line(X_MIN, BAND_Y, X_MAX, BAND_Y) + line(X_MIN, BAND_Y + 46, X_MAX, BAND_Y + 46)}
      />
    {:else if style === 'lapis'}
      <path class="tinted" d={LAPIS.tinted} />
      <path class="joints" d={LAPIS.joints} />
      <path class="band" d={band(BAND_Y + 10, 22)} />
      <path
        class="band-line"
        d={line(X_MIN, BAND_Y + 4, X_MAX, BAND_Y + 4) + line(X_MIN, BAND_Y + 38, X_MAX, BAND_Y + 38)}
      />
    {:else}
      <path class="tinted" d={LAWN} />
      {#each DAISIES as f, i (i)}
        <path class="petal" d={f.petals} />
        <path class="heart" d={f.heart} />
      {/each}
    {/if}
    <path class="edge" d="M-800 0.5H1200" />
  </svg>
</div>

<style>
  /*
   * Placed from the board's box (GameScreen): the same width, `--W`, and the same centre in the
   * table, whose content box the container units measure. The horizon is the top of the box
   * (the tilted board's box already has room for the back row's heads), or a little above the
   * flat board.
   */
  .backdrop {
    --W: min(100cqw, 100cqh / var(--ratio), 40rem);
    /* In perspective, never higher than a fifth of the way down: on a wide screen, where the board
       takes the whole height, the landscape shows beside and behind it instead of vanishing above. */
    --horizon: max(var(--sky-min), calc(8px + 50cqh - var(--W) * var(--ratio) / 2 - var(--W) * var(--lift)));
    /* The landscape's own width unit: the board's, unless the sky is too short for the tallest
       landmarks (about 145 units: the sun and its halo), as when the flat board fills a phone. Then it
       shrinks into the distance rather than lose its top; never so far that, five units wide,
       it no longer spans the table (its content box, which `cqw` measures, plus 8px padding each side). */
    --F: max(20cqw + 4px, min(var(--W), var(--horizon) * 2.75));
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    background: var(--bd-sky-top);
  }

  svg {
    position: absolute;
    inset-inline-start: calc(50% - var(--W) * 2.5);
    inline-size: calc(var(--W) * 5);
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .far {
    inset-inline-start: calc(50% - var(--F) * 2.5);
    inline-size: calc(var(--F) * 5);
    inset-block-start: calc(var(--horizon) - var(--F) * 1.5);
    block-size: calc(var(--F) * 1.5);
  }

  .floor {
    inset-block-start: var(--horizon);
    block-size: calc(var(--W) * 2.6);
  }

  /* The horizon follows the board as it leans back or lies flat. */
  @media (prefers-reduced-motion: no-preference) {
    .far,
    .floor {
      transition-property: inset-block-start, inset-inline-start, inline-size, block-size;
      transition-duration: 0.45s;
      transition-timing-function: cubic-bezier(0.3, 0.7, 0.3, 1);
    }
  }

  .night {
    display: none;
  }

  :global(:root[data-theme='dark']) .night {
    display: inline;
  }

  :global(:root[data-theme='dark']) .day {
    display: none;
  }

  /* ----------------------------------------------------------- Shared pieces */

  .cloud {
    fill: var(--bd-cloud);
    stroke: var(--bd-cloud-line);
  }

  .sun {
    fill: var(--bd-sun);
  }

  @media (prefers-reduced-motion: no-preference) {
    .body {
      transition: transform 1.2s cubic-bezier(0.3, 0.7, 0.3, 1);
    }
  }

  .halo {
    fill: var(--bd-sun);
    opacity: 0.25;
  }

  .ray {
    fill: none;
    stroke: var(--bd-sun);
    stroke-width: 3;
  }

  .moon,
  .star {
    fill: var(--bd-moon);
  }

  .star {
    opacity: 0.8;
  }

  .snow {
    fill: var(--bd-snow);
  }

  .hatch {
    fill: none;
    stroke: var(--bd-ink);
    stroke-width: 1.2;
    opacity: 0.4;
  }

  .ground {
    fill: var(--bd-floor);
  }

  .tinted {
    fill: var(--bd-floor-alt);
  }

  .curb {
    fill: var(--bd-curb);
  }

  .joints {
    fill: none;
    stroke: var(--bd-joint);
    stroke-width: var(--bd-joint-width, 1.2);
  }

  .edge {
    fill: none;
    stroke: var(--bd-ink);
    stroke-width: 2;
  }

  .band {
    fill: var(--bd-band);
  }

  .band-key {
    fill: none;
    stroke: var(--bd-band-ink);
    stroke-width: 2.6;
    stroke-linecap: square;
    stroke-linejoin: miter;
  }

  .band-edge {
    fill: none;
    stroke: var(--bd-band-ink);
    stroke-width: 2;
  }

  .band-line {
    fill: none;
    stroke: var(--bd-band);
    stroke-width: 1.6;
  }

  .gull {
    fill: none;
    stroke: var(--bd-ink);
    stroke-width: 1.3;
  }

  /* ---------------------------------------- Olympus: a marble terrace on the summit */

  [data-scene='marble'] {
    --bd-sky-top: #b6d8e4;
    --bd-sky-low: #eef2ea;
    --bd-sun: #e2be6c;
    --bd-moon: #efe4c6;
    --bd-cloud: #fffdf9;
    --bd-cloud-back: #e6eeec;
    --bd-cloud-line: rgb(27 43 52 / 0.3);
    --bd-ink: #1b2b34;
    --bd-snow: #fffdf9;
    --bd-far: #bccbc6;
    --bd-massif: #a3b6ae;
    --bd-near: #8ea49b;
    --bd-floor: #d4dbd7;
    --bd-floor-alt: #c9d1cd;
    --bd-curb: #bcc6c1;
    --bd-joint: rgb(27 43 52 / 0.24);
    --bd-band: #efe5cb;
    --bd-band-ink: #b5852a;
  }

  :global(:root[data-theme='dark']) [data-scene='marble'] {
    --bd-sky-top: #10232c;
    --bd-sky-low: #2b4146;
    --bd-cloud: #4a5d60;
    --bd-cloud-back: #3b4d51;
    --bd-cloud-line: rgb(226 232 240 / 0.28);
    --bd-ink: rgb(237 231 220 / 0.4);
    --bd-snow: #c8d0d2;
    --bd-far: #34484c;
    --bd-massif: #3c5254;
    --bd-near: #2c3f42;
    --bd-floor: #4a5757;
    --bd-floor-alt: #435050;
    --bd-curb: #3a4646;
    --bd-joint: rgb(237 231 220 / 0.14);
    --bd-band: #3e4a46;
    --bd-band-ink: #c8962e;
  }

  .range {
    stroke: var(--bd-ink);
    stroke-width: 1.8;
  }

  .far-range {
    fill: var(--bd-far);
    stroke-width: 1.4;
    stroke-opacity: 0.6;
  }

  .massif {
    fill: var(--bd-massif);
    stroke-width: 2;
  }

  .near-range {
    fill: var(--bd-near);
  }

  .cloud-bank {
    fill: var(--bd-cloud);
    stroke: var(--bd-cloud-line);
    stroke-width: 1.4;
  }

  .cloud-bank.back {
    fill: var(--bd-cloud-back);
  }

  /* ---------------------------------- A potter's courtyard: black-figure, red-figure by night */

  [data-scene='pottery'] {
    --bd-sky-top: #e6bb90;
    --bd-sky-low: #e6bb90;
    --bd-figure: #1d1a17;
    --bd-clay: #e6bb90;
    --bd-ink: #1d1a17;
    --bd-floor: #b9653f;
    --bd-joint: #e2b48a;
    --bd-joint-width: 2.4;
    --bd-band: #e6bb90;
    --bd-band-ink: #1d1a17;
    --bd-light: #fff6df;
  }

  :global(:root[data-theme='dark']) [data-scene='pottery'] {
    --bd-sky-top: #1d1a17;
    --bd-sky-low: #1d1a17;
    --bd-figure: #cf7a4e;
    --bd-clay: #1d1a17;
    --bd-ink: #cf7a4e;
    --bd-floor: #573224;
    --bd-joint: #2b201b;
    --bd-band: #1d1a17;
    --bd-band-ink: #cf7a4e;
    --bd-light: #ffb35c;
  }

  .figure,
  .amphora {
    fill: var(--bd-figure);
  }

  .key {
    fill: none;
    stroke: var(--bd-figure);
    stroke-width: 3.6;
    stroke-linecap: square;
    stroke-linejoin: miter;
  }

  .handle {
    fill: none;
    stroke: var(--bd-figure);
    stroke-width: 2.6;
  }

  /* The procession's limbs: thick strokes, as a painter's brush would leave them. */
  .limb {
    fill: none;
    stroke: var(--bd-figure);
    stroke-width: 2.6;
  }

  /* It runs past the edges of its layer, which rolls it round (overflow would cut it off). */
  .procession {
    overflow: visible;
  }

  .lamp {
    fill: var(--bd-figure);
    stroke: var(--bd-figure);
    stroke-width: 1.6;
  }

  .lamp-flame {
    fill: #ffd27a;
  }

  .sun-patch {
    opacity: 0.55;
  }

  /* Bare clay round each amphora, so it stands in front of the frieze instead of melting into it. */
  .clearing {
    fill: var(--bd-clay);
    stroke: var(--bd-clay);
    stroke-width: 7;
    stroke-linejoin: round;
  }

  .reserve {
    fill: none;
    stroke: var(--bd-clay);
    stroke-width: 2.2;
  }

  /* ------------------------------------------- The Aegean from a Cycladic terrace */

  [data-scene='lapis'] {
    --bd-sky-top: #bfd0f0;
    --bd-sky-low: #f3eee4;
    --bd-sun: #e8b84a;
    --bd-moon: #c99a2e;
    --bd-cloud: #fffaf0;
    --bd-cloud-line: rgb(34 48 74 / 0.28);
    --bd-ink: #22304a;
    --bd-sea-far: #9cb9e0;
    --bd-sea: #5a82c6;
    --bd-wave: #eef3fb;
    --bd-glint: #fffdf5;
    --bd-island: #b7b5d4;
    --bd-rock: #e2c99c;
    --bd-cypress: #3e6a50;
    --bd-wall: #fbf8f0;
    --bd-coping: #2c4f9e;
    --bd-pot: #c96a3d;
    --bd-bush: #4f8a5b;
    --bd-bloom: #e4533f;
    --bd-floor: #d9bf8f;
    --bd-floor-alt: #cfb37f;
    --bd-joint: #fffaf0;
    --bd-joint-width: 3.2;
    --bd-band: #2c4f9e;
  }

  :global(:root[data-theme='dark']) [data-scene='lapis'] {
    --bd-sky-top: #0e1834;
    --bd-sky-low: #252e48;
    --bd-cloud: #39435e;
    --bd-cloud-line: rgb(226 232 240 / 0.25);
    --bd-ink: rgb(237 231 220 / 0.4);
    --bd-sea-far: #2c3f70;
    --bd-sea: #1b2a54;
    --bd-wave: #c99a2e;
    --bd-glint: #e8c56a;
    --bd-island: #2f3753;
    --bd-rock: #4a4537;
    --bd-cypress: #1e3a2d;
    --bd-wall: #b9b8b2;
    --bd-coping: #6c7fae;
    --bd-pot: #7a4630;
    --bd-bush: #2c4d36;
    --bd-bloom: #a8473a;
    --bd-floor: #4c4639;
    --bd-floor-alt: #443f33;
    --bd-joint: #6e685b;
    --bd-band: #3a58a8;
  }

  .sea {
    fill: var(--bd-sea);
  }

  .horizon {
    fill: none;
    stroke: var(--bd-sea-far);
    stroke-width: 6;
  }

  .island {
    fill: var(--bd-island);
    stroke: var(--bd-ink);
    stroke-width: 1.4;
    stroke-opacity: 0.55;
  }

  .island.haze {
    stroke: none;
    opacity: 0.7;
  }

  .wave {
    fill: none;
    stroke: var(--bd-wave);
    stroke-width: 1.4;
    opacity: 0.75;
  }

  .rock {
    fill: var(--bd-rock);
    stroke: var(--bd-ink);
    stroke-width: 2;
  }

  .cypress {
    fill: var(--bd-cypress);
    stroke: var(--bd-ink);
    stroke-width: 1.4;
  }

  .parapet {
    fill: var(--bd-wall);
    stroke: var(--bd-ink);
    stroke-width: 1.6;
  }

  .coping {
    fill: var(--bd-coping);
  }

  .pot {
    fill: var(--bd-pot);
    stroke: var(--bd-ink);
    stroke-width: 1.4;
  }

  .bush {
    fill: var(--bd-bush);
    stroke: var(--bd-ink);
    stroke-width: 1.2;
  }

  .bloom {
    fill: var(--bd-bloom);
  }

  .chart {
    fill: none;
    stroke: var(--bd-moon);
    stroke-width: 0.8;
    stroke-dasharray: 2 3;
    opacity: 0.6;
  }

  /* --------------------------------------------------- A garden below a little Olympus */

  [data-scene='kids'] {
    --bd-sky-top: #9fd4fb;
    --bd-sky-low: #fdf0f2;
    --bd-sun: #ffb627;
    --bd-moon: #fff1c2;
    --bd-cloud: #ffffff;
    --bd-cloud-line: rgb(59 42 74 / 0.3);
    --bd-ink: #3b2a4a;
    --bd-snow: #ffffff;
    --bd-hill-far: #c3eadb;
    --bd-mount: #b9c9f4;
    --bd-hill: #8fd3c1;
    --bd-trunk: #a8714f;
    --bd-crown: #5fbf8f;
    --bd-hedge: #45a985;
    --bd-blossom-a: #ff7a6b;
    --bd-blossom-b: #ffd85e;
    --bd-floor: #9fdc8c;
    --bd-floor-alt: #8fd27d;
    --bd-petal: #fffaf0;
    --bd-heart: #ffb627;
  }

  :global(:root[data-theme='dark']) [data-scene='kids'] {
    --bd-sky-top: #1f2557;
    --bd-sky-low: #45305c;
    --bd-cloud: #4a4472;
    --bd-cloud-line: rgb(226 220 240 / 0.25);
    --bd-ink: rgb(237 231 250 / 0.45);
    --bd-snow: #d8d4f0;
    --bd-hill-far: #36396b;
    --bd-mount: #484d8a;
    --bd-hill: #2f4f6e;
    --bd-trunk: #5a4040;
    --bd-crown: #2b5f60;
    --bd-hedge: #24504d;
    --bd-blossom-a: #a8546a;
    --bd-blossom-b: #b5a04a;
    --bd-floor: #2d5548;
    --bd-floor-alt: #284c41;
    --bd-petal: #cfcbe6;
    --bd-heart: #b5a04a;
  }

  .hill {
    stroke: var(--bd-ink);
    stroke-width: 1.8;
  }

  .far-hill {
    fill: var(--bd-hill-far);
    stroke-opacity: 0.55;
  }

  .mount {
    fill: var(--bd-mount);
  }

  .near-hill {
    fill: var(--bd-hill);
  }

  .trunk {
    fill: var(--bd-trunk);
    stroke: var(--bd-ink);
    stroke-width: 1.2;
  }

  .crown {
    fill: var(--bd-crown);
    stroke: var(--bd-ink);
    stroke-width: 1.4;
  }

  .hedge {
    fill: var(--bd-hedge);
    stroke: var(--bd-ink);
    stroke-width: 1.6;
  }

  .blossom.a {
    fill: var(--bd-blossom-a);
  }

  .blossom.b {
    fill: var(--bd-blossom-b);
  }

  .petal {
    fill: var(--bd-petal);
  }

  .heart {
    fill: var(--bd-heart);
  }

  .firefly {
    fill: #ffe38a;
  }

  .firefly-glow {
    fill: #ffe38a;
    opacity: 0.18;
  }

  .glint {
    fill: none;
    stroke: var(--bd-glint);
    stroke-width: 1.4;
  }

  /* ------------------------------------------------------------ Living scenery */

  /* Slow and quiet, far from the board: whole layers moved by the compositor (styles.css). */
  @media (prefers-reduced-motion: no-preference) {
    :global(:root[data-scenery='live']) .twinkle {
      --dim: 0.3;
      animation: scenery-twinkle 3s ease-in-out infinite alternate;
    }

    :global(:root[data-scenery='live']) .glints {
      --dim: 0;
      animation-duration: 1.7s;
    }

    :global(:root[data-scenery='live']) .drift {
      --drift: 1.4%;
      animation: scenery-drift 34s ease-in-out -12s infinite alternate;
    }

    :global(:root[data-scenery='live']) .drift.bank {
      --drift: 0.7%;
      animation-duration: 47s;
      animation-delay: -20s;
    }

    :global(:root[data-scenery='live']) .drift.bank.back {
      animation-duration: 61s;
      animation-direction: alternate-reverse;
    }

    :global(:root[data-scenery='live']) .hover {
      --hover-x: 0.8%;
      --hover-y: 1.6%;
      animation: scenery-hover 16s ease-in-out infinite;
    }

    :global(:root[data-scenery='live']) .sway {
      /* The cypresses' feet, 72 units above the horizon in a drawing 600 units tall. */
      transform-origin: 50% 88%;
      animation: bd-sway 6s ease-in-out infinite alternate;
    }

    :global(:root[data-scenery='live']) .procession {
      animation: scenery-flow 80s linear infinite reverse;
    }

    :global(:root[data-scenery='live']) .flame {
      animation: scenery-flicker 1.9s ease-in-out infinite;
    }

    :global(:root[data-scenery='live']) .fireflies {
      --hover-x: 0.4%;
      --hover-y: 1.4%;
      --dim: 0.15;
      animation:
        scenery-hover 9s ease-in-out infinite,
        scenery-twinkle 1.6s ease-in-out infinite alternate;
    }
  }

  @keyframes bd-sway {
    from {
      transform: skewX(-1.5deg);
    }
    to {
      transform: skewX(1.5deg);
    }
  }
</style>
