<script lang="ts">
  // An Olympus scene behind the board, one per piece style, by day or by night (PLAN.md
  // §4 quater). Drawn in the menu illustration's language: ink outlines, flat fills from the
  // style's own tokens, gilt details, the same clouds and the same temple. Decorative only: the
  // board keeps its squares and frame on top. Two layers, the sky hanging from the top edge and
  // the foreground standing on the bottom one; both draw past their sides so that wide screens
  // never show an edge.
  import type { PieceStyle } from '../../core/settings';
  import Temple from './Temple.svelte';

  let { style }: { style: PieceStyle } = $props();

  /** The menu illustration's cloud, its flat bottom from (0, 0) to (48, 0). */
  const CLOUD = 'M0-6c0-9 13-12 18-5c3-9 18-9 20 1c8-2 13 4 10 10H2c-4 0-4-3-2-6z';

  /** A crescent moon, lit on its left side. */
  const moon = (x: number, y: number, r: number) =>
    `M${x} ${y - r}A${r} ${r} 0 1 0 ${x} ${y + r}A${r * 0.68} ${r} 0 1 1 ${x} ${y - r}z`;

  /** A four-pointed sparkle centred on (x, y). */
  const sparkle = (x: number, y: number, r: number) =>
    `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z`;

  const dot = (x: number, y: number, r: number) =>
    `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

  /** The same stars every time: a small fixed generator, not Math.random. */
  function stars(count: number, seed: number, height: number) {
    let s = seed;
    const next = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    return Array.from({ length: count }, () => ({
      x: Math.round(-500 + next() * 1400),
      y: Math.round(8 + next() * height),
      r: 0.7 + next() * 1.1,
    }));
  }

  const STARS = stars(64, 11, 64);

  /** Sun rays: short strokes around (x, y). */
  const rays = (x: number, y: number, from: number, to: number, n: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n;
      return `M${x + Math.cos(a) * from} ${y + Math.sin(a) * from}L${x + Math.cos(a) * to} ${y + Math.sin(a) * to}`;
    }).join('');

  /** A palmette for the vase frieze: a fan of rounded leaves on a small curl, base at (x, y). */
  function palmette(x: number, y: number): string {
    let d = `M${x - 5} ${y}a5 4 0 0 1 10 0z`;
    for (let i = -3; i <= 3; i++) {
      const a = (i * 24 * Math.PI) / 180;
      const len = 15 - Math.abs(i) * 1.6;
      const tx = x + Math.sin(a) * len;
      const ty = y - 3 - Math.cos(a) * len;
      const nx = Math.cos(a) * 2.6;
      const ny = Math.sin(a) * 2.6;
      d += `M${x + nx * 0.4} ${y - 3 + ny * 0.4}Q${tx + nx} ${ty + ny} ${tx} ${ty}Q${tx - nx} ${ty - ny} ${x - nx * 0.4} ${y - 3 - ny * 0.4}z`;
    }
    return d;
  }

  /** Rows of little waves across the sea, each a little offset from the last. */
  const WAVES = [148, 162, 176].map((y, row) => `M${-600 + row * 20} ${y}q10-6 20 0${'t20 0'.repeat(80)}`);

  /** The rainbow: concentric bands, coral outside to lilac inside. */
  const BOW = [0, 1, 2, 3].map((i) => ({ i, r: 62 - i * 8 }));

  const FLOWERS = [
    [40, 158],
    [76, 166],
    [124, 152],
    [218, 164],
    [262, 156],
    [352, 162],
  ] as const;
</script>

{#snippet cloud(x: number, y: number, s: number)}
  <path class="cloud" d={CLOUD} transform="translate({x} {y}) scale({s})" style:stroke-width="{1.5 / s}px" />
{/snippet}

<div class="backdrop" data-scene={style} aria-hidden="true">
  <svg class="sky" viewBox="0 0 400 150" preserveAspectRatio="xMidYMin meet">
    {#if style === 'pottery'}
      <!-- The neck of a vase: tongues, then the Greek key between two lines. -->
      <defs>
        <pattern id="bd-tongues" width="16" height="22" patternUnits="userSpaceOnUse">
          <path class="figure" d="M2 0H14V12A6 6 0 0 1 2 12z" />
        </pattern>
        <pattern id="bd-key-top" width="24" height="24" y="30" patternUnits="userSpaceOnUse">
          <path class="key" d="M0 22H24M20 22V2H4V16H14V8H10" />
        </pattern>
      </defs>
      <rect x="-1200" y="0" width="2800" height="22" fill="url(#bd-tongues)" />
      <path class="figure" d="M-1200 24h2800v3h-2800z" />
      <rect x="-1200" y="30" width="2800" height="24" fill="url(#bd-key-top)" />
      <path class="figure" d="M-1200 57h2800v3h-2800z" />
    {:else}
      <g class="night">
        {#each STARS as s, i (i)}
          <path class="star" d={style === 'kids' ? sparkle(s.x, s.y, s.r * 2.4) : dot(s.x, s.y, s.r * 0.8)} />
        {/each}
      </g>
      {@render cloud(-470, 40, 0.9)}
      {@render cloud(760, 64, 1.1)}
      {#if style === 'marble'}
        <!-- The far range; the summit has a layer of its own, below. -->
        <path
          class="hills"
          d="M-1200 2000V112L-980 84L-900 98L-760 70L-640 100L-520 80L-420 104L-300 74L-200 96L-120 82L-40 104L10 88L50 100L96 70L130 86L170 74L210 90L250 80L290 98L350 100L400 82L460 102L560 74L660 100L780 78L900 104L1020 80L1140 100L1600 90V2000z"
        />
        <path
          class="snow"
          d="M96 70L84 82L92 80L98 84L104 80L110 79zM170 74L160 81L168 80L172 84L178 80L184 79z"
        />
      {/if}
    {/if}
  </svg>

  <!-- What matters in the sky is pinned to the left or right edge: on a phone the two layers
       meet the middle one, and on a wide screen they stand clear of the board instead of behind
       it. -->
  {#if style !== 'pottery'}
    <svg class="sky" viewBox="0 0 400 150" preserveAspectRatio="xMinYMin meet">
      {#if style === 'kids'}
        <g class="day">
          <path class="ray" d={rays(64, 42, 27, 35, 10)} />
          <circle class="sun" cx="64" cy="42" r="19" />
        </g>
        <path class="night moon" d={moon(64, 42, 17)} />
        {@render cloud(128, 70, 0.8)}
      {:else if style === 'lapis'}
        <!-- A constellation, dotted as on a star chart. -->
        <g class="night">
          <path class="chart" d="M62 30L96 20L132 30L122 56L86 52z" />
          <path
            class="star"
            d={sparkle(62, 30, 4) +
              sparkle(96, 20, 5) +
              sparkle(132, 30, 4) +
              sparkle(122, 56, 4) +
              sparkle(86, 52, 4)}
          />
        </g>
        {@render cloud(28, 64, 1)}
        {@render cloud(150, 34, 0.7)}
      {:else}
        <circle class="day sun" cx="64" cy="42" r="18" />
        <path class="night moon" d={moon(64, 42, 15)} />
        {@render cloud(118, 30, 0.75)}
        {@render cloud(186, 62, 0.8)}
      {/if}
    </svg>
    <svg class="sky" viewBox="0 0 400 150" preserveAspectRatio="xMaxYMin meet">
      {#if style === 'kids'}
        <g class="day">
          {#each BOW as b (b.i)}
            <path class="bow bow-{b.i}" d="M{326 - b.r} 112A{b.r} {b.r} 0 0 1 {326 + b.r} 112" />
          {/each}
          <path class="bow-edge" d="M260 112A66 66 0 0 1 392 112M292 112A34 34 0 0 1 360 112" />
        </g>
        {@render cloud(246, 116, 1)}
        {@render cloud(352, 116, 0.9)}
      {:else if style === 'lapis'}
        <g class="day">
          <path class="ray" d={rays(332, 42, 24, 30, 12)} />
          <circle class="sun" cx="332" cy="42" r="18" />
        </g>
        <path class="night moon" d={moon(332, 42, 15)} />
        {@render cloud(236, 30, 0.75)}
      {:else}
        <!-- The summit of Olympus with the menu's temple. -->
        <path
          class="hills"
          d="M150 2000V150L196 124L232 98L252 86L270 75L289 68H343L362 75L380 85L404 98L440 124L490 150V2000z"
        />
        <path
          class="snow"
          d="M270 75L260 83L268 81L274 86L280 81L289 80V68zM362 75L372 83L364 81L358 86L352 81L343 80V68z"
        />
        <Temple x={316} y={68} scale={0.27} />
        {@render cloud(214, 40, 0.7)}
      {/if}
    </svg>
  {/if}
  {#if style === 'marble'}
    <!-- Nearer foothills, for depth. -->
    <svg class="sky" viewBox="0 0 400 150" preserveAspectRatio="xMidYMin meet">
      <path
        class="hills near"
        d="M-1200 2000V140L-860 120L-700 134L-520 116L-360 136L-200 120L-60 138L40 118L130 136L210 124L300 140L380 120L470 136L620 118L780 138L940 120L1100 136L1600 124V2000z"
      />
    </svg>
  {/if}

  <svg class="ground" viewBox="0 0 400 180" preserveAspectRatio="xMidYMax meet">
    {#if style === 'marble'}
      <path
        class="summit"
        d="M-1200 400V146C-700 120-300 122-80 134S300 150 520 132S1100 118 1600 140V400z"
      />
      {@render cloud(40, 120, 1.2)}
      {@render cloud(300, 112, 1)}
      {@render cloud(170, 168, 0.9)}
      {@render cloud(-260, 140, 1.2)}
      {@render cloud(620, 150, 1.1)}
    {:else if style === 'pottery'}
      <!-- The body of the vase: palmettes, the Greek key and the rays at its foot. -->
      <defs>
        <pattern id="bd-palmettes" width="40" height="30" y="86" patternUnits="userSpaceOnUse">
          <path class="figure" d={palmette(20, 26)} />
          <path class="tendril" d="M25 26C32 26 34 18 40 18M15 26C8 26 6 18 0 18" />
        </pattern>
        <pattern id="bd-key-low" width="24" height="24" y="122" patternUnits="userSpaceOnUse">
          <path class="key" d="M0 22H24M20 22V2H4V16H14V8H10" />
        </pattern>
        <pattern id="bd-rays" width="20" height="40" y="152" patternUnits="userSpaceOnUse">
          <path class="figure" d="M2 40L10 0L18 40z" />
        </pattern>
      </defs>
      <path class="figure" d="M-1200 83h2800v3h-2800z" />
      <rect x="-1200" y="86" width="2800" height="30" fill="url(#bd-palmettes)" />
      <path class="figure" d="M-1200 117h2800v3h-2800z" />
      <rect x="-1200" y="122" width="2800" height="24" fill="url(#bd-key-low)" />
      <path class="figure" d="M-1200 148h2800v3h-2800z" />
      <rect x="-1200" y="152" width="2800" height="260" fill="url(#bd-rays)" />
    {:else if style === 'lapis'}
      <!-- The sea; its islands are pinned to the sides, below. -->
      <path class="sea" d="M-1200 400V132H1600V400z" />
      {#each WAVES as d, i (i)}<path class="wave" {d} />{/each}
    {:else}
      <!-- A sunny hillside with a little temple and flowers. -->
      <path
        class="hills back"
        d="M-1200 400V118C-800 92-500 128-260 108S100 84 230 108S420 88 600 104S1100 92 1600 112V400z"
      />
      <path
        class="hills"
        d="M-1200 400V146C-800 124-480 156-200 136S70 118 170 140S380 120 560 142S1100 128 1600 144V400z"
      />
      {#each FLOWERS as [fx, fy], i (i)}
        <path
          class="petals"
          d={dot(fx - 3, fy, 2.6) + dot(fx + 3, fy, 2.6) + dot(fx, fy - 3, 2.6) + dot(fx, fy + 3, 2.6)}
        />
        <circle class="heart" cx={fx} cy={fy} r="1.8" />
      {/each}
    {/if}
  </svg>

  {#if style === 'lapis' || style === 'kids'}
    <!-- The temples of the foreground, pinned to the sides like those of the sky. -->
    <svg class="ground" viewBox="0 0 400 180" preserveAspectRatio="xMinYMax meet">
      {#if style === 'lapis'}
        <path class="hills" d="M-60 134C-30 118 0 104 30 100H96C124 104 150 118 176 134z" />
        <Temple x={63} y={101} scale={0.22} />
      {/if}
    </svg>
    <svg class="ground" viewBox="0 0 400 180" preserveAspectRatio="xMaxYMax meet">
      {#if style === 'lapis'}
        <path class="hills far" d="M250 134C276 116 300 112 322 118C340 108 368 110 392 126L404 134z" />
      {:else}
        <Temple x={300} y={113} scale={0.24} />
      {/if}
    </svg>
  {/if}
</div>

<style>
  /* By day, the menu illustration's colours from the style's own tokens; by night, moonlit
     clouds and snow, light ink lines and hills tinted with the style's dark frame. */
  .backdrop {
    --bd-cloud: var(--surface);
    --bd-cloud-line: color-mix(in srgb, var(--w-line) 35%, transparent);
    --bd-snow: var(--surface);
    --bd-ink: var(--w-line);
    --bd-hill: color-mix(in srgb, var(--sq-dark) 45%, var(--surface));
    --bd-hill-near: color-mix(in srgb, var(--sq-dark) 58%, var(--surface));
    --bd-summit: color-mix(in srgb, var(--sq-dark) 75%, var(--surface));
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    background: var(--sky);
  }

  svg {
    position: absolute;
    inset-inline: 0;
    inline-size: 100%;
    overflow: visible;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .sky {
    inset-block-start: 0;
    block-size: 36%;
  }

  .ground {
    inset-block-end: 0;
    block-size: 40%;
  }

  .night {
    display: none;
  }

  :global(:root[data-theme='dark']) .backdrop {
    --bd-cloud: color-mix(in srgb, #e2e8f0 16%, var(--frame));
    --bd-cloud-line: rgb(226 232 240 / 0.3);
    --bd-snow: #c8d0d2;
    --bd-ink: rgb(237 231 220 / 0.38);
    --bd-hill: color-mix(in srgb, var(--sq-dark) 22%, var(--frame));
    --bd-hill-near: color-mix(in srgb, var(--sq-dark) 30%, var(--frame));
    --bd-summit: color-mix(in srgb, var(--sq-dark) 38%, var(--frame));
  }

  :global(:root[data-theme='dark']) .night {
    display: inline;
  }

  :global(:root[data-theme='dark']) .day {
    display: none;
  }

  /* The menu illustration's palette, from the style's own tokens. */
  .cloud {
    fill: var(--bd-cloud);
    stroke: var(--bd-cloud-line);
  }

  .sun {
    fill: color-mix(in srgb, var(--gold) 55%, var(--surface));
  }

  .ray {
    fill: none;
    stroke: color-mix(in srgb, var(--gold) 55%, var(--surface));
    stroke-width: 3;
  }

  .moon {
    fill: #efe4c6;
  }

  .star {
    fill: #efe4c6;
    opacity: 0.8;
  }

  .hills {
    fill: var(--bd-hill);
    stroke: var(--bd-ink);
    stroke-width: 2;
  }

  .hills.near {
    fill: var(--bd-hill-near);
  }

  .snow {
    fill: var(--bd-snow);
  }

  .summit {
    fill: var(--bd-summit);
    stroke: var(--bd-ink);
    stroke-width: 2;
  }

  /* ---------------------------------- A black-figure vase; red-figure by night */

  [data-scene='pottery'] {
    --bd-clay: color-mix(in srgb, var(--w-fill) 28%, var(--frame));
    --bd-figure: var(--b-fill);
    background: var(--bd-clay);
  }

  :global(:root[data-theme='dark']) [data-scene='pottery'] {
    --bd-clay: var(--b-fill);
    --bd-figure: color-mix(in srgb, var(--w-fill) 80%, var(--b-fill));
  }

  .figure {
    fill: var(--bd-figure);
  }

  .key {
    fill: none;
    stroke: var(--bd-figure);
    stroke-width: 3.6;
    stroke-linecap: square;
    stroke-linejoin: miter;
  }

  .tendril {
    fill: none;
    stroke: var(--bd-figure);
    stroke-width: 1.6;
  }

  /* ----------------------------------------- The Aegean: lapis sea, gilt stars */

  [data-scene='lapis'] .hills.far {
    fill: color-mix(in srgb, var(--bd-hill) 60%, transparent);
  }

  .sea {
    fill: color-mix(in srgb, var(--b-fill) 55%, var(--surface));
    stroke: var(--bd-ink);
    stroke-width: 2;
  }

  .wave {
    fill: none;
    stroke: var(--w-detail);
    stroke-width: 1.6;
    opacity: 0.8;
  }

  [data-scene='lapis'] .star,
  [data-scene='lapis'] .moon {
    fill: var(--gold);
  }

  .chart {
    fill: none;
    stroke: var(--gold);
    stroke-width: 0.8;
    stroke-dasharray: 2 3;
    opacity: 0.6;
  }

  /* ------------------------------------------ Kids: a sunny or starry hillside */

  [data-scene='kids'] {
    --bd-hill: color-mix(in srgb, var(--sq-dark) 35%, var(--surface));
    --bd-hill-near: color-mix(in srgb, var(--sq-dark) 70%, var(--surface));
  }

  :global(:root[data-theme='dark']) [data-scene='kids'] {
    --bd-hill: color-mix(in srgb, var(--b-fill) 35%, var(--frame));
    --bd-hill-near: color-mix(in srgb, var(--b-fill) 55%, var(--frame));
  }

  [data-scene='kids'] .sun {
    fill: var(--w-fill);
    stroke: var(--w-line);
    stroke-width: 2;
  }

  [data-scene='kids'] .ray {
    stroke: var(--gold);
    stroke-width: 4;
  }

  [data-scene='kids'] .hills {
    fill: var(--bd-hill-near);
  }

  [data-scene='kids'] .hills.back {
    fill: var(--bd-hill);
  }

  .bow {
    fill: none;
    stroke-width: 8;
    stroke-linecap: butt;
  }

  .bow-0 {
    stroke: #ff9a86;
  }

  .bow-1 {
    stroke: var(--w-fill);
  }

  .bow-2 {
    stroke: var(--sq-dark);
  }

  .bow-3 {
    stroke: #b8a6ec;
  }

  .bow-edge {
    fill: none;
    stroke: var(--w-line);
    stroke-width: 2;
    stroke-linecap: butt;
  }

  .petals {
    fill: var(--w-detail);
    stroke: var(--w-line);
    stroke-width: 1;
  }

  .heart {
    fill: var(--w-fill);
  }
</style>
