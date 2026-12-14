<svelte:options namespace="svg" />

<script lang="ts">
  // The Doric temple of the menu illustration, drawn like the pieces: ink outline, marble fill,
  // gilt frieze, and a second tone where the light from the left does not reach: the right of
  // each column, under the entablature and the eaves, the risers of the steps. Its own coordinates
  // span x 100–300 and y 10–144; (x, y) places the middle of its bottom step and `scale` sizes it.
  // Thinner lines would vanish when it is drawn small, so the strokes grow as it shrinks (`weight`).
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
  <!-- The dark of the cella, behind the colonnade. -->
  <path class="cella" d="M122 124V66h156v58z" />
  <!-- By night a fire burns inside. -->
  <radialGradient id="temple-fire" gradientUnits="userSpaceOnUse" cx="200" cy="122" r="84">
    <stop offset="0" stop-color="#ffc67a" stop-opacity="0.8" />
    <stop offset="0.55" stop-color="#ffb866" stop-opacity="0.3" />
    <stop offset="1" stop-color="#ffb866" stop-opacity="0" />
  </radialGradient>
  <path class="hearth" d="M122 124V66h156v58z" fill="url(#temple-fire)" />
  <path class="stone" d="M100 144h200v-7H100zM107 137h186v-6H107zM114 131h172v-7H114z" />
  <path class="shade" d="M101 144h198v-2.6H101zM108 137h184v-2.2H108zM115 131h170v-2.2H115z" />
  {#each COLUMNS as cx (cx)}
    <g transform="translate({cx} 0)">
      <path class="stone" d="M-2 124h18v-4H-2zM1 120V72h12v48zM0 72h14l3-5H-3zM-4 67h22v-4H-4z" />
      <path class="shade" d="M9 119.4V72.6h3.4v46.8zM2 72.6h10.4v4.4H2z" />
      <path class="flute" d="M5 77.5v39M9 77.5v39" />
    </g>
  {/each}
  <path class="stone" d="M110 63h180v-8H110z" />
  <path class="shade" d="M111 62.4h178v-2.2H111z" />
  <path class="gilt" d="M110 55h180v-10H110z" />
  {#each TRIGLYPHS as gx (gx)}
    <path class="glyph" d="M{gx} 47v8M{gx + 3} 47v8" />
  {/each}
  <path class="stone" d="M104 45h192v-5H104zM108 40L200 12l92 28z" />
  <path class="shade" d="M200 13.4l88.6 26H270L200 19z" />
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

  .shade {
    fill: var(--w-line);
    opacity: 0.14;
  }

  .cella {
    fill: color-mix(in srgb, var(--w-fill) 58%, var(--w-line));
  }

  .hearth {
    display: none;
  }

  :global(:root[data-theme='dark']) .hearth {
    display: inline;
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
