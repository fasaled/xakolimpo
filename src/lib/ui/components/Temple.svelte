<svelte:options namespace="svg" />

<script lang="ts">
  // The Doric temple of the menu illustration, drawn like the pieces: ink outline, marble fill,
  // gilt frieze. Its own coordinates span x 100–300 and y 10–144; (x, y) places the middle of its
  // bottom step and `scale` sizes it. Thinner lines would vanish when it is drawn small, so the
  // strokes grow as it shrinks (`weight`).
  const COLUMNS = Array.from({ length: 6 }, (_, i) => 124 + i * 27.6);
  const TRIGLYPHS = Array.from({ length: 13 }, (_, i) => 118 + i * 14);

  let { x = 200, y = 144, scale = 1 }: { x?: number; y?: number; scale?: number } = $props();
  const weight = $derived(Math.min(2, Math.max(1, 0.9 / scale)));
</script>

<g
  class="temple"
  transform="translate({x - 200 * scale} {y - 144 * scale}) scale({scale})"
  style:--weight={weight}
>
  <path class="stone" d="M100 144h200v-7H100zM107 137h186v-6H107zM114 131h172v-7H114z" />
  {#each COLUMNS as cx (cx)}
    <g transform="translate({cx} 0)">
      <path class="stone" d="M-2 124h18v-4H-2zM1 120V72h12v48zM0 72h14l3-5H-3zM-4 67h22v-4H-4z" />
      <path class="flute" d="M5 76v40M9 76v40" />
    </g>
  {/each}
  <path class="stone" d="M110 63h180v-8H110z" />
  <path class="gilt" d="M110 55h180v-10H110z" />
  {#each TRIGLYPHS as gx (gx)}
    <path class="glyph" d="M{gx} 47v8M{gx + 3} 47v8" />
  {/each}
  <path class="stone" d="M104 45h192v-5H104zM108 40L200 12l92 28z" />
  <path class="flute" d="M124 37L200 18l76 19" />
  <path
    class="gilt"
    d="M196 10a4 4 0 1 0 8 0a4 4 0 1 0-8 0M103 38a3 3 0 1 0 6 0a3 3 0 1 0-6 0M291 38a3 3 0 1 0 6 0a3 3 0 1 0-6 0"
  />
</g>

<style>
  .temple {
    stroke-linejoin: round;
  }

  .stone {
    fill: var(--w-fill);
    stroke: var(--w-line);
    stroke-width: calc(2.2px * var(--weight));
  }

  .gilt {
    fill: var(--w-detail);
    stroke: var(--w-line);
    stroke-width: calc(2.2px * var(--weight));
  }

  .flute {
    fill: none;
    stroke: var(--w-line);
    stroke-width: calc(1.2px * var(--weight));
    opacity: 0.35;
  }

  .glyph {
    stroke: var(--w-line);
    stroke-width: calc(1.6px * var(--weight));
  }
</style>
