<script lang="ts" module>
  /** How the owl looks: attentive, pleased (eyes closed in a smile) or sorry (heavy lids). */
  export type OwlMood = 'idle' | 'happy' | 'sorry';
</script>

<script lang="ts">
  // Athena's owl, drawn like the pieces: ink outline, flat fills, gold accents. Original artwork
  // (CC BY-SA 4.0, see ASSETS.md). Decorative: the text next to it carries the meaning.
  let { mood = 'idle', size = 72 }: { mood?: OwlMood; size?: number } = $props();

  const EYES = [38, 62];
  const BODY = 'M50 16c-20 0-32 16-32 40c0 26 12 43 32 43s32-17 32-43c0-24-12-40-32-40z';
  const WINGS = 'M21 56c-6 14-3 30 9 38c-3-12-1-26 4-36zM79 56c6 14 3 30-9 38c3-12 1-26-4-36z';
</script>

<svg class="owl" width={size} height={size * 1.1} viewBox="0 0 100 110" aria-hidden="true">
  <defs>
    <clipPath id="owl-body">
      <path d={BODY} />
    </clipPath>
    <clipPath id="owl-wings">
      <path d={WINGS} />
    </clipPath>
  </defs>
  <!-- The branch it perches on, and the tail behind it. -->
  <path class="tail" d="M42 94l-3 11h22l-3-11z" />
  <path class="tail-line" d="M46 97v6M54 97v6" />
  <path class="body" d="M25 30l-6-17l15 9zM75 30l6-17l-15 9z" />
  <path class="tuft" d="M23.5 20.5l5 6M76.5 20.5l-5 6" />
  <path class="body" d={BODY} />
  <!-- The second tone: the light comes from the upper left. -->
  <g clip-path="url(#owl-body)">
    <path class="shade" d="M62 10c16 12 24 30 22 52c-2 18-10 32-24 40h30V10z" />
    <path class="crown" d="M24 34c6-9 15-13 26-13s20 4 26 13c-7-5-16-7-26-7s-19 2-26 7z" />
    <path class="sheen" d="M27 40c3-9 9-15 17-17" />
  </g>
  <path class="chest" d="M50 62c-11 0-18 9-18 20c0 8 7 14 18 14s18-6 18-14c0-11-7-20-18-20z" />
  <path class="chest-shade" d="M60 66c5 4 8 10 8 16c0 8-7 14-18 14c9-3 14-9 14-17c0-5-1-9-4-13z" />
  <path
    class="line"
    d="M37 71l4 3l4-3M46 71l4 3l4-3M55 71l4 3l4-3M41 79l4 3l4-3M51 79l4 3l4-3M46 87l4 3l4-3"
  />
  <path class="body" d={WINGS} />
  <g clip-path="url(#owl-wings)">
    <path class="shade" d="M83 52c4 16 1 32-13 42l12 4l8-30z" />
    <path class="shade" d="M27 70c-1 9 0 17 3 24l-12-6z" />
  </g>
  <path
    class="feather"
    d="M24 66c-1 6 0 12 2 17M28 62c-2 7-2 15 0 23M76 66c1 6 0 12-2 17M72 62c2 7 2 15 0 23"
  />
  <!-- The facial disc, with a brow that meets over the beak. -->
  <path class="brow" d="M24 37c8-5 18-4 26 6c8-10 18-11 26-6" />
  {#each EYES as x (x)}
    <circle class="face" cx={x} cy="44" r="12.5" />
    <path class="face-shade" d="M{x - 9.8} 49a11 11 0 0 0 19.6 0a12 12 0 0 1-19.6 0z" />
    {#if mood === 'happy'}
      <path class="ink-line" d="M{x - 7} 46q7-8 14 0" />
    {:else}
      <circle class="iris" cx={x} cy="44" r="7" />
      <path class="iris-shade" d="M{x - 5.6} 41a6 6 0 0 1 11.2 0a8 8 0 0 0-11.2 0z" />
      <circle class="pupil" cx={x} cy={mood === 'sorry' ? 46 : 44} r="3.4" />
      <circle class="glint" cx={x + 1.6} cy="42.2" r="1.3" />
      <circle class="glint small" cx={x - 2} cy="46.4" r="0.6" />
      {#if mood === 'sorry'}
        <path class="lid" d="M{x - 8} 43.5a8 8 0 0 1 16 0z" />
      {/if}
    {/if}
  {/each}
  <path class="beak" d="M50 50l-5 6l5 7l5-7z" />
  <path class="beak-shade" d="M50 50l5 6l-5 7z" />
  <!-- Talons on the perch. -->
  <path class="perch" d="M26 101.5h48" />
  <path class="perch-wood" d="M26 101.5h48" />
  <path class="perch-light" d="M28 100.3h40" />
  <path class="talon" d="M38 98v5M42 98v5M46 98v5M54 98v5M58 98v5M62 98v5" />
  <!-- An olive sprig, Athena's tree. -->
  <path class="leaf-stem" d="M66 20c5-4 10-5 15-4" />
  <path class="leaf" d="M72 18c1-4 4-6 7-6c-1 3-3 6-7 6zM77 16c2-3 6-4 8-3c-2 2-5 4-8 3z" />
  <path class="leaf-vein" d="M73 17c2-2 4-3 5-4M78 15.5c2-1 4-2 6-2" />
  <circle class="olive" cx="83" cy="19" r="2.2" />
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
  .face,
  .iris,
  .beak,
  .lid,
  .leaf,
  .tail,
  .olive {
    stroke: #1b2b34;
    stroke-width: 2.4;
  }

  .body,
  .tail {
    fill: #a98a68;
  }

  .tail {
    fill: #8f7253;
  }

  .shade {
    fill: #6f553b;
    opacity: 0.34;
  }

  .crown {
    fill: #8f7253;
    opacity: 0.7;
  }

  .chest {
    fill: #dcc7a4;
  }

  .chest-shade {
    fill: #b99b74;
    opacity: 0.55;
  }

  .face {
    fill: #f6eedd;
  }

  .face-shade {
    fill: #cdb893;
    opacity: 0.6;
  }

  .iris {
    fill: var(--gold);
  }

  .iris-shade {
    fill: #1b2b34;
    opacity: 0.22;
  }

  .pupil {
    fill: #1b2b34;
  }

  .glint {
    fill: #fff;
  }

  .glint.small {
    opacity: 0.8;
  }

  .lid {
    fill: #a98a68;
  }

  .beak {
    fill: #e0a03c;
  }

  .beak-shade {
    fill: #a8691c;
    opacity: 0.55;
  }

  .olive {
    fill: #4d5a35;
    stroke-width: 1.6;
  }

  .line,
  .ink-line,
  .talon,
  .perch,
  .leaf-stem,
  .leaf-vein,
  .feather,
  .tuft,
  .tail-line,
  .brow,
  .sheen {
    fill: none;
    stroke-width: 2.4;
  }

  .line {
    stroke: #a8895f;
    stroke-width: 1.9;
  }

  .feather,
  .tail-line,
  .tuft {
    stroke: #6f553b;
    stroke-width: 1.6;
    opacity: 0.75;
  }

  .tuft {
    stroke: #f6eedd;
    opacity: 0.5;
  }

  .brow {
    stroke: #6f553b;
    stroke-width: 3;
    opacity: 0.8;
  }

  .sheen {
    stroke: #f6eedd;
    stroke-width: 2;
    opacity: 0.35;
  }

  .ink-line {
    stroke: #1b2b34;
    stroke-width: 3;
  }

  .perch {
    stroke: #1b2b34;
    stroke-width: 7.6;
  }

  .perch-wood {
    fill: none;
    stroke: #7d6146;
    stroke-width: 3.4;
  }

  .perch-light {
    fill: none;
    stroke: #a98a68;
    stroke-width: 1;
  }

  .talon {
    stroke: var(--gold);
    stroke-width: 2.6;
  }

  .leaf-stem {
    stroke: #5b6b3a;
  }

  .leaf {
    fill: #8aa05a;
    stroke-width: 1.6;
  }

  .leaf-vein {
    stroke: #5b6b3a;
    stroke-width: 0.9;
  }
</style>
