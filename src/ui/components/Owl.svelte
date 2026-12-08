<script lang="ts" module>
  /** How the owl looks: attentive, pleased (eyes closed in a smile) or sorry (heavy lids). */
  export type OwlMood = 'idle' | 'happy' | 'sorry';
</script>

<script lang="ts">
  // Athena's owl, drawn like the pieces: ink outline, flat fills, gold accents. Original artwork
  // (CC BY-SA 4.0, see ASSETS.md). Decorative: the text next to it carries the meaning.
  let { mood = 'idle', size = 72 }: { mood?: OwlMood; size?: number } = $props();

  const EYES = [38, 62];
</script>

<svg class="owl" width={size} height={size * 1.1} viewBox="0 0 100 110" aria-hidden="true">
  <path class="body" d="M25 30l-6-17l15 9zM75 30l6-17l-15 9z" />
  <path class="body" d="M50 16c-20 0-32 16-32 40c0 26 12 43 32 43s32-17 32-43c0-24-12-40-32-40z" />
  <path class="chest" d="M50 62c-11 0-18 9-18 20c0 8 7 14 18 14s18-6 18-14c0-11-7-20-18-20z" />
  <path class="line" d="M41 74l4 3l4-3M51 74l4 3l4-3M46 84l4 3l4-3" />
  <path class="body" d="M21 56c-6 14-3 30 9 38c-3-12-1-26 4-36zM79 56c6 14 3 30-9 38c3-12 1-26-4-36z" />
  {#each EYES as x (x)}
    <circle class="face" cx={x} cy="44" r="12.5" />
    {#if mood === 'happy'}
      <path class="ink-line" d="M{x - 7} 46q7-8 14 0" />
    {:else}
      <circle class="iris" cx={x} cy="44" r="7" />
      <circle class="pupil" cx={x} cy={mood === 'sorry' ? 46 : 44} r="3.4" />
      <circle class="glint" cx={x + 1.6} cy="42.2" r="1.2" />
      {#if mood === 'sorry'}
        <path class="lid" d="M{x - 8} 43.5a8 8 0 0 1 16 0z" />
      {/if}
    {/if}
  {/each}
  <path class="beak" d="M50 50l-5 6l5 7l5-7z" />
  <path class="gilt-line" d="M42 99v5M46 99v5M54 99v5M58 99v5" />
  <!-- An olive sprig, Athena's tree. -->
  <path class="leaf-stem" d="M66 20c5-4 10-5 15-4" />
  <path class="leaf" d="M72 18c1-4 4-6 7-6c-1 3-3 6-7 6zM77 16c2-3 6-4 8-3c-2 2-5 4-8 3z" />
</svg>

<style>
  .owl {
    display: block;
    flex: none;
    overflow: visible;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .body,
  .chest,
  .face,
  .iris,
  .beak,
  .lid,
  .leaf {
    stroke: #1b2b34;
    stroke-width: 2.4;
  }

  .body {
    fill: #a98a68;
  }

  .chest {
    fill: #d9c3a0;
    stroke-width: 0;
  }

  .face {
    fill: #f6eedd;
  }

  .iris {
    fill: var(--gold);
  }

  .pupil {
    fill: #1b2b34;
  }

  .glint {
    fill: #fff;
  }

  .lid {
    fill: #a98a68;
  }

  .beak {
    fill: #d9932f;
  }

  .line,
  .ink-line,
  .gilt-line,
  .leaf-stem {
    fill: none;
    stroke-width: 2.4;
  }

  .line {
    stroke: #8a6c4c;
  }

  .ink-line {
    stroke: #1b2b34;
    stroke-width: 3;
  }

  .gilt-line {
    stroke: var(--gold);
    stroke-width: 3;
  }

  .leaf-stem {
    stroke: #5b6b3a;
  }

  .leaf {
    fill: #8aa05a;
    stroke-width: 1.6;
  }
</style>
