<script lang="ts">
  // A Doric temple on the summit of Olympus, drawn like the pieces: ink outline, flat fills,
  // accent details. Decorative only.
  import { arcPoint, type Sky } from '../../core/sky';
  import Temple from './Temple.svelte';

  /** With the theme by the hour, the sun or the moon crosses the sky with the clock. */
  let { sky = null }: { sky?: Sky | null } = $props();

  /** Where the sun and the moon stand when the theme is not by the hour. */
  const REST = { x: 352, y: 44 };
  /** Rises behind the hills on the left, crowns the temple at noon and sets on the right. */
  const ARC = { cx: 200, rx: 190, base: 160, ry: 138 };
  const body = $derived(sky ? arcPoint(sky.progress, ARC) : REST);
  // A CSS transform (user units as px), so that a change of theme glides instead of jumping.
  const shift = $derived(`translate(${(body.x - REST.x).toFixed(1)}px, ${(body.y - REST.y).toFixed(1)}px)`);

  /** A few stars high in the night sky, in two sets that twinkle in turn. */
  const STARS = (() => {
    let seed = 7;
    const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const sets = ['', ''];
    for (let i = 0; i < 26; i++) {
      const x = 8 + next() * 384;
      const y = 6 + next() * 38;
      const r = 0.7 + next() * 0.7;
      sets[i % 2] +=
        `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0z`;
    }
    return sets;
  })();
</script>

<!-- Stacked layers of one drawing: the ones that move (stars, clouds) are layers of their own. -->
<div class="hero" aria-hidden="true" style:--glow={sky?.glow ?? 0}>
  {#each STARS as stars, i (i)}
    <svg
      class="stars"
      style:animation-delay="{-i * 2.4}s"
      viewBox="0 0 400 190"
      preserveAspectRatio="xMidYMax slice"
    >
      <path d={stars} />
    </svg>
  {/each}
  <svg viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id="hero-glow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.2" stop-color="#f0a35e" stop-opacity="0" />
        <stop offset="0.85" stop-color="#f0a35e" stop-opacity="0.75" />
      </linearGradient>
    </defs>
    <!-- Sunrise and sunset warm the sky from the horizon up. -->
    <rect class="glow" x="-5" y="0" width="410" height="190" fill="url(#hero-glow)" />
    <!-- Low in the sky it sets behind the hills, which are slightly see-through. -->
    <clipPath id="hero-above-hills">
      <path d="M-5 160L52 96L78 118L130 52L170 96L200 66L252 124L286 96L324 130L360 108L405 152V-10H-5z" />
    </clipPath>
    <!-- The clip on an outer group, so that it stays put while the body moves. -->
    <g clip-path="url(#hero-above-hills)">
      <g class="body" style:transform={shift}>
        <circle cx="352" cy="44" r="18" class="sun" />
        <path class="moon" d="M356 26a18 18 0 1 0 14 29a15 15 0 1 1-14-29z" />
      </g>
    </g>
    <path class="hills" d="M-5 160L52 96l26 22l52-66l40 44l30-30l52 58l34-28l38 34l36-22l45 44v40H-5z" />
    <path class="snow" d="M130 52l-16 20l8-3l8 7l7-6l11 5zM230 66l-12 13l8-2l5 5l8-4z" />
  </svg>
  <svg class="drift slow" viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice">
    <path class="cloud" d="M16 74c0-9 13-12 18-5c3-9 18-9 20 1c8-2 13 4 10 10H18c-4 0-4-3-2-6z" />
  </svg>
  <svg class="drift" viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice">
    <path class="cloud" d="M322 100c0-8 11-11 16-5c3-8 17-8 19 1c7-2 12 4 9 9h-42c-3 0-3-3-2-5z" />
  </svg>
  <svg viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice">
    <path class="summit" d="M-5 172c70-26 150-34 205-34s140 8 205 34v20H-5z" />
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
    --hero-cloud-line: color-mix(in srgb, var(--w-line) 35%, transparent);
    --hero-snow: var(--surface);
  }

  /* By night the clouds dim into the sky and the snow stays pale, as in the game backdrop
     (Backdrop.svelte); the light theme's --surface would turn both into dark blots. */
  :global(:root[data-theme='dark']) .hero {
    --hero-cloud: color-mix(in srgb, var(--frame) 70%, var(--ink));
    --hero-cloud-line: color-mix(in srgb, var(--ink) 30%, transparent);
    --hero-snow: color-mix(in srgb, var(--ink) 80%, var(--frame));
  }

  svg {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    stroke-linejoin: round;
  }

  /* Stars by night only, twinkling in turn; clouds drift on the breeze (styles.css, scenery-*). */
  .stars {
    display: none;
    fill: color-mix(in srgb, var(--ink) 80%, var(--gold));
  }

  :global(:root[data-theme='dark']) .stars {
    display: block;
  }

  @media (prefers-reduced-motion: no-preference) {
    :global(:root[data-scenery='live']) .stars {
      --dim: 0.35;
      animation: scenery-twinkle 2.4s ease-in-out infinite alternate;
    }

    :global(:root[data-scenery='live']) .drift {
      --drift: 4%;
      animation: scenery-drift 26s ease-in-out -9s infinite alternate;
    }

    :global(:root[data-scenery='live']) .drift.slow {
      --drift: 5%;
      animation-duration: 38s;
      animation-delay: -30s;
    }
  }

  .hills {
    fill: color-mix(in srgb, var(--sq-dark) 45%, var(--surface));
    stroke: var(--w-line);
    stroke-width: 2;
    opacity: 0.9;
  }

  .snow {
    fill: var(--hero-snow);
  }

  .summit {
    fill: color-mix(in srgb, var(--sq-dark) 75%, var(--surface));
    stroke: var(--w-line);
    stroke-width: 2;
  }

  .cloud {
    fill: var(--hero-cloud);
    stroke: var(--hero-cloud-line);
    stroke-width: 1.5;
  }

  .glow {
    opacity: var(--glow);
  }

  /* Low in the sky the sun reddens. */
  .sun {
    fill: color-mix(
      in srgb,
      #e8743f calc(var(--glow) * 70%),
      color-mix(in srgb, var(--gold) 55%, var(--surface))
    );
  }

  @media (prefers-reduced-motion: no-preference) {
    .body {
      transition: transform 1.2s cubic-bezier(0.3, 0.7, 0.3, 1);
    }
  }

  .moon {
    display: none;
  }

  /* By night a pale crescent takes the sun's place: the light theme's sun on a dark sky was a
     muddy disc. */
  :global(:root[data-theme='dark']) .sun {
    display: none;
  }

  :global(:root[data-theme='dark']) .moon {
    display: inline;
    fill: color-mix(in srgb, var(--ink) 85%, var(--gold));
  }
</style>
