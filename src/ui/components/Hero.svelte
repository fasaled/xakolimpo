<script lang="ts">
  // A Doric temple on the summit of Olympus, drawn like the pieces: ink outline, flat fills,
  // accent details. Decorative only.
  const COLUMNS = Array.from({ length: 6 }, (_, i) => 124 + i * 27.6);
  const TRIGLYPHS = Array.from({ length: 13 }, (_, i) => 118 + i * 14);
</script>

<div class="hero" aria-hidden="true">
  <svg viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice">
    <circle cx="352" cy="44" r="18" class="sun" />
    <path class="hills" d="M-5 160L52 96l26 22l52-66l40 44l30-30l52 58l34-28l38 34l36-22l45 44v40H-5z" />
    <path class="snow" d="M130 52l-16 20l8-3l8 7l7-6l11 5zM230 66l-12 13l8-2l5 5l8-4z" />
    <path class="cloud" d="M16 74c0-9 13-12 18-5c3-9 18-9 20 1c8-2 13 4 10 10H18c-4 0-4-3-2-6z" />
    <path class="cloud" d="M322 100c0-8 11-11 16-5c3-8 17-8 19 1c7-2 12 4 9 9h-42c-3 0-3-3-2-5z" />
    <path class="summit" d="M-5 172c70-26 150-34 205-34s140 8 205 34v20H-5z" />
    <path class="stone" d="M100 144h200v-7H100zM107 137h186v-6H107zM114 131h172v-7H114z" />
    {#each COLUMNS as x (x)}
      <g transform="translate({x} 0)">
        <path class="stone" d="M-2 124h18v-4H-2zM1 120V72h12v48zM0 72h14l3-5H-3zM-4 67h22v-4H-4z" />
        <path class="flute" d="M5 76v40M9 76v40" />
      </g>
    {/each}
    <path class="stone" d="M110 63h180v-8H110z" />
    <path class="gilt" d="M110 55h180v-10H110z" />
    {#each TRIGLYPHS as x (x)}
      <path class="glyph" d="M{x} 47v8M{x + 3} 47v8" />
    {/each}
    <path class="stone" d="M104 45h192v-5H104zM108 40L200 12l92 28z" />
    <path class="flute" d="M124 37L200 18l76 19" />
    <path
      class="gilt"
      d="M196 10a4 4 0 1 0 8 0a4 4 0 1 0-8 0M103 38a3 3 0 1 0 6 0a3 3 0 1 0-6 0M291 38a3 3 0 1 0 6 0a3 3 0 1 0-6 0"
    />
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

  .stone {
    fill: var(--w-fill);
    stroke: var(--w-line);
    stroke-width: 2.2;
  }

  .gilt {
    fill: var(--w-detail);
    stroke: var(--w-line);
    stroke-width: 2.2;
  }

  .flute {
    fill: none;
    stroke: var(--w-line);
    stroke-width: 1.2;
    opacity: 0.35;
  }

  .glyph {
    stroke: var(--w-line);
    stroke-width: 1.6;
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
