<script lang="ts">
  // A Doric temple on the summit of Olympus, drawn like the pieces: ink outline, flat fills,
  // accent details. Decorative only.
  import Temple from './Temple.svelte';
</script>

<div class="hero" aria-hidden="true">
  <svg viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice">
    <circle cx="352" cy="44" r="18" class="sun" />
    <path class="moon" d="M356 26a18 18 0 1 0 14 29a15 15 0 1 1-14-29z" />
    <path class="hills" d="M-5 160L52 96l26 22l52-66l40 44l30-30l52 58l34-28l38 34l36-22l45 44v40H-5z" />
    <path class="snow" d="M130 52l-16 20l8-3l8 7l7-6l11 5zM230 66l-12 13l8-2l5 5l8-4z" />
    <path class="cloud" d="M16 74c0-9 13-12 18-5c3-9 18-9 20 1c8-2 13 4 10 10H18c-4 0-4-3-2-6z" />
    <path class="cloud" d="M322 100c0-8 11-11 16-5c3-8 17-8 19 1c7-2 12 4 9 9h-42c-3 0-3-3-2-5z" />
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

  .sun {
    fill: color-mix(in srgb, var(--gold) 55%, var(--surface));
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
