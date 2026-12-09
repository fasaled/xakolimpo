<script lang="ts">
  // A Doric temple on the summit of Olympus, drawn like the pieces: ink outline, flat fills,
  // accent details. Decorative only.
  import Temple from './Temple.svelte';
</script>

<div class="hero" aria-hidden="true">
  <svg viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice">
    <circle cx="352" cy="44" r="18" class="sun" />
    <path class="hills" d="M-5 160L52 96l26 22l52-66l40 44l30-30l52 58l34-28l38 34l36-22l45 44v40H-5z" />
    <path class="snow" d="M130 52l-16 20l8-3l8 7l7-6l11 5zM230 66l-12 13l8-2l5 5l8-4z" />
    <path class="cloud" d="M16 74c0-9 13-12 18-5c3-9 18-9 20 1c8-2 13 4 10 10H18c-4 0-4-3-2-6z" />
    <path class="cloud" d="M322 100c0-8 11-11 16-5c3-8 17-8 19 1c7-2 12 4 9 9h-42c-3 0-3-3-2-5z" />
    <path class="summit" d="M-5 172c70-26 150-34 205-34s140 8 205 34v20H-5z" />
    <Temple />
    <path class="cloud" d="M150 160c0-7 10-9 14-4c3-7 15-7 17 1c6-2 10 3 8 8h-37c-3 0-3-3-2-5z" />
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
    fill: var(--surface);
  }

  .summit {
    fill: color-mix(in srgb, var(--sq-dark) 75%, var(--surface));
    stroke: var(--w-line);
    stroke-width: 2;
  }

  .cloud {
    fill: var(--surface);
    stroke: color-mix(in srgb, var(--w-line) 35%, transparent);
    stroke-width: 1.5;
  }

  .sun {
    fill: color-mix(in srgb, var(--gold) 55%, var(--surface));
  }
</style>
