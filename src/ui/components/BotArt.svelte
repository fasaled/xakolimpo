<script lang="ts">
  import type { LevelId } from '../../core/levels';
  import type { Color } from '../../core/types';
  import { BOT_SHAPES } from '../bots';

  /** The portrait of a rung of the bot's ladder, coloured like a piece of the style: white on the
   * ladder, the bot's own side in a game. */
  let { level, color = 'w' }: { level: LevelId; color?: Color } = $props();
</script>

<svg class="piece-art side-{color}" viewBox="0 9 100 111" aria-hidden="true">
  {#each BOT_SHAPES[level] as [role, d], i (i)}
    <path class={role} {d} />
  {/each}
</svg>
