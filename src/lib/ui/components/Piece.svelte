<script lang="ts">
  import type { Color, PieceType } from '../../core/types';
  import { PIECE_SHAPES } from '../pieces';

  /**
   * One piece. `shaded` adds volume for the perspective view: every filled part gets a light
   * from the left and a shadow on the right (gradient `#piece-turned`, defined once by the board),
   * so the flat silhouettes read as turned wood or stone. The drawings themselves do not change.
   */
  let { type, color, shaded = false }: { type: PieceType; color: Color; shaded?: boolean } = $props();
</script>

<svg class="piece-art side-{color}" viewBox="0 0 100 120" aria-hidden="true">
  {#each PIECE_SHAPES[type] as [role, d], i (i)}
    <path class={role} {d} />
    {#if shaded && (role === 'body' || role === 'detail')}
      <path class="shade" {d} />
    {/if}
  {/each}
</svg>

<style>
  .shade {
    fill: url(#piece-turned);
    stroke: none;
    pointer-events: none;
  }
</style>
