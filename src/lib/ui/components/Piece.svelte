<script lang="ts">
  import type { Color, PieceType } from '../../core/types';
  import { PIECE_SHAPES } from '../pieces';
  import Shapes from './Shapes.svelte';

  /**
   * One piece. `shaded` adds volume for the perspective view: every filled part gets a light
   * from the left and a shadow on the right (gradient `#piece-turned`, ArtDefs.svelte), so the
   * silhouettes read as turned wood or stone. The drawings themselves do not change.
   */
  let { type, color, shaded = false }: { type: PieceType; color: Color; shaded?: boolean } = $props();
</script>

<svg class="piece-art side-{color}" viewBox="0 0 100 120" aria-hidden="true">
  <Shapes shapes={PIECE_SHAPES[type]} clip="art-{type}" turned={shaded} />
</svg>
