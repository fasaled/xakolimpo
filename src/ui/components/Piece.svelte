<script lang="ts">
  import type { Color, PieceType } from '../../core/types';
  import { PIECE_SHAPES } from '../pieces';

  let { type, color }: { type: PieceType; color: Color } = $props();
</script>

<svg class="piece-art side-{color}" viewBox="0 0 100 120" aria-hidden="true">
  {#each PIECE_SHAPES[type] as [role, d], i (i)}
    <path class={role} {d} />
  {/each}
</svg>
