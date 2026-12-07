<script lang="ts">
  import type { Color, PieceType } from '../../core/types';
  import { PIECE_PIXELS, pixelPath } from '../pixels';

  let { type, color, size = 24 }: { type: PieceType; color: Color; size?: number } = $props();
  const d = $derived(pixelPath(PIECE_PIXELS[type]));
  const fill = $derived(color === 'w' ? '#F5F7FF' : '#3A2A6B');
  const outline = $derived(color === 'w' ? '#3A2A6B' : '#2EE6C5');
</script>

<svg width={size} height={size} viewBox="-1 -1 14 14" aria-hidden="true" shape-rendering="crispEdges">
  <!-- A one-pixel outline: the glyph drawn four times, offset, under the fill. -->
  <g fill={outline}>
    <path {d} transform="translate(-1 0)" />
    <path {d} transform="translate(1 0)" />
    <path {d} transform="translate(0 -1)" />
    <path {d} transform="translate(0 1)" />
  </g>
  <path {d} {fill} />
</svg>
