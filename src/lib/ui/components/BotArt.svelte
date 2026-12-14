<script lang="ts">
  import type { LevelId } from '../../core/levels';
  import type { Color } from '../../core/types';
  import { BOT_SHAPES } from '../bots';
  import Shapes from './Shapes.svelte';

  /** The portrait of a rung of the bot's ladder, coloured like a piece of the style. Framed as a
   * portrait: the head and shoulders, the tile's edge cutting the figure below its collar. */
  let { level, color = 'w' }: { level: LevelId; color?: Color } = $props();
</script>

<svg class="piece-art bot-art side-{color}" viewBox="10 8 80 80" aria-hidden="true">
  <Shapes shapes={BOT_SHAPES[level]} clip="art-bot-{level}" />
</svg>

<style>
  /* Fills its tile edge to edge, its corners rounded with the tile's (set by the tile). */
  .bot-art {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    border-radius: var(--bot-art-radius, 0);
    /* The pieces may spill out of their box (styles.css); a portrait is cut by its frame. */
    overflow: hidden;
  }
</style>
