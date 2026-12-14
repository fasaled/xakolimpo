<script lang="ts">
  // What every piece and every bot's figure on the page shares, defined once: the clip path of each
  // of their volumes (Shapes.svelte) and the light of the perspective view.
  import { LEVELS } from '../../core/levels';
  import type { PieceType } from '../../core/types';
  import { BOT_SHAPES } from '../bots';
  import { PIECE_SHAPES, isVolume, type Shape } from '../pieces';

  const clips = (id: string, shapes: readonly Shape[]) =>
    shapes.flatMap(([role, d], i) => (isVolume(role) ? [{ id: `${id}-${i}`, d }] : []));

  const CLIPS = [
    ...(Object.keys(PIECE_SHAPES) as PieceType[]).flatMap((type) => clips(`art-${type}`, PIECE_SHAPES[type])),
    ...LEVELS.flatMap(({ id }) => clips(`art-bot-${id}`, BOT_SHAPES[id])),
  ];
</script>

<svg class="defs" aria-hidden="true">
  <defs>
    {#each CLIPS as c (c.id)}
      <clipPath id={c.id}><path d={c.d} /></clipPath>
    {/each}
    <!-- From the left, as on a turned cylinder. -->
    <linearGradient id="piece-turned" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity="0.42" />
      <stop offset="0.3" stop-color="#fff" stop-opacity="0.12" />
      <stop offset="0.55" stop-color="#fff" stop-opacity="0" />
      <stop offset="0.82" stop-color="#000" stop-opacity="0.1" />
      <stop offset="1" stop-color="#000" stop-opacity="0.24" />
    </linearGradient>
  </defs>
</svg>

<style>
  /* Not `display: none`, which would switch off what it defines. */
  .defs {
    position: absolute;
    inline-size: 0;
    block-size: 0;
    overflow: hidden;
  }
</style>
