<svelte:options namespace="svg" />

<script lang="ts">
  // The shapes of a piece or of a bot's figure, each by its role (pieces.ts). The volumes (`body`,
  // `detail`) get a second tone: the shape is filled in its shaded colour, the same shape in its
  // lit colour is laid a little up and to the left, clipped to itself, and the outline goes on
  // top, so a band of shade is left down the right side and under every overhang. The clip paths
  // are shared by every drawing on the page (ArtDefs.svelte), found by `clip` and the shape's place.
  import { isVolume, type Shape } from '../pieces';

  let {
    shapes,
    clip,
    turned = false,
    extra,
  }: {
    shapes: readonly Shape[];
    /** The id of this drawing's clip paths, without the shape's place: `art-p`, `art-bot-3`. */
    clip: string;
    /** In the perspective view: a light from the left and a shadow on the right, as on turned wood. */
    turned?: boolean;
    /** More classes for a shape, or `false` to leave it out. */
    extra?: (shape: Shape, i: number) => string | false;
  } = $props();
</script>

{#each shapes as shape, i (i)}
  {@const [role, d] = shape}
  {@const more = extra ? extra(shape, i) : ''}
  {#if more !== false}
    {#if isVolume(role)}
      <g class="vol {more}">
        <path class="{role}-shade" {d} />
        <g clip-path="url(#{clip}-{i})"><path class="{role}-lit" {d} /></g>
        {#if turned}<path class="turned" {d} />{/if}
        <path class={role} {d} />
      </g>
    {:else}
      <path class="{role} {more}" {d} />
    {/if}
  {/if}
{/each}
