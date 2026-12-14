<script lang="ts">
  // An Olympus scene behind the board, one per piece style, by day or by night (PLAN.md
  // §4 quater). The board stands on a floor of the scene, drawn with the board's own perspective
  // (the same `project`), so the two meet at one vanishing point; the landscape stands behind the
  // floor's far edge, the horizon, and never under the board. Both are sized in board widths and
  // placed from the board's box, so the scene keeps its proportions on any screen.
  //
  // The drawing itself is in ../scenery.ts. Here it is stacked in layers: each part that moves is a
  // small `<svg>` of its own (a «patch» of the landscape), moved only with `translate`, `rotate`,
  // `scale` or `opacity`, so the compositor animates it without repainting anything.
  // Decorative only: the board keeps its squares and frame on top.
  import type { PieceStyle } from '../../core/settings';
  import { arcPoint, type Sky } from '../../core/sky';
  import {
    BACK,
    BOARD_SHADOW,
    BUTTERFLY_WING,
    CLOUDS,
    FLOOR_H,
    FOOTPRINT,
    LEFT,
    PROCESSION,
    PROCESSION_PERIOD,
    RIGHT,
    S,
    SKY_H,
    X_MAX,
    X_MIN,
    amphora,
    band,
    cypress,
    daisies,
    diamonds,
    dot,
    glitter,
    gull,
    hedge,
    hills,
    island,
    line,
    meander,
    moon,
    olive,
    random,
    range,
    rays,
    slabs,
    sparkle,
    starField,
    stripes,
    tileRow,
    tufts,
    waves,
  } from '../scenery';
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

  const WIDTH = RIGHT - LEFT;

  /**
   * The sky's arc over the board's span: up from behind the ranges (or the sea) on the left, down on
   * the right, rising steeply so that the sun soon clears the mountains.
   */
  const SKY_ARC = { cx: S / 2, rx: 175, base: 10, ry: 126, lift: 0.45 };
  /** Where each scene draws the sun or the moon when the clock does not move it. */
  const REST = {
    marble: { x: 52, y: -116 },
    lapis: { x: 338, y: -112 },
    kids: { x: 54, y: -116 },
    pottery: null,
  } as const;
  const body = $derived(sky ? arcPoint(sky.progress, SKY_ARC) : (REST[style] ?? { x: 0, y: 0 }));

  /** A layer of the landscape: the part of the scene it shows, and where that part goes. */
  function patch(x: number, y: number, w: number, h: number, viewBox = `${x} ${y} ${w} ${h}`) {
    return { viewBox, style: `--x:${x};--y:${y};--w:${w};--h:${h}` };
  }
  /** A square layer centred on a point that moves, drawn round its own (0, 0). */
  const around = (c: { x: number; y: number }, r: number) =>
    patch(c.x - r, c.y - r, 2 * r, 2 * r, `${-r} ${-r} ${2 * r} ${2 * r}`);

  /** The whole landscape, from the top of the sky to just under the horizon. */
  const FAR = patch(LEFT, -SKY_H - 10, WIDTH, SKY_H + 16);
  /** The sky alone, for the stars and the clouds. */
  const SKY = patch(LEFT, -SKY_H - 10, WIDTH, SKY_H + 10);

  /** Just in front of the board, where it shows in both views: past the near edge of the tilted
   * board and below the flat one. */
  const BAND_Y = 512;

  // ------------------------------------------------------------------ Floors

  const MARBLE = slabs(7, [84, 84], [120, 150], [0.26, 0.16], 0.42);
  /** The stone lip along the terrace's far edge: its top, and the face turned to the board. */
  const CURB = { top: 8, face: 10 };
  const MARBLE_KEY = meander(BAND_Y + 7, 28);
  const POTTERY = diamonds(29, 76, 0.3, 4.6);
  const POTTERY_KEY = meander(BAND_Y + 8, 30);
  const LAPIS = slabs(23, [62, 78, 56, 70, 84], [64, 128], [0.22, 0.14]);
  const LAPIS_BAND = tileRow(BAND_Y + 9, 20, 32, 4);
  const LAWN = stripes(64);
  const TUFTS = tufts(71, 260);
  const DAISIES = daisies(5);

  // ------------------------------------------------------------------ Skies

  const STARS = starField(11, 3, 170, 9);
  /** A star that falls across the night now and then: drawn from its head back along its trail. */
  const METEOR = 'M0 0L-26-9';

  /** The clouds of each scene, in two heights that the wind moves at two speeds: which shape,
   * where (within one period of the flow) and how big. */
  type CloudSpot = readonly [shape: 0 | 1 | 2, x: number, y: number, scale: number];
  const CLOUD_PERIOD = 1000;
  const CLOUD_REPEATS = [-2 * CLOUD_PERIOD, -CLOUD_PERIOD, 0, CLOUD_PERIOD];
  const CLOUDSCAPE: Record<
    Exclude<PieceStyle, 'pottery'>,
    readonly [readonly CloudSpot[], readonly CloudSpot[]]
  > = {
    marble: [
      [
        [1, 96, -122, 0.62],
        [2, 470, -132, 0.7],
        [0, 780, -116, 0.66],
      ],
      [
        [0, 262, -92, 0.72],
        [2, 610, -100, 0.6],
        [1, 900, -90, 0.5],
      ],
    ],
    lapis: [
      [
        [2, 140, -128, 0.7],
        [1, 560, -134, 0.56],
      ],
      [
        [0, 30, -100, 0.6],
        [1, 420, -96, 0.5],
        [2, 800, -106, 0.66],
      ],
    ],
    kids: [
      [
        [0, 150, -128, 0.9],
        [1, 520, -134, 0.8],
        [2, 860, -124, 1],
      ],
      [
        [1, 300, -94, 0.72],
        [0, 700, -100, 0.86],
        [2, 20, -90, 0.9],
      ],
    ],
  };

  // ------------------------------------------------------------------ Olympus

  // Peaks in the haze, far peaks, the massif with the temple, nearer ridges and the sea of cloud.
  const OLYMPUS_HAZE = range(19, 52, 96, [60, 110], 999);
  const OLYMPUS_FAR = range(3, 46, 84, [44, 80], 66, [200, 470]);
  const OLYMPUS_NEAR = range(9, 20, 40, [50, 90], 99);
  const OLYMPUS_MASSIF =
    'M150 6L176-8L200-22L222-30L244-46L262-54L280-66H352L370-56L388-60L410-44L434-36L458-22L486-10L504 6z';
  const OLYMPUS_MASSIF_SHADE =
    'M352-66L370-56L388-60L410-44L434-36L458-22L486-10L504 6H384L390-10L376-24L384-40L366-50L370-58z';
  const OLYMPUS_MASSIF_RIDGES =
    'M262-54L268-42L258-30L264-18M222-30L230-20L224-10M244-46L238-38M410-44L404-30L412-18M434-36L440-24';
  const OLYMPUS_MASSIF_SNOW =
    'M280-66L262-54L244-46L250-42L258-47L266-44L274-52L280-55zM352-66L370-56L388-60L410-44L404-40L396-46L388-50L380-47L370-50L362-56L352-57z';
  const OLYMPUS_MASSIF_SNOW_SHADE = 'M370-56L388-60L410-44L404-40L396-46L388-50L380-47L372-50z';
  /** The sacred way, zigzagging up to the temple. */
  const OLYMPUS_WAY = 'M306-66L292-58L303-50L287-41L298-32L280-22L290-12';

  // ------------------------------------------------------------------ The Aegean

  const SEA_TOP = -56;
  const SEA_WAVES = [waves(41, [0, 1, 2, 3]), waves(43, [4, 5, 6])];
  const SEA = patch(LEFT, SEA_TOP, WIDTH, -SEA_TOP - 14);
  const GLITTER = glitter(67, SEA_TOP, -16);
  const HEADLAND = 'M-840 6V-64L-200-66L-120-70L-60-74L-20-72H104L118-60L124-40L132-20L140 6z';
  const HEADLAND_FACE = 'M104-72L118-60L124-40L132-20L140 6H108L112-16L100-36L104-54L90-72z';
  const HEADLAND_TOP = 'M-840-64L-200-66L-120-70L-60-74L-20-72H104';
  const HEADLAND_LINES =
    'M118-60L109-50M124-40L113-36M132-20L120-14M-20-72L-34-60L-22-50M-120-70L-132-58M-250-66L-240-52L-256-44' +
    'M30-72L22-58L34-46M-420-64L-432-50M-600-64L-590-52L-604-42M60-44L74-40M-70-40L-54-36M-170-30L-150-28';
  const ISLANDS = [
    island(160, SEA_TOP, 96, 13),
    island(-360, SEA_TOP, 146, 17),
    island(540, SEA_TOP, 150, 15),
  ];
  const ISLANDS_HAZE = [
    island(300, SEA_TOP, 46, 6),
    island(-90, SEA_TOP, 40, 5),
    island(820, SEA_TOP, 70, 7),
  ];
  /** A village on the nearest island: a handful of whitewashed houses. */
  const VILLAGE = 'M190-60h3v2.4h-3zM194.6-61.4h2.6v3h-2.6zM199-59.6h3.4v2.2H199zM204-60.8h2.4v2.6H204z';
  const CYPRESSES = [
    cypress(4, -72, 34),
    cypress(-10, -72, 24),
    cypress(96, -72, 28),
    cypress(-150, -70, 20),
  ];
  const POTS = [16, 384, -220, 620, -560, 980];
  /** A boat under sail, drawn round the middle of its waterline. */
  const BOAT = {
    hull: 'M-9-0.4L-6.6 3H6.2L9.4-0.4z',
    sail: 'M1-13L8.4-2.2H1z',
    jib: 'M-0.8-11.4L-6.2-2.2H-0.8z',
  };
  /** It leaves from behind the headland and sails out of the picture. */
  const BOAT_RUN = { from: 112, to: RIGHT + 30, y: -46, size: 28 };

  // ------------------------------------------------------------------ The children's garden

  const KIDS_FAR = hills(43, 40, 70, [140, 220]);
  const KIDS_NEAR = hills(47, 16, 34, [110, 170]);
  // A little Olympus with a level summit, so the temple stands on it and not on the slope.
  const KIDS_MOUNT =
    'M200 6C226-28 246-58 262-76C265-81 269-84 274-84H322C327-84 331-81 334-76C350-58 370-28 396 6z';
  const KIDS_MOUNT_SHADE = 'M322-84C327-84 331-81 334-76C350-58 370-28 396 6H346C348-26 336-62 318-84z';
  const KIDS_MOUNT_SNOW =
    'M274-84H322C327-84 331-81 334-76L342-67C337-63 333-69 328-65C323-70 318-66 313-71C308-67 303-72 298-68' +
    'C293-72 288-67 283-71C278-66 273-70 268-65C263-69 259-63 254-67L262-76C265-81 269-84 274-84z';
  const KIDS_MOUNT_SNOW_SHADE =
    'M322-84C327-84 331-81 334-76L342-67C337-63 333-69 328-65C326-72 323-79 318-84z';
  const KIDS_HEDGE = hedge(53, -10);
  const OLIVES = (
    [
      [-60, -28, 1.1],
      [36, -18, 1],
      [118, -24, 0.9],
      [430, -22, 1],
      [520, -30, 1.1],
      [-200, -20, 1],
      [700, -18, 0.95],
      [-420, -26, 1.05],
      [900, -24, 1],
    ] as const
  ).map(([x, y, s]) => olive(x, y, s));
  const BUTTERFLIES = [
    { x: 96, y: -30, tint: 'a', delay: 0 },
    { x: 322, y: -34, tint: 'b', delay: -3.4 },
    { x: -180, y: -32, tint: 'b', delay: -6.1 },
    { x: 640, y: -30, tint: 'a', delay: -1.7 },
  ] as const;
  const FIREFLIES = (() => {
    const next = random(61);
    return Array.from({ length: 26 }, () => ({
      x: -500 + next() * 1400,
      y: -6 - next() * 40,
      r: 0.9 + next() * 0.8,
    }));
  })();
  const FIREFLY_FIELD = patch(-520, -60, 1440, 64);

  // ------------------------------------------------------------------ The potter's courtyard

  const AMPHORAE = [24, 376, -170, 570, -360, 760, -620, 1010].map((x) => amphora(x, 62));
  /** The oil lamp on the ledge above the frieze, lit by night. */
  const LAMP = { x: 330, y: -123.5 };
  const LAMP_BODY =
    `M${LAMP.x - 11} ${LAMP.y}C${LAMP.x - 11} ${LAMP.y - 7} ${LAMP.x + 5} ${LAMP.y - 8} ${LAMP.x + 9} ${LAMP.y - 5}` +
    `L${LAMP.x + 14} ${LAMP.y - 6}L${LAMP.x + 13} ${LAMP.y - 3}L${LAMP.x + 6} ${LAMP.y}z` +
    `M${LAMP.x - 11} ${LAMP.y - 3}C${LAMP.x - 16} ${LAMP.y - 4} ${LAMP.x - 16} ${LAMP.y - 9} ${LAMP.x - 11} ${LAMP.y - 6}`;
  /** The flame's layer, drawn round the wick. */
  const FLAME = { x: LAMP.x + 13, y: LAMP.y - 6 };
  /** By day, with the theme by the hour, a patch of sunlight crosses the potter's wall. */
  const sunPatch = $derived(sky?.day ? -260 + sky.progress * 920 : null);

  /** The board's box height over its width, and how far the horizon stands above it. */
  const ratio = $derived(perspective ? FOOTPRINT : 1);
  const lift = $derived(perspective ? 0 : 0.03);
  /* How high the horizon may go. The tilted board's far edge sits low enough for the landscape to
     show behind it; the flat board would hide whatever stands below its top edge, so there the
     horizon always sits just above the board. */
  const skyMin = $derived(perspective ? '18cqh' : '0px');
</script>

<!-- A cloud: its shaded body, the lit part on top (the same shape, a little up and to the left)
     and its outline. -->
{#snippet cloud(shape: 0 | 1 | 2, x: number, y: number, s: number)}
  <g transform="translate({x} {y}) scale({s})">
    <path class="cloud-shade" d={CLOUDS[shape]} />
    <g clip-path="url(#bd-cloud-{shape})">
      <path class="cloud-lit" d={CLOUDS[shape]} transform="translate(-1.4 -3)" />
    </g>
    <path class="cloud-line" d={CLOUDS[shape]} style:stroke-width="{1.4 / s}px" />
  </g>
{/snippet}

<div
  class="backdrop"
  data-scene={style}
  style:--ratio={ratio}
  style:--lift={lift}
  style:--sky-min={skyMin}
  aria-hidden="true"
>
  <!-- Behind the floor: the landscape, its horizon at y = 0, in stacked layers. First the sky. -->
  <svg class="far" {...FAR}>
    <defs>
      <linearGradient id="bd-sky" x1="0" y1={-SKY_H} x2="0" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="var(--bd-sky-top)" />
        <stop offset="0.55" stop-color="var(--bd-sky-mid)" />
        <stop offset="1" stop-color="var(--bd-sky-low)" />
      </linearGradient>
      <linearGradient id="bd-glow" x1="0" y1={-SKY_H} x2="0" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#f0a35e" stop-opacity="0" />
        <stop offset="0.55" stop-color="#f0a35e" stop-opacity="0.3" />
        <stop offset="1" stop-color="#f2905a" stop-opacity="0.85" />
      </linearGradient>
      <linearGradient id="bd-haze" x1="0" y1="-64" x2="0" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="var(--bd-haze)" stop-opacity="0" />
        <stop offset="1" stop-color="var(--bd-haze)" stop-opacity="0.75" />
      </linearGradient>
      <radialGradient id="bd-light">
        <stop offset="0" stop-color="var(--bd-light)" stop-opacity="0.5" />
        <stop offset="1" stop-color="var(--bd-light)" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="bd-aura">
        <stop offset="0.2" stop-color="var(--bd-sun)" stop-opacity="0.5" />
        <stop offset="0.5" stop-color="var(--bd-sun)" stop-opacity="0.16" />
        <stop offset="1" stop-color="var(--bd-sun)" stop-opacity="0" />
      </radialGradient>
      <!-- Moonlight comes from the lit crescent, not from the whole disc, and dies away fast. -->
      <radialGradient id="bd-moonlight">
        <stop offset="0" stop-color="var(--bd-moon)" stop-opacity="0.3" />
        <stop offset="0.3" stop-color="var(--bd-moon)" stop-opacity="0.15" />
        <stop offset="0.55" stop-color="var(--bd-moon)" stop-opacity="0.055" />
        <stop offset="0.8" stop-color="var(--bd-moon)" stop-opacity="0.014" />
        <stop offset="1" stop-color="var(--bd-moon)" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="bd-disc" cx="0.4" cy="0.38" r="0.7">
        <stop offset="0" stop-color="var(--bd-sun-core)" />
        <stop offset="1" stop-color="var(--bd-sun)" />
      </radialGradient>
      <linearGradient id="bd-bank" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="var(--bd-cloud)" stop-opacity="0" />
        <stop offset="0.55" stop-color="var(--bd-cloud)" stop-opacity="0.5" />
        <stop offset="1" stop-color="var(--bd-cloud)" stop-opacity="0.92" />
      </linearGradient>
      <linearGradient id="bd-sea" x1="0" y1={SEA_TOP} x2="0" y2="-12" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="var(--bd-sea-far)" />
        <stop offset="0.3" stop-color="var(--bd-sea)" />
        <stop offset="1" stop-color="var(--bd-sea-deep)" />
      </linearGradient>
      <linearGradient id="bd-wall" x1="0" y1={-SKY_H} x2="0" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="var(--bd-wall-light)" stop-opacity="0.16" />
        <stop offset="0.5" stop-color="var(--bd-wall-light)" stop-opacity="0" />
        <stop offset="0.72" stop-color="var(--bd-wall-shade)" stop-opacity="0" />
        <stop offset="1" stop-color="var(--bd-wall-shade)" stop-opacity="0.2" />
      </linearGradient>
      {#each CLOUDS as d, i (i)}
        <clipPath id="bd-cloud-{i}"><path {d} /></clipPath>
      {/each}
    </defs>
    <rect class="sky" x={LEFT} y={-SKY_H - 10} width={WIDTH} height={SKY_H + 16} fill="url(#bd-sky)" />
    <!-- Sunrise and sunset warm the sky from the horizon up (a wall stands there in Pottery). -->
    {#if sky && sky.glow > 0 && style !== 'pottery'}
      <rect
        class="glow"
        x={LEFT}
        y={-SKY_H - 10}
        width={WIDTH}
        height={SKY_H + 16}
        fill="url(#bd-glow)"
        style:opacity={sky.glow}
      />
    {/if}
    {#if style === 'lapis'}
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
    {:else if style === 'pottery'}
      <!-- A wall painted like the body of a vase, from the floor up: rays, key, procession,
           tongues, a ledge with a row of dots, and ivy round the rim. -->
      <defs>
        <pattern id="bd-rays" width="14" height="20" y="-27" patternUnits="userSpaceOnUse">
          <path class="figure" d="M1 20L7 0L13 20z" />
        </pattern>
        <pattern id="bd-key" width="24" height="24" y="-57" patternUnits="userSpaceOnUse">
          <path class="key" d="M0 22H24M20 22V2H4V16H14V8H10" />
        </pattern>
        <pattern id="bd-tongues" width="16" height="20" y="-119" patternUnits="userSpaceOnUse">
          <path class="figure" d="M2 0H14V10A6 6 0 0 1 2 10z" />
          <path class="tongue-line" d="M8 1.5V9" />
        </pattern>
        <pattern id="bd-dots" width="7" height="5" y="-130.5" patternUnits="userSpaceOnUse">
          <circle class="figure" cx="3.5" cy="2.5" r="1.4" />
        </pattern>
        <pattern id="bd-ivy" width="30" height="18" y="-150.5" patternUnits="userSpaceOnUse">
          <path class="stem" d="M0 9Q7.5 5 15 9T30 9" />
          <path
            class="figure"
            d="M7.5 6.4C4.3 4.6 3.4 1.4 5.6 0.9C6.8 0.7 7.5 1.7 7.5 2.6C7.5 1.7 8.2 0.7 9.4 0.9C11.6 1.4 10.7 4.6 7.5 6.4z
               M22.5 11.6C19.3 13.4 18.4 16.6 20.6 17.1C21.8 17.3 22.5 16.3 22.5 15.4C22.5 16.3 23.2 17.3 24.4 17.1C26.6 16.6 25.7 13.4 22.5 11.6z"
          />
          <path
            class="accent-dot"
            d="M15 5.2a1.1 1.1 0 1 0 0.01 0zM0 12.6a1.1 1.1 0 1 0 0.01 0zM30 12.6a1.1 1.1 0 1 0 0.01 0z"
          />
        </pattern>
      </defs>
      <path class="figure" d="M{LEFT} 0V-5H{RIGHT}V0z" />
      <rect x={LEFT} y="-27" width={WIDTH} height="20" fill="url(#bd-rays)" />
      <path class="figure" d="M{LEFT}-29V-31.5H{RIGHT}V-29z" />
      <rect x={LEFT} y="-57" width={WIDTH} height="24" fill="url(#bd-key)" />
      <path class="figure" d="M{LEFT}-59V-61.5H{RIGHT}V-59z" />
      <path class="figure" d="M{LEFT}-95V-97.5H{RIGHT}V-95z" />
      <rect x={LEFT} y="-119" width={WIDTH} height="20" fill="url(#bd-tongues)" />
      <path class="figure" d="M{LEFT}-121V-123.5H{RIGHT}V-121z" />
      <rect x={LEFT} y="-130.5" width={WIDTH} height="5" fill="url(#bd-dots)" />
      <rect x={LEFT} y="-150.5" width={WIDTH} height="18" fill="url(#bd-ivy)" />
      <!-- Fine lines of added colour, as a potter lays them over the glaze. -->
      <path
        class="accent"
        d="M{LEFT}-6.2H{RIGHT}M{LEFT}-32.8H{RIGHT}M{LEFT}-62.8H{RIGHT}M{LEFT}-93.6H{RIGHT}M{LEFT}-124.8H{RIGHT}M{LEFT}-131.6H{RIGHT}"
      />
      <rect class="day" x={LEFT} y={-SKY_H - 10} width={WIDTH} height={SKY_H + 10} fill="url(#bd-wall)" />
    {/if}
  </svg>

  {#if style === 'pottery'}
    <!-- The procession goes round the wall, slowly, as if the vase were turning. -->
    <svg
      class="far procession"
      {...patch(LEFT, -92, WIDTH, 28)}
      style:--period="{(PROCESSION_PERIOD / WIDTH) * 100}%"
    >
      {#each PROCESSION as f, i (i)}
        <g transform="translate({f.x} -65)">
          <path class="figure" d={f.fill} />
          {#if f.limbs}<path class="limb" d={f.limbs} />{/if}
          <path class="incised" d={f.incised} />
        </g>
      {/each}
    </svg>
    <svg class="far" {...FAR}>
      {#each AMPHORAE as a, i (i)}
        <path class="clearing" d={a.handles + a.body} />
        <path class="cast" d={a.body} transform="translate(5 0)" />
        <path class="handle" d={a.handles} />
        <path class="amphora" d={a.body} />
        <path class="reserve" d={a.band} />
        <path class="reserve fine" d={a.reserve} />
        <path class="accent" d={a.accent} />
      {/each}
      <!-- The oil lamp on the ledge: dark by day, lit by night. -->
      <path class="clearing" d={LAMP_BODY} />
      <path class="lamp" d={LAMP_BODY} />
      {#if sunPatch !== null}
        <ellipse class="sun-patch day" cx={sunPatch} cy="-70" rx="150" ry="95" fill="url(#bd-light)" />
      {/if}
    </svg>
    <svg class="far night flame" {...around({ x: FLAME.x, y: FLAME.y - 6 }, 40)}>
      <circle class="lamp-glow" cx="0" cy="-2" r="38" fill="url(#bd-light)" />
      <path class="lamp-flame" d="M0 6C-4 3-1-2 1-6C4-1 4 4 0 6z" />
      <path class="lamp-core" d="M0.2 5.2C-1.6 3.6-0.4 1 0.8-1.2C2.2 1.4 2 3.8 0.2 5.2z" />
    </svg>
  {:else}
    <!-- The sun or the moon: its light, breathing or turning with its rays, and the body itself. -->
    <svg class="far aura {style === 'marble' ? 'breathe' : 'spin'}" {...around(body, 72)}>
      <circle class="day" r="70" fill="url(#bd-aura)" />
      <circle class="night" cx="-8" r="32" fill="url(#bd-moonlight)" />
      {#if style === 'lapis'}
        <path class="ray day" d={rays(0, 0, 20, 27, 12)} />
      {:else if style === 'kids'}
        <path class="ray day" d={rays(0, 0, 22, 30, 10)} />
      {/if}
    </svg>
    <svg class="far body" {...around(body, 20)}>
      <g class="day">
        <circle class="sun" r={style === 'kids' ? 16 : 15} fill="url(#bd-disc)" />
        <circle class="sun-rim" r={style === 'kids' ? 16 : 15} />
      </g>
      <g class="night">
        <circle class="moon-dark" r={style === 'kids' ? 14 : 13} />
        <path class="moon" d={moon(0, 0, style === 'kids' ? 14 : 13)} />
      </g>
    </svg>
    <!-- Night skies twinkle, a set of stars at a time. -->
    {#each STARS as stars, i (i)}
      <svg
        class="far night twinkle"
        {...SKY}
        style:animation-delay="{-i * 2.3}s"
        style:animation-duration="{3.1 + i * 0.9}s"
      >
        <path class="star" d={stars} />
      </svg>
    {/each}
    <svg class="far night meteor" {...patch(body.x < 200 ? 250 : 20, -142, 130, 50, '-34 -14 130 50')}>
      <path class="trail" d={METEOR} />
    </svg>
    <!-- The clouds cross the sky on the wind, the high ones slower. -->
    {#each CLOUDSCAPE[style] as clouds, i (i)}
      <svg
        class="far flow clouds"
        class:low={i === 1}
        {...SKY}
        style:--period="{(-CLOUD_PERIOD / WIDTH) * 100}%"
      >
        {#each CLOUD_REPEATS as offset (offset)}
          {#each clouds as [shape, x, y, s], k (k)}
            {@render cloud(shape, offset + x, y, s)}
          {/each}
        {/each}
      </svg>
    {/each}
    {#if style === 'marble'}
      <svg class="far" {...FAR}>
        <path class="range haze-range" d={OLYMPUS_HAZE.d} />
        <path class="range far-range" d={OLYMPUS_FAR.d} />
        <path class="shade far-shade" d={OLYMPUS_FAR.shade} />
        <path class="snow" d={OLYMPUS_FAR.snow} />
        <path class="snow-shade" d={OLYMPUS_FAR.snowShade} />
        <path class="range-line far-line" d={OLYMPUS_FAR.d} />
        <rect x={LEFT} y="-64" width={WIDTH} height="70" fill="url(#bd-haze)" />
        <path class="range massif" d={OLYMPUS_MASSIF} />
        <path class="shade massif-shade" d={OLYMPUS_MASSIF_SHADE} />
        <path class="hatch" d={OLYMPUS_MASSIF_RIDGES} />
        <path class="snow" d={OLYMPUS_MASSIF_SNOW} />
        <path class="snow-shade" d={OLYMPUS_MASSIF_SNOW_SHADE} />
        <path class="way" d={OLYMPUS_WAY} />
        <path class="range-line massif-line" d={OLYMPUS_MASSIF} />
        <!-- By night the temple keeps a fire lit. -->
        <circle class="night" cx="316" cy="-80" r="44" fill="url(#bd-light)" />
        <Temple x={316} y={-66} scale={0.3} />
        <path class="range near-range" d={OLYMPUS_NEAR.d} />
        <path class="shade near-shade" d={OLYMPUS_NEAR.shade} />
        <path class="range-line" d={OLYMPUS_NEAR.d} />
        <!-- The sea of cloud below the summit: a veil that thickens towards the terrace, not drawn
             clouds (as rows of them it read as a scalloped border). -->
        <rect x={LEFT} y="-30" width={WIDTH} height="32" fill="url(#bd-bank)" />
      </svg>
      <!-- An eagle wheels over the summit. -->
      <svg class="far day hover eagle" {...patch(130, -140, 60, 30)}>
        <path class="gull" d={gull(160, -124, 1.5)} />
      </svg>
    {:else if style === 'lapis'}
      <svg class="far" {...FAR}>
        <rect x={LEFT} y={SEA_TOP} width={WIDTH} height={-SEA_TOP} fill="url(#bd-sea)" />
        <path class="horizon" d="M{LEFT} {SEA_TOP + 0.6}H{RIGHT}" />
        {#each ISLANDS_HAZE as isle, i (i)}
          <path class="island haze" d={isle.d} />
        {/each}
        {#each ISLANDS as isle, i (i)}
          <path class="island" d={isle.d} />
          <path class="island-shade" d={isle.shade} />
          <path class="island-line" d={isle.d} />
        {/each}
        <path class="village" d={VILLAGE} />
      </svg>
      <!-- The swell: far and near waves sway apart. -->
      {#each SEA_WAVES as d, i (i)}
        <svg class="far swell" class:near={i === 1} {...SEA}>
          <path class="wave" {d} />
        </svg>
      {/each}
      <!-- Light on the water under the sun, or under the moon, sparkling. -->
      {#each GLITTER as d, i (i)}
        <svg
          class="far twinkle glints"
          {...patch(body.x - 40, SEA_TOP, 80, 42, `-40 ${SEA_TOP} 80 42`)}
          style:animation-delay="{-i * 1.1}s"
        >
          <path class="glint" {d} />
        </svg>
      {/each}
      <!-- A boat sails out from behind the headland. -->
      <svg
        class="far boat"
        {...patch(BOAT_RUN.from - BOAT_RUN.size / 2, BOAT_RUN.y - 19, BOAT_RUN.size, 24, '-14 -19 28 24')}
        style:--period="{(-(BOAT_RUN.to - BOAT_RUN.from) / BOAT_RUN.size) * 100}%"
      >
        <path class="sail" d={BOAT.sail} />
        <path class="sail jib" d={BOAT.jib} />
        <path class="mast" d="M0-0.4V-14" />
        <path class="hull" d={BOAT.hull} />
        <path class="wake" d="M-13 3.6H-8M8 3.6H13" />
      </svg>
      <svg class="far" {...FAR}>
        <path class="rock" d={HEADLAND} />
        <path class="rock-face" d={HEADLAND_FACE} />
        <path class="scrub" d={HEADLAND_TOP} />
        <path class="hatch" d={HEADLAND_LINES} />
        <path class="rock-line" d={HEADLAND} />
      </svg>
      <!-- The cypresses sway in the wind, each from its foot on the headland. -->
      <svg class="far sway" {...patch(-170, -108, 290, 38)}>
        {#each CYPRESSES as c, i (i)}
          <path class="cypress" d={c.d} />
          <path class="cypress-light" d={c.light} />
        {/each}
      </svg>
      <svg class="far" {...FAR}>
        <Temple x={50} y={-72} scale={0.28} />
        <!-- The terrace wall, whitewashed, with a pot of geraniums at each corner of the view. -->
        <path class="parapet" d="M{LEFT} 0V-12H{RIGHT}V0z" />
        <path class="parapet-shade" d="M{LEFT} 0V-3.4H{RIGHT}V0z" />
        <path class="coping" d="M{LEFT}-12V-15.5H{RIGHT}V-12z" />
        <path class="coping-light" d="M{LEFT}-14.9H{RIGHT}" />
        {#each POTS as px (px)}
          <path class="cast" d="M{px - 5} -15.6h17l-2 2.6h-15z" />
          <path class="pot" d="M{px - 7} -16L{px - 6} -29H{px + 6}L{px + 7} -16z" />
          <path class="pot-shade" d="M{px + 2.4} -29H{px + 6}L{px + 7} -16H{px + 3.2}z" />
          <path class="pot" d="M{px - 7.6} -31.4h15.2v2.8h-15.2z" />
          <path
            class="bush"
            d={dot(px - 6, -35.5, 6) + dot(px + 5.5, -36.5, 6) + dot(px, -42.5, 7) + dot(px - 0.5, -36, 5)}
          />
          <path
            class="bush-light"
            d="M{px - 9.6} -38.4a4.6 4.6 0 0 1 5-2.6M{px - 4.4} -46a5.4 5.4 0 0 1 5.6-3"
          />
          <path
            class="bloom"
            d={dot(px - 7, -38.5, 1.9) +
              dot(px + 4, -43.5, 1.9) +
              dot(px + 7.5, -34.5, 1.9) +
              dot(px - 1, -46.5, 1.9) +
              dot(px - 1.5, -34.5, 1.6)}
          />
        {/each}
      </svg>
      <!-- Gulls by day, gliding in loops of their own. -->
      <svg class="far day hover" {...patch(222, -108, 60, 30)}>
        <path class="gull" d={gull(250, -98, 1) + gull(268, -88, 0.8)} />
      </svg>
      <svg class="far day hover gull-b" {...patch(196, -94, 60, 26)}>
        <path class="gull" d={gull(226, -82, 0.7)} />
      </svg>
    {:else}
      <svg class="far" {...FAR}>
        <path class="hill far-hill" d={KIDS_FAR} />
        <rect x={LEFT} y="-64" width={WIDTH} height="70" fill="url(#bd-haze)" />
        <path class="hill mount" d={KIDS_MOUNT} />
        <path class="shade mount-shade" d={KIDS_MOUNT_SHADE} />
        <path class="snow" d={KIDS_MOUNT_SNOW} />
        <path class="snow-shade" d={KIDS_MOUNT_SNOW_SHADE} />
        <path class="hill-line" d={KIDS_MOUNT} />
        <Temple x={298} y={-84} scale={0.26} />
        <path class="hill near-hill" d={KIDS_NEAR} />
        {#each OLIVES as o, i (i)}
          <path class="cast" d={o.shadow} />
          <path class="trunk" d={o.trunk} />
          <path class="crown" d={o.crown} />
          <path class="crown-light" d={o.light} />
        {/each}
        <path class="rise" d={KIDS_HEDGE.rise} />
        <path class="hedge" d={KIDS_HEDGE.bushes} />
        <path class="hedge-light" d={KIDS_HEDGE.light} />
        <path class="blossom a" d={KIDS_HEDGE.a} />
        <path class="blossom b" d={KIDS_HEDGE.b} />
      </svg>
      <!-- Gulls by day, gliding in small loops. -->
      <svg class="far day hover" {...patch(130, -124, 60, 30)}>
        <path class="gull" d={gull(150, -112, 0.9) + gull(170, -104, 0.7)} />
      </svg>
      <!-- Butterflies over the hedge. -->
      {#each BUTTERFLIES as b, i (i)}
        <svg class="far day butterfly" {...around(b, 7)} style:animation-delay="{b.delay}s, {b.delay / 7}s">
          <path class="wing {b.tint}" d={BUTTERFLY_WING} />
          <path class="wing {b.tint}" d={BUTTERFLY_WING} transform="scale(-1 1)" />
          <path class="thorax" d="M0-2.6V3.2" />
        </svg>
      {/each}
      <!-- Fireflies by night, in two swarms that wander and glow in turn. -->
      {#each [0, 1] as swarm (swarm)}
        <svg
          class="far night fireflies"
          {...FIREFLY_FIELD}
          style:animation-delay="{-swarm * 4}s, {-swarm * 1.6}s"
        >
          {#each FIREFLIES.filter((_, i) => i % 2 === swarm) as f, i (i)}
            <circle class="firefly-glow" cx={f.x} cy={f.y} r={f.r * 3.5} />
            <circle class="firefly" cx={f.x} cy={f.y} r={f.r} />
          {/each}
        </svg>
      {/each}
    {/if}
  {/if}

  <!-- The floor the board stands on, from the horizon down. -->
  <svg class="floor" viewBox="{LEFT} 0 {WIDTH} {FLOOR_H}" preserveAspectRatio="xMidYMin meet">
    <defs>
      <!-- What stands at the horizon weighs on the floor's far edge: haze, or the shade of a wall. -->
      <linearGradient id="bd-foot" x1="0" y1="0" x2="0" y2="150" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="var(--bd-foot)" stop-opacity="var(--bd-foot-strength)" />
        <stop offset="0.22" stop-color="var(--bd-foot)" stop-opacity="calc(var(--bd-foot-strength) * 0.4)" />
        <stop offset="1" stop-color="var(--bd-foot)" stop-opacity="0" />
      </linearGradient>
      <!-- The floor darkens a little towards the viewer's feet and away to the sides. -->
      <linearGradient id="bd-near" x1="0" y1="420" x2="0" y2={FLOOR_H} gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="var(--bd-dim)" stop-opacity="0" />
        <stop offset="1" stop-color="var(--bd-dim)" stop-opacity="0.16" />
      </linearGradient>
      <linearGradient id="bd-sides" x1={LEFT} y1="0" x2={RIGHT} y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="var(--bd-dim)" stop-opacity="0.26" />
        <stop offset="0.32" stop-color="var(--bd-dim)" stop-opacity="0" />
        <stop offset="0.68" stop-color="var(--bd-dim)" stop-opacity="0" />
        <stop offset="1" stop-color="var(--bd-dim)" stop-opacity="0.26" />
      </linearGradient>
    </defs>
    <rect class="ground" x={LEFT} y="0" width={WIDTH} height={FLOOR_H} />
    {#if style === 'marble'}
      <path class="tone" d={MARBLE.tones[0]} />
      <path class="tone light" d={MARBLE.tones[1]} />
      <path class="vein" d={MARBLE.veins} />
      <path class="joints lit" d={MARBLE.joints} transform="translate(0.5 1.2)" />
      <path class="joints" d={MARBLE.joints} />
      <path class="curb-top" d={band(BACK, CURB.top)} />
      <path class="curb" d={band(BACK + CURB.top, CURB.face)} />
      <path
        class="joints"
        d={line(X_MIN, BACK + CURB.top, X_MAX, BACK + CURB.top) +
          line(X_MIN, BACK + CURB.top + CURB.face, X_MAX, BACK + CURB.top + CURB.face)}
      />
      <path class="band" d={band(BAND_Y, 42)} />
      <path class="band-key" d={MARBLE_KEY} />
      <path
        class="band-edge"
        d={line(X_MIN, BAND_Y, X_MAX, BAND_Y) + line(X_MIN, BAND_Y + 42, X_MAX, BAND_Y + 42)}
      />
      <path
        class="band-hair"
        d={line(X_MIN, BAND_Y - 5, X_MAX, BAND_Y - 5) + line(X_MIN, BAND_Y + 47, X_MAX, BAND_Y + 47)}
      />
    {:else if style === 'pottery'}
      <path class="tone" d={POTTERY.tinted} />
      <path class="joints" d={POTTERY.joints} />
      <path class="stud" d={POTTERY.studs} />
      <path class="band" d={band(BAND_Y, 46)} />
      <path class="band-key" d={POTTERY_KEY} />
      <path
        class="band-edge"
        d={line(X_MIN, BAND_Y, X_MAX, BAND_Y) + line(X_MIN, BAND_Y + 46, X_MAX, BAND_Y + 46)}
      />
      <path
        class="band-hair"
        d={line(X_MIN, BAND_Y - 5, X_MAX, BAND_Y - 5) + line(X_MIN, BAND_Y + 51, X_MAX, BAND_Y + 51)}
      />
    {:else if style === 'lapis'}
      <path class="tone" d={LAPIS.tones[0]} />
      <path class="tone light" d={LAPIS.tones[1]} />
      <path class="joints" d={LAPIS.joints} />
      <path class="band-bed" d={band(BAND_Y + 5, 28)} />
      <path class="band" d={LAPIS_BAND.tiles} />
      <path class="band-inlay" d={LAPIS_BAND.inlay} />
    {:else}
      <path class="tone" d={LAWN} />
      <path class="tuft" d={TUFTS} />
      {#each DAISIES as f, i (i)}
        <path class="cast" d={f.shadow} />
        <path class="petal kind-{f.kind}" d={f.petals} />
        <path class="heart kind-{f.kind}" d={f.heart} />
      {/each}
    {/if}
    <rect x={LEFT} y="0" width={WIDTH} height="150" fill="url(#bd-foot)" />
    <rect x={LEFT} y="420" width={WIDTH} height={FLOOR_H - 420} fill="url(#bd-near)" />
    <rect x={LEFT} y="0" width={WIDTH} height={FLOOR_H} fill="url(#bd-sides)" />
    <path class="edge" d="M{LEFT} 0.5H{RIGHT}" />
  </svg>

  <!-- The board's shadow grounds it on the floor: one for the tilted board, one for the flat. It is
       placed from the board's own box, which on a wide screen starts above the horizon. -->
  <svg class="grounding" viewBox="-200 -100 800 700">
    <defs>
      <filter id="bd-soft" x="-160" y="-90" width="720" height="640" filterUnits="userSpaceOnUse">
        <feGaussianBlur stdDeviation="11" />
      </filter>
      <filter id="bd-tight" x="-60" y="-40" width="520" height="520" filterUnits="userSpaceOnUse">
        <feGaussianBlur stdDeviation="3" />
      </filter>
    </defs>
    <g class="board-shadow" class:on={perspective}>
      <path d={BOARD_SHADOW.tilted} filter="url(#bd-soft)" />
      <path class="contact" d={BOARD_SHADOW.tilted} filter="url(#bd-tight)" />
    </g>
    <g class="board-shadow" class:on={!perspective}>
      <path d={BOARD_SHADOW.flat} filter="url(#bd-soft)" />
      <path class="contact" d={BOARD_SHADOW.flat} filter="url(#bd-tight)" />
    </g>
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
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  /* A layer of the landscape shows the part of the scene from (--x, --y), --w by --h units, where
     400 units are `--F` wide and (200, 0) is the middle of the horizon. */
  .far {
    inset-inline-start: calc(50% + var(--F) * (var(--x) - 200) / 400);
    inline-size: calc(var(--F) * var(--w) / 400);
    inset-block-start: calc(var(--horizon) + var(--F) * var(--y) / 400);
    block-size: calc(var(--F) * var(--h) / 400);
  }

  .floor {
    inset-inline-start: calc(50% - var(--W) * 2.5);
    inline-size: calc(var(--W) * 5);
    inset-block-start: var(--horizon);
    block-size: calc(var(--W) * 2.6);
  }

  /* Two board widths across and one and three quarters down, a quarter above the board's box. */
  .grounding {
    inset-inline-start: calc(50% - var(--W));
    inline-size: calc(var(--W) * 2);
    inset-block-start: calc(8px + 50cqh - var(--W) * var(--ratio) / 2 - var(--W) / 4);
    block-size: calc(var(--W) * 1.75);
  }

  /* The horizon follows the board as it leans back or lies flat, and the sun the clock. */
  @media (prefers-reduced-motion: no-preference) {
    .far,
    .floor,
    .grounding {
      transition-property: inset-block-start, inset-inline-start, inline-size, block-size;
      transition-duration: 0.45s;
      transition-timing-function: cubic-bezier(0.3, 0.7, 0.3, 1);
    }

    .board-shadow {
      transition: opacity 0.45s;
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

  .cloud-shade {
    fill: var(--bd-cloud-shade);
  }

  .cloud-lit {
    fill: var(--bd-cloud);
  }

  .cloud-line {
    fill: none;
    stroke: var(--bd-cloud-line);
  }

  /* The clouds run past the edges of their layer, which carries them round. */
  .flow,
  .procession,
  .boat {
    overflow: visible;
  }

  .sun-rim {
    fill: none;
    stroke: var(--bd-sun-rim);
    stroke-width: 1;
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

  /* The dark of the moon: it hides its own halo, and shows only a trace against the sky. */
  .moon-dark {
    fill: color-mix(in srgb, var(--bd-sky-top) 94%, var(--bd-moon));
  }

  .star {
    opacity: 0.85;
  }

  .trail {
    fill: none;
    stroke: var(--bd-moon);
    stroke-width: 1.1;
  }

  /* Still, and whenever it is not falling, the shooting star is out of sight. */
  .meteor {
    opacity: 0;
  }

  .snow {
    fill: var(--bd-snow);
  }

  .snow-shade {
    fill: var(--bd-snow-shade);
  }

  .hatch {
    fill: none;
    stroke: var(--bd-ink);
    stroke-width: 1;
    opacity: 0.32;
  }

  /* A shadow thrown on what stands behind or below. */
  .cast {
    fill: var(--bd-dim);
    opacity: 0.16;
  }

  .ground {
    fill: var(--bd-floor);
  }

  .tone {
    fill: var(--bd-floor-alt);
  }

  .tone.light {
    fill: var(--bd-floor-light);
  }

  .joints {
    fill: none;
    stroke: var(--bd-joint);
    stroke-width: var(--bd-joint-width, 1.2);
  }

  /* The far lip of each joint catches the light. */
  .joints.lit {
    stroke: var(--bd-joint-light);
    stroke-width: 1;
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

  .band-hair {
    fill: none;
    stroke: var(--bd-band-ink);
    stroke-width: 0.9;
    opacity: 0.6;
  }

  .board-shadow {
    fill: var(--bd-dim);
    opacity: 0;
  }

  .board-shadow.on {
    opacity: var(--bd-shadow, 0.3);
  }

  .board-shadow .contact {
    opacity: 0.7;
  }

  .gull {
    fill: none;
    stroke: var(--bd-ink);
    stroke-width: 1.3;
  }

  /* ---------------------------------------- Olympus: a marble terrace on the summit */

  [data-scene='marble'] {
    --bd-sky-top: #a5cfe0;
    --bd-sky-mid: #cbe3e7;
    --bd-sky-low: #f3f1e4;
    --bd-sun: #e6bf66;
    --bd-sun-core: #f6dc9a;
    --bd-sun-rim: rgb(181 133 42 / 0.5);
    --bd-moon: #efe4c6;
    --bd-light: #ffcf8a;
    --bd-cloud: #fffdf9;
    --bd-cloud-shade: #dbe6e6;
    --bd-cloud-line: rgb(27 43 52 / 0.3);
    --bd-ink: #1b2b34;
    --bd-dim: #1b2b34;
    --bd-haze: #f1f3ec;
    --bd-snow: #fffdf9;
    --bd-snow-shade: #d6e2e6;
    --bd-hazy: #cfdcdb;
    --bd-far: #bccbc6;
    --bd-far-shade: #a9bbb7;
    --bd-massif: #a6b9b1;
    --bd-massif-shade: #8fa59d;
    --bd-near: #8ea49b;
    --bd-near-shade: #7b9289;
    --bd-way: #dfe6df;
    --bd-floor: #d4dbd7;
    --bd-floor-alt: #cad2ce;
    --bd-floor-light: #dde3df;
    --bd-vein: rgb(27 43 52 / 0.13);
    --bd-curb-top: #e3e8e4;
    --bd-curb: #b7c2bd;
    --bd-joint: rgb(27 43 52 / 0.24);
    --bd-joint-light: rgb(255 255 255 / 0.6);
    --bd-band: #efe5cb;
    --bd-band-ink: #b5852a;
    --bd-foot: #fbfbf6;
    --bd-foot-strength: 0.7;
    --bd-shadow: 0.26;
  }

  :global(:root[data-theme='dark']) [data-scene='marble'] {
    --bd-sky-top: #0b1a23;
    --bd-sky-mid: #162b35;
    --bd-sky-low: #2e464b;
    --bd-light: #ffb866;
    --bd-cloud: #4d6064;
    --bd-cloud-shade: #36484c;
    --bd-cloud-line: rgb(226 232 240 / 0.26);
    --bd-ink: rgb(237 231 220 / 0.4);
    --bd-dim: #050b0e;
    --bd-haze: #3b5358;
    --bd-snow: #c8d0d2;
    --bd-snow-shade: #93a5ac;
    --bd-hazy: #2a3f45;
    --bd-far: #34484c;
    --bd-far-shade: #2b3d41;
    --bd-massif: #3c5254;
    --bd-massif-shade: #314547;
    --bd-near: #2c3f42;
    --bd-near-shade: #243538;
    --bd-way: #5a6f70;
    --bd-floor: #4a5757;
    --bd-floor-alt: #435050;
    --bd-floor-light: #505e5e;
    --bd-vein: rgb(237 231 220 / 0.09);
    --bd-curb-top: #566464;
    --bd-curb: #3a4646;
    --bd-joint: rgb(10 18 20 / 0.4);
    --bd-joint-light: rgb(237 231 220 / 0.1);
    --bd-band: #3e4a46;
    --bd-band-ink: #c8962e;
    --bd-foot: #6f8689;
    --bd-foot-strength: 0.4;
    --bd-shadow: 0.5;
  }

  .range {
    stroke: none;
  }

  /* The outline goes over the shading, so the faces in shade keep a clean edge. */
  .range-line,
  .hill-line,
  .island-line,
  .rock-line {
    fill: none;
    stroke: var(--bd-ink);
    stroke-width: 1.8;
  }

  .haze-range {
    fill: var(--bd-hazy);
  }

  .far-range {
    fill: var(--bd-far);
  }

  .far-shade {
    fill: var(--bd-far-shade);
  }

  .far-line {
    stroke-width: 1.3;
    stroke-opacity: 0.55;
  }

  .massif {
    fill: var(--bd-massif);
  }

  .massif-shade {
    fill: var(--bd-massif-shade);
  }

  .massif-line {
    stroke-width: 2;
  }

  .way {
    fill: none;
    stroke: var(--bd-way);
    stroke-width: 1.1;
    opacity: 0.55;
  }

  .near-range {
    fill: var(--bd-near);
  }

  .near-shade {
    fill: var(--bd-near-shade);
  }

  .vein {
    fill: none;
    stroke: var(--bd-vein);
    stroke-width: 1;
  }

  .curb-top {
    fill: var(--bd-curb-top);
  }

  .curb {
    fill: var(--bd-curb);
  }

  /* ---------------------------------- A potter's courtyard: black-figure, red-figure by night */

  [data-scene='pottery'] {
    --bd-sky-top: #e6bb90;
    --bd-sky-mid: #e6bb90;
    --bd-sky-low: #e6bb90;
    --bd-figure: #1d1a17;
    --bd-clay: #e6bb90;
    --bd-accent: #93402e;
    --bd-ink: #1d1a17;
    --bd-dim: #2a1207;
    --bd-wall-light: #fff3dc;
    --bd-wall-shade: #8a4a2a;
    --bd-floor: #b9653f;
    --bd-floor-alt: #c06f47;
    --bd-joint: #dcab80;
    --bd-joint-width: 1.9;
    --bd-stud: #6b3220;
    --bd-band: #e6bb90;
    --bd-band-ink: #1d1a17;
    --bd-light: #fff6df;
    --bd-foot: #4a1f0e;
    --bd-foot-strength: 0.5;
    --bd-shadow: 0.34;
  }

  :global(:root[data-theme='dark']) [data-scene='pottery'] {
    --bd-sky-top: #1d1a17;
    --bd-sky-mid: #1d1a17;
    --bd-sky-low: #1d1a17;
    /* Dimmer than the pieces' terracotta: at the same strength the opponent's figure, drawn in
       it, was lost against the wall. */
    --bd-figure: #9a5438;
    --bd-clay: #1d1a17;
    --bd-accent: #c9b898;
    --bd-ink: #9a5438;
    --bd-dim: #0b0705;
    --bd-floor: #573224;
    --bd-floor-alt: #5f3828;
    --bd-joint: #2b201b;
    --bd-stud: #8a4c33;
    --bd-band: #1d1a17;
    --bd-band-ink: #9a5438;
    --bd-light: #ffb35c;
    --bd-foot: #0b0705;
    --bd-foot-strength: 0.6;
    --bd-shadow: 0.55;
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

  .stem {
    fill: none;
    stroke: var(--bd-figure);
    stroke-width: 1.2;
  }

  .tongue-line {
    fill: none;
    stroke: var(--bd-clay);
    stroke-width: 0.9;
    opacity: 0.55;
  }

  .accent {
    fill: none;
    stroke: var(--bd-accent);
    stroke-width: 1.1;
    stroke-linecap: butt;
  }

  .accent-dot {
    fill: var(--bd-accent);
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

  .incised {
    fill: none;
    stroke: var(--bd-clay);
    stroke-width: 0.7;
  }

  .lamp {
    fill: var(--bd-figure);
    stroke: var(--bd-figure);
    stroke-width: 1.6;
  }

  .lamp-flame {
    fill: #ffc55e;
  }

  .lamp-core {
    fill: #fff3c4;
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

  .reserve.fine {
    fill: var(--bd-clay);
    stroke-width: 0.5;
  }

  .stud {
    fill: var(--bd-stud);
  }

  /* ------------------------------------------- The Aegean from a Cycladic terrace */

  [data-scene='lapis'] {
    --bd-sky-top: #a9c0ec;
    --bd-sky-mid: #cfdaf0;
    --bd-sky-low: #f6efe2;
    --bd-sun: #e8b84a;
    --bd-sun-core: #f8d98a;
    --bd-sun-rim: rgb(168 120 28 / 0.5);
    --bd-moon: #dcb04a;
    --bd-cloud: #fffaf0;
    --bd-cloud-shade: #dfe3ee;
    --bd-cloud-line: rgb(34 48 74 / 0.28);
    --bd-ink: #22304a;
    --bd-dim: #1a2440;
    --bd-haze: #f3eee4;
    --bd-sea-far: #a9c2e6;
    --bd-sea: #6a90d0;
    --bd-sea-deep: #4a72bc;
    --bd-wave: #eef3fb;
    --bd-glint: #fffdf5;
    --bd-island: #b7b5d4;
    --bd-island-shade: #a19fc4;
    --bd-rock: #e6cfa4;
    --bd-rock-face: #cfb383;
    --bd-scrub: #8fa56c;
    --bd-cypress: #3e6a50;
    --bd-cypress-light: #5d8a66;
    --bd-wall: #fbf8f0;
    --bd-wall-foot: #e3dfd6;
    --bd-coping: #2c4f9e;
    --bd-coping-light: #6f8fd6;
    --bd-pot: #c96a3d;
    --bd-pot-shade: #a9532d;
    --bd-bush: #4f8a5b;
    --bd-bush-light: #7fb27f;
    --bd-bloom: #e4533f;
    --bd-sail: #fffaf0;
    --bd-hull: #2c4f9e;
    --bd-floor: #d9bf8f;
    --bd-floor-alt: #cfb37f;
    --bd-floor-light: #e0c89b;
    --bd-joint: #fbf3e2;
    --bd-joint-width: 2.3;
    --bd-band-bed: #fbf8f0;
    --bd-band: #2c4f9e;
    --bd-band-inlay: #fbf8f0;
    --bd-foot: #5a4424;
    --bd-foot-strength: 0.4;
    --bd-shadow: 0.3;
  }

  :global(:root[data-theme='dark']) [data-scene='lapis'] {
    --bd-sky-top: #0b1430;
    --bd-sky-mid: #151f40;
    --bd-sky-low: #2a3350;
    --bd-cloud: #3c4663;
    --bd-cloud-shade: #2b3450;
    --bd-cloud-line: rgb(226 232 240 / 0.25);
    --bd-ink: rgb(237 231 220 / 0.4);
    --bd-dim: #05081a;
    --bd-haze: #2a3350;
    --bd-sea-far: #33477a;
    --bd-sea: #1f2f5c;
    --bd-sea-deep: #152148;
    --bd-wave: #7f8fbf;
    --bd-glint: #f0cf78;
    --bd-island: #2f3753;
    --bd-island-shade: #262d47;
    --bd-rock: #4a4537;
    --bd-rock-face: #3a362b;
    --bd-scrub: #3a4a35;
    --bd-cypress: #1e3a2d;
    --bd-cypress-light: #2c5040;
    --bd-wall: #b9b8b2;
    --bd-wall-foot: #9c9b96;
    --bd-coping: #5669a0;
    --bd-coping-light: #8194c8;
    --bd-pot: #7a4630;
    --bd-pot-shade: #643825;
    --bd-bush: #2c4d36;
    --bd-bush-light: #3f6a4a;
    --bd-bloom: #a8473a;
    --bd-sail: #b9b8b2;
    --bd-hull: #5669a0;
    --bd-floor: #4c4639;
    --bd-floor-alt: #443f33;
    --bd-floor-light: #534d3f;
    --bd-joint: #6e685b;
    --bd-band-bed: #8f8d86;
    --bd-band: #3a58a8;
    --bd-band-inlay: #b9b8b2;
    --bd-foot: #05081a;
    --bd-foot-strength: 0.5;
    --bd-shadow: 0.5;
  }

  .horizon {
    fill: none;
    stroke: var(--bd-haze);
    stroke-width: 1.6;
    opacity: 0.7;
  }

  .island {
    fill: var(--bd-island);
  }

  .island-shade {
    fill: var(--bd-island-shade);
  }

  .island-line {
    stroke-width: 1.3;
    stroke-opacity: 0.5;
  }

  .island.haze {
    opacity: 0.6;
  }

  .village {
    fill: var(--bd-wall);
    opacity: 0.9;
  }

  .wave {
    fill: none;
    stroke: var(--bd-wave);
    stroke-width: 1.3;
    opacity: 0.7;
  }

  .glint {
    fill: none;
    stroke: var(--bd-glint);
    stroke-width: 1.3;
  }

  .sail {
    fill: var(--bd-sail);
    stroke: var(--bd-ink);
    stroke-width: 0.9;
  }

  .mast {
    fill: none;
    stroke: var(--bd-ink);
    stroke-width: 0.9;
  }

  .hull {
    fill: var(--bd-hull);
    stroke: var(--bd-ink);
    stroke-width: 0.9;
  }

  .wake {
    fill: none;
    stroke: var(--bd-wave);
    stroke-width: 1;
    opacity: 0.8;
  }

  .rock {
    fill: var(--bd-rock);
  }

  .rock-face {
    fill: var(--bd-rock-face);
  }

  .scrub {
    fill: none;
    stroke: var(--bd-scrub);
    stroke-width: 4;
    stroke-linecap: butt;
  }

  .rock-line {
    stroke-width: 2;
  }

  .cypress {
    fill: var(--bd-cypress);
    stroke: var(--bd-ink);
    stroke-width: 1.4;
  }

  .cypress-light {
    fill: none;
    stroke: var(--bd-cypress-light);
    stroke-width: 1.6;
  }

  .parapet {
    fill: var(--bd-wall);
    stroke: var(--bd-ink);
    stroke-width: 1.6;
  }

  .parapet-shade {
    fill: var(--bd-wall-foot);
  }

  .coping {
    fill: var(--bd-coping);
  }

  .coping-light {
    fill: none;
    stroke: var(--bd-coping-light);
    stroke-width: 0.8;
    stroke-linecap: butt;
  }

  .pot {
    fill: var(--bd-pot);
    stroke: var(--bd-ink);
    stroke-width: 1.3;
  }

  .pot-shade {
    fill: var(--bd-pot-shade);
  }

  .bush {
    fill: var(--bd-bush);
    stroke: var(--bd-ink);
    stroke-width: 1.2;
    paint-order: stroke;
  }

  .bush-light {
    fill: none;
    stroke: var(--bd-bush-light);
    stroke-width: 1.4;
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

  .band-bed {
    fill: var(--bd-band-bed);
  }

  .band-inlay {
    fill: var(--bd-band-inlay);
  }

  /* --------------------------------------------------- A garden below a little Olympus */

  [data-scene='kids'] {
    --bd-sky-top: #8ccbfa;
    --bd-sky-mid: #c4e2fb;
    --bd-sky-low: #fdf0f2;
    --bd-sun: #ffb627;
    --bd-sun-core: #ffd66b;
    --bd-sun-rim: rgb(214 130 10 / 0.5);
    --bd-moon: #fff1c2;
    --bd-cloud: #ffffff;
    --bd-cloud-shade: #dbe6fb;
    --bd-cloud-line: rgb(59 42 74 / 0.3);
    --bd-ink: #3b2a4a;
    --bd-dim: #2b2148;
    --bd-haze: #f3f7f1;
    --bd-snow: #ffffff;
    --bd-snow-shade: #dde4fb;
    --bd-hill-far: #c3eadb;
    --bd-mount: #b9c9f4;
    --bd-mount-shade: #a4b5ea;
    --bd-hill: #8fd3c1;
    --bd-trunk: #a8714f;
    --bd-crown: #5fbf8f;
    --bd-crown-light: #8fdcae;
    --bd-hedge: #45a985;
    --bd-hedge-light: #74c79f;
    --bd-blossom-a: #ff7a6b;
    --bd-blossom-b: #ffd85e;
    --bd-floor: #9fdc8c;
    --bd-floor-alt: #8fd27d;
    --bd-tuft: #6fbb62;
    --bd-petal: #fffaf0;
    --bd-heart: #ffb627;
    --bd-foot: #2d7a56;
    --bd-foot-strength: 0.34;
    --bd-shadow: 0.26;
  }

  :global(:root[data-theme='dark']) [data-scene='kids'] {
    --bd-sky-top: #191f50;
    --bd-sky-mid: #2c2a5e;
    --bd-sky-low: #4a3362;
    --bd-cloud: #504a7a;
    --bd-cloud-shade: #3c3766;
    --bd-cloud-line: rgb(226 220 240 / 0.25);
    --bd-ink: rgb(237 231 250 / 0.45);
    --bd-dim: #0a0a24;
    --bd-haze: #4a3a68;
    --bd-snow: #d8d4f0;
    --bd-snow-shade: #a9a6d6;
    --bd-hill-far: #36396b;
    --bd-mount: #484d8a;
    --bd-mount-shade: #3c4078;
    --bd-hill: #2f4f6e;
    --bd-trunk: #5a4040;
    --bd-crown: #2b5f60;
    --bd-crown-light: #3d7a76;
    --bd-hedge: #24504d;
    --bd-hedge-light: #336a62;
    --bd-blossom-a: #a8546a;
    --bd-blossom-b: #b5a04a;
    --bd-floor: #2d5548;
    --bd-floor-alt: #284c41;
    --bd-tuft: #3d6e58;
    --bd-petal: #cfcbe6;
    --bd-heart: #b5a04a;
    --bd-foot: #0a0a24;
    --bd-foot-strength: 0.45;
    --bd-shadow: 0.5;
  }

  .hill {
    stroke: var(--bd-ink);
    stroke-width: 1.8;
  }

  .far-hill {
    fill: var(--bd-hill-far);
    stroke-opacity: 0.5;
  }

  .mount {
    fill: var(--bd-mount);
    stroke: none;
  }

  .mount-shade {
    fill: var(--bd-mount-shade);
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

  .crown-light,
  .hedge-light {
    fill: none;
    stroke: var(--bd-crown-light);
    stroke-width: 1.6;
  }

  .rise {
    fill: color-mix(in srgb, var(--bd-hedge) 55%, var(--bd-near-hill, var(--bd-hedge-light)));
    stroke: var(--bd-ink);
    stroke-width: 1.4;
  }

  .hedge {
    fill: var(--bd-hedge);
    stroke: var(--bd-ink);
    stroke-width: 1.6;
  }

  .hedge-light {
    stroke: var(--bd-hedge-light);
  }

  .blossom.a {
    fill: var(--bd-blossom-a);
  }

  .blossom.b {
    fill: var(--bd-blossom-b);
  }

  .tuft {
    fill: none;
    stroke: var(--bd-tuft);
    stroke-width: 1.3;
  }

  .petal {
    fill: var(--bd-petal);
  }

  .petal.kind-1 {
    fill: var(--bd-blossom-b);
  }

  .petal.kind-2 {
    fill: var(--bd-blossom-a);
  }

  .heart {
    fill: var(--bd-heart);
  }

  .heart.kind-1 {
    fill: var(--bd-blossom-a);
  }

  .heart.kind-2 {
    fill: var(--bd-petal);
  }

  .wing {
    stroke: var(--bd-ink);
    stroke-width: 0.6;
  }

  .wing.a {
    fill: var(--bd-blossom-a);
  }

  .wing.b {
    fill: var(--bd-blossom-b);
  }

  .thorax {
    fill: none;
    stroke: var(--bd-ink);
    stroke-width: 1;
  }

  .firefly {
    fill: #ffe38a;
  }

  .firefly-glow {
    fill: #ffe38a;
    opacity: 0.18;
  }

  /* ------------------------------------------------------------ Living scenery */

  /* Slow and quiet, far from the board: whole layers moved by the compositor (styles.css). */
  @media (prefers-reduced-motion: no-preference) {
    :global(:root[data-scenery='live']) .twinkle {
      --dim: 0.25;
      animation: scenery-twinkle 3s ease-in-out infinite alternate;
    }

    :global(:root[data-scenery='live']) .glints {
      --dim: 0.1;
      animation-duration: 1.3s;
    }

    :global(:root[data-scenery='live']) .meteor {
      animation: bd-meteor 47s linear -20s infinite;
    }

    :global(:root[data-scenery='live']) .clouds {
      animation: scenery-flow 520s linear -140s infinite;
    }

    :global(:root[data-scenery='live']) .clouds.low {
      animation-duration: 360s;
      animation-delay: -60s;
    }

    :global(:root[data-scenery='live']) .breathe {
      animation: bd-breathe 9s ease-in-out infinite alternate;
    }

    :global(:root[data-scenery='live']) .spin {
      animation: bd-spin 240s linear infinite;
    }

    :global(:root[data-scenery='live']) .hover {
      --hover-x: 22%;
      --hover-y: 16%;
      animation: scenery-hover 16s ease-in-out infinite;
    }

    :global(:root[data-scenery='live']) .gull-b {
      animation-duration: 21s;
      animation-delay: -8s;
      animation-direction: reverse;
    }

    :global(:root[data-scenery='live']) .eagle {
      --hover-x: 60%;
      --hover-y: 30%;
      animation-duration: 38s;
    }

    :global(:root[data-scenery='live']) .swell {
      --drift: 0.14%;
      animation: scenery-drift 5.5s ease-in-out infinite alternate;
    }

    :global(:root[data-scenery='live']) .swell.near {
      --drift: 0.24%;
      animation-duration: 4.2s;
      animation-direction: alternate-reverse;
    }

    :global(:root[data-scenery='live']) .boat {
      transform-origin: 50% 85%;
      animation:
        scenery-flow 330s linear -40s infinite,
        bd-bob 3.6s ease-in-out infinite alternate;
    }

    :global(:root[data-scenery='live']) .sway {
      /* From the cypresses' feet, at the bottom of their layer. */
      transform-origin: 50% 100%;
      animation: bd-sway 6s ease-in-out infinite alternate;
    }

    :global(:root[data-scenery='live']) .procession {
      animation: scenery-flow 80s linear infinite reverse;
    }

    :global(:root[data-scenery='live']) .flame {
      /* From the wick. */
      transform-origin: 50% 65%;
      animation: scenery-flicker 1.9s ease-in-out infinite;
    }

    :global(:root[data-scenery='live']) .butterfly {
      --hover-x: 190%;
      --hover-y: 120%;
      animation:
        scenery-hover 11s ease-in-out infinite,
        bd-flutter 0.42s ease-in-out infinite alternate;
    }

    :global(:root[data-scenery='live']) .fireflies {
      --hover-x: 0.5%;
      --hover-y: 12%;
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

  @keyframes bd-breathe {
    from {
      opacity: 0.72;
      scale: 0.96;
    }
    to {
      opacity: 1;
      scale: 1.04;
    }
  }

  @keyframes bd-spin {
    to {
      rotate: 360deg;
    }
  }

  @keyframes bd-bob {
    from {
      rotate: -2.2deg;
    }
    to {
      rotate: 2.2deg;
    }
  }

  @keyframes bd-flutter {
    from {
      scale: 1 1;
    }
    to {
      scale: 0.3 1;
    }
  }

  /* A shooting star: out of sight nearly all the time, then a quick fall and gone. */
  @keyframes bd-meteor {
    0%,
    96.4% {
      opacity: 0;
      translate: -30% -30%;
    }
    97% {
      opacity: 0.9;
    }
    99% {
      opacity: 0;
      translate: 40% 34%;
    }
    100% {
      opacity: 0;
      translate: 40% 34%;
    }
  }
</style>
