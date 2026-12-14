<script lang="ts">
  // A Doric temple on the summit of Olympus, drawn like the pieces: ink outline, two tones (lit
  // from the left) and accent details. Decorative only. Its clouds and stars are
  // the game backdrops' (../scenery.ts); as there, each part that moves is a layer of its own.
  import { arcPoint, type Sky } from '../../core/sky';
  import { CLOUDS, cypress, dot, random, sparkle } from '../scenery';
  import Temple from './Temple.svelte';

  /** With the theme by the hour, the sun or the moon crosses the sky with the clock. */
  let { sky = null }: { sky?: Sky | null } = $props();

  const VIEW = { viewBox: '0 0 400 190', preserveAspectRatio: 'xMidYMax slice' } as const;

  /** Where the sun and the moon stand when the theme is not by the hour. */
  const REST = { x: 352, y: 44 };
  /** Rises behind the hills on the left, crowns the temple at noon and sets on the right. */
  const ARC = { cx: 200, rx: 190, base: 160, ry: 138 };
  const body = $derived(sky ? arcPoint(sky.progress, ARC) : REST);
  // A CSS transform (user units as px), so that a change of theme glides instead of jumping.
  const shift = $derived(`translate(${(body.x - REST.x).toFixed(1)}px, ${(body.y - REST.y).toFixed(1)}px)`);

  /** Stars over the night sky, thicker towards the top, in three sets that twinkle in turn. */
  const STARS = (() => {
    const next = random(7);
    const sets = ['', '', ''];
    for (let i = 0; i < 66; i++) {
      const x = 4 + next() * 392;
      const y = 5 + next() ** 1.6 * 118;
      const r = 0.5 + next() ** 2 * 0.7;
      sets[i % 3] += i % 8 === 0 ? sparkle(Math.round(x), Math.round(y), 2.6 + r) : dot(x, y, r);
    }
    return sets;
  })();

  // Peaks in the haze, then the range: each peak with the face it turns away from the sun.
  const HAZE =
    'M-5 150L20 84L44 104L92 40L124 78L160 30L196 70L236 26L270 76L300 44L338 92L372 60L405 100V160H-5z';
  const HILLS = 'M-5 160L52 96l26 22l52-66l40 44l30-30l52 58l34-28l38 34l36-22l45 44v40H-5z';
  const HILLS_SHADE =
    'M52 96L78 118L74 162H60L53 124L58 110zM130 52L170 96L164 162H142L134 112L141 88L133 70z' +
    'M200 66L252 124L246 162H214L206 110L212 90zM286 96L324 130L320 162H296L290 128L295 114z' +
    'M360 108L405 152V170H372L364 138L369 124z';
  const SNOW =
    'M130 52l-16 20l8-3l8 7l7-6l11 5zM200 66l-12 12l7-2l5 5l6-4l8 3zM52 96l-9 10l5-1.4l4 3.4l4-3l5 1.6z';
  const SNOW_SHADE = 'M130 52l18 23l-11-5l-3 2.6zM200 66l14 14l-8-3l-2.6 1.8zM52 96l9 10.6l-5-1.6l-1.8 1.4z';
  /** Above the hills: where the sun and the moon may show (they set behind the range). */
  const ABOVE_HILLS =
    'M-5 160L52 96L78 118L130 52L170 96L200 66L252 124L286 96L324 130L360 108L405 152V-10H-5z';

  // The summit, its shaded side, the strata of its rock and the sacred way up to the temple.
  const SUMMIT = 'M-5 172c70-26 150-34 205-34s140 8 205 34v20H-5z';
  const SUMMIT_SHADE = 'M262 141c52 5 104 15 143 31v20H288c16-17 8-36-26-51z';
  const SUMMIT_LINES =
    'M24 170c16-5 34-9.6 52-13M330 160c20 4 40 9.6 58 16M52 182c14-3 30-5.6 46-7.4M300 176c14 1.6 30 4.4 44 8';
  const WAY = 'M200 144c-9 5 12 9 4 16s-18 9-9 18s8 8 2 12';
  const CYPRESSES = [
    cypress(78, 157, 30),
    cypress(64, 160, 21),
    cypress(326, 154, 32),
    cypress(342, 157, 22),
  ];

  /** The clouds, in two heights that the wind moves at two speeds; they repeat every 500 units. */
  const CLOUD_PERIOD = 500;
  const SKIES: readonly (readonly [shape: 0 | 1 | 2, x: number, y: number, scale: number])[][] = [
    [
      [1, 16, 62, 0.74],
      [2, 270, 40, 0.7],
    ],
    [
      [0, 322, 104, 0.82],
      [2, 120, 112, 0.6],
    ],
  ];
</script>

<!-- A cloud: its shaded body, the lit part on top and its outline (as in Backdrop.svelte). -->
{#snippet cloud(shape: 0 | 1 | 2, x: number, y: number, s: number)}
  <g transform="translate({x} {y}) scale({s})">
    <path class="cloud-shade" d={CLOUDS[shape]} />
    <g clip-path="url(#hero-cloud-{shape})">
      <path class="cloud-lit" d={CLOUDS[shape]} transform="translate(-1.4 -3)" />
    </g>
    <path class="cloud-line" d={CLOUDS[shape]} style:stroke-width="{1.5 / s}px" />
  </g>
{/snippet}

<!-- Stacked layers of one drawing: the ones that move (stars, clouds) are layers of their own. -->
<div class="hero" aria-hidden="true" style:--glow={sky?.glow ?? 0}>
  {#each STARS as stars, i (i)}
    <svg
      class="stars"
      style:animation-delay="{-i * 1.9}s"
      style:animation-duration="{2.4 + i * 0.8}s"
      {...VIEW}
    >
      <path d={stars} />
    </svg>
  {/each}
  <svg {...VIEW}>
    <defs>
      <linearGradient id="hero-glow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.2" stop-color="#f0a35e" stop-opacity="0" />
        <stop offset="0.85" stop-color="#f0a35e" stop-opacity="0.75" />
      </linearGradient>
      <radialGradient id="hero-aura">
        <stop offset="0.24" class="aura-stop" stop-opacity="0.42" />
        <stop offset="0.5" class="aura-stop" stop-opacity="0.14" />
        <stop offset="1" class="aura-stop" stop-opacity="0" />
      </radialGradient>
      <!-- Moonlight comes from the lit crescent and dies away fast. -->
      <radialGradient id="hero-moonlight">
        <stop offset="0" class="moon-stop" stop-opacity="0.3" />
        <stop offset="0.3" class="moon-stop" stop-opacity="0.15" />
        <stop offset="0.55" class="moon-stop" stop-opacity="0.055" />
        <stop offset="0.8" class="moon-stop" stop-opacity="0.014" />
        <stop offset="1" class="moon-stop" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="hero-disc" cx="0.4" cy="0.38" r="0.7">
        <stop offset="0" class="core-stop" />
        <stop offset="1" class="aura-stop" />
      </radialGradient>
      <linearGradient id="hero-haze" x1="0" y1="96" x2="0" y2="170" gradientUnits="userSpaceOnUse">
        <stop offset="0" class="haze-stop" stop-opacity="0" />
        <stop offset="1" class="haze-stop" stop-opacity="0.7" />
      </linearGradient>
      {#each CLOUDS as d, i (i)}
        <clipPath id="hero-cloud-{i}"><path {d} /></clipPath>
      {/each}
      <!-- Low in the sky it sets behind the hills. -->
      <clipPath id="hero-above-hills"><path d={ABOVE_HILLS} /></clipPath>
    </defs>
    <!-- Sunrise and sunset warm the sky from the horizon up. -->
    <rect class="glow" x="-5" y="0" width="410" height="190" fill="url(#hero-glow)" />
    <path class="haze-range" d={HAZE} />
    <!-- The clip on an outer group, so that it stays put while the body moves. -->
    <g clip-path="url(#hero-above-hills)">
      <g class="body" style:transform={shift}>
        <circle class="aura sun-only" cx="352" cy="44" r="62" fill="url(#hero-aura)" />
        <circle class="sun" cx="352" cy="44" r="18" fill="url(#hero-disc)" />
        <circle class="sun-rim sun-only" cx="352" cy="44" r="18" />
        <circle class="moon-only" cx="343" cy="46" r="40" fill="url(#hero-moonlight)" />
        <circle class="moon-dark moon-only" cx="356" cy="44" r="17.4" />
        <path class="moon" d="M356 26a18 18 0 1 0 14 29a15 15 0 1 1-14-29z" />
      </g>
    </g>
    <path class="hills" d={HILLS} />
    <path class="hills-shade" d={HILLS_SHADE} />
    <path class="snow" d={SNOW} />
    <path class="snow-shade" d={SNOW_SHADE} />
    <path class="hills-line" d={HILLS} />
    <rect x="-5" y="96" width="410" height="74" fill="url(#hero-haze)" />
  </svg>
  {#each SKIES as clouds, i (i)}
    <svg class="flow clouds" class:low={i === 1} {...VIEW} style:--period="{(-CLOUD_PERIOD / 400) * 100}%">
      {#each [-CLOUD_PERIOD, 0, CLOUD_PERIOD] as offset (offset)}
        {#each clouds as [shape, x, y, s], k (k)}
          {@render cloud(shape, offset + x, y, s)}
        {/each}
      {/each}
    </svg>
  {/each}
  <svg {...VIEW}>
    <path class="summit" d={SUMMIT} />
    <path class="summit-shade" d={SUMMIT_SHADE} />
    <path class="strata" d={SUMMIT_LINES} />
    <path class="way" d={WAY} />
    <path class="summit-line" d={SUMMIT} />
    {#each CYPRESSES as c, i (i)}
      <path class="cypress" d={c.d} />
      <path class="cypress-light" d={c.light} />
    {/each}
    <!-- By night the temple keeps a fire lit. -->
    <circle class="fire" cx="200" cy="96" r="92" fill="url(#hero-aura)" />
    <Temple />
  </svg>
</div>

<style>
  .hero {
    position: relative;
    flex: none;
    aspect-ratio: 400 / 190;
    max-block-size: 30dvh;
    border-radius: 16px;
    overflow: hidden;
    background: var(--sky);
    border: 1px solid var(--line);
    --hero-cloud: var(--surface);
    --hero-cloud-shade: color-mix(in srgb, var(--sq-dark) 26%, var(--surface));
    --hero-cloud-line: color-mix(in srgb, var(--w-line) 35%, transparent);
    --hero-snow: var(--surface);
    --hero-snow-shade: color-mix(in srgb, var(--sq-dark) 30%, var(--surface));
    --hero-far: color-mix(in srgb, var(--sq-dark) 22%, var(--surface));
    --hero-hills: color-mix(in srgb, var(--sq-dark) 45%, var(--surface));
    --hero-hills-shade: color-mix(in srgb, var(--sq-dark) 62%, var(--surface));
    --hero-summit: color-mix(in srgb, var(--sq-dark) 75%, var(--surface));
    --hero-summit-shade: color-mix(in srgb, var(--sq-dark) 88%, var(--w-line));
    --hero-way: color-mix(in srgb, var(--sq-dark) 30%, var(--surface));
    --hero-haze: var(--surface);
    --hero-cypress: color-mix(in srgb, #3e6a50 72%, var(--w-line));
    --hero-cypress-light: color-mix(in srgb, #5d8a66 80%, var(--surface));
    /* Low in the sky the sun reddens. */
    --hero-sun: color-mix(
      in srgb,
      #e8743f calc(var(--glow) * 70%),
      color-mix(in srgb, var(--gold) 55%, var(--surface))
    );
    --hero-sun-core: color-mix(in srgb, var(--hero-sun) 55%, #fff);
    --hero-moon: color-mix(in srgb, var(--ink) 85%, var(--gold));
  }

  /* By night the clouds dim into the sky and the snow stays pale, as in the game backdrop
     (Backdrop.svelte); the light theme's --surface would turn both into dark blots. */
  :global(:root[data-theme='dark']) .hero {
    --hero-cloud: color-mix(in srgb, var(--frame) 70%, var(--ink));
    --hero-cloud-shade: color-mix(in srgb, var(--frame) 86%, var(--ink));
    --hero-cloud-line: color-mix(in srgb, var(--ink) 30%, transparent);
    --hero-snow: color-mix(in srgb, var(--ink) 80%, var(--frame));
    --hero-snow-shade: color-mix(in srgb, var(--ink) 55%, var(--frame));
    --hero-haze: color-mix(in srgb, var(--sq-dark) 40%, var(--surface));
    --hero-cypress: color-mix(in srgb, #1e3a2d 80%, var(--surface));
    --hero-cypress-light: color-mix(in srgb, #2c5040 80%, var(--surface));
    /* The fire in the temple. */
    --hero-sun: #ffb866;
  }

  svg {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .aura-stop {
    stop-color: var(--hero-sun);
  }

  .core-stop {
    stop-color: var(--hero-sun-core);
  }

  .moon-stop {
    stop-color: var(--hero-moon);
  }

  .haze-stop {
    stop-color: var(--hero-haze);
  }

  /* Stars by night only, twinkling in turn; clouds cross on the wind (styles.css,
     scenery-*). */
  .stars {
    display: none;
    fill: color-mix(in srgb, var(--ink) 80%, var(--gold));
  }

  :global(:root[data-theme='dark']) .stars {
    display: block;
  }

  /* They run past the edges of their layer, which carries them round. */
  .flow {
    overflow: visible;
  }

  @media (prefers-reduced-motion: no-preference) {
    :global(:root[data-scenery='live']) .stars {
      --dim: 0.3;
      animation: scenery-twinkle 2.4s ease-in-out infinite alternate;
    }

    :global(:root[data-scenery='live']) .clouds {
      animation: scenery-flow 300s linear -70s infinite;
    }

    :global(:root[data-scenery='live']) .clouds.low {
      animation-duration: 210s;
      animation-delay: -150s;
    }
  }

  .haze-range {
    fill: var(--hero-far);
    opacity: 0.8;
  }

  .hills {
    fill: var(--hero-hills);
  }

  .hills-shade {
    fill: var(--hero-hills-shade);
  }

  /* The outline goes over the shading, so the faces in shade keep a clean edge. */
  .hills-line,
  .summit-line {
    fill: none;
    stroke: var(--w-line);
    stroke-width: 2;
  }

  .hills-line {
    stroke-opacity: 0.85;
  }

  .snow {
    fill: var(--hero-snow);
  }

  .snow-shade {
    fill: var(--hero-snow-shade);
  }

  .summit {
    fill: var(--hero-summit);
  }

  .summit-shade {
    fill: var(--hero-summit-shade);
    opacity: 0.55;
  }

  .strata {
    fill: none;
    stroke: var(--w-line);
    stroke-width: 1.1;
    opacity: 0.28;
  }

  .way {
    fill: none;
    stroke: var(--hero-way);
    stroke-width: 3.2;
    opacity: 0.7;
  }

  .cypress {
    fill: var(--hero-cypress);
    stroke: var(--w-line);
    stroke-width: 1.5;
  }

  .cypress-light {
    fill: none;
    stroke: var(--hero-cypress-light);
    stroke-width: 1.7;
  }

  .cloud-shade {
    fill: var(--hero-cloud-shade);
  }

  .cloud-lit {
    fill: var(--hero-cloud);
  }

  .cloud-line {
    fill: none;
    stroke: var(--hero-cloud-line);
  }

  .glow {
    opacity: var(--glow);
  }

  .sun-rim {
    fill: none;
    stroke: color-mix(in srgb, var(--hero-sun) 70%, var(--w-line));
    stroke-width: 1;
    opacity: 0.5;
  }

  @media (prefers-reduced-motion: no-preference) {
    .body {
      transition: transform 1.2s cubic-bezier(0.3, 0.7, 0.3, 1);
    }
  }

  .moon,
  .moon-only,
  .fire {
    display: none;
  }

  /* By night a pale crescent takes the sun's place: the light theme's sun on a dark sky was a
     muddy disc. Its dark side hides its own halo. */
  :global(:root[data-theme='dark']) .sun,
  :global(:root[data-theme='dark']) .sun-only {
    display: none;
  }

  :global(:root[data-theme='dark']) .moon,
  :global(:root[data-theme='dark']) .moon-only {
    display: inline;
  }

  :global(:root[data-theme='dark']) .moon {
    fill: var(--hero-moon);
  }

  .moon-dark {
    fill: color-mix(in srgb, var(--sky-top, var(--bg)) 95%, var(--hero-moon));
  }

  :global(:root[data-theme='dark']) .fire {
    display: inline;
    opacity: 0.4;
  }
</style>
