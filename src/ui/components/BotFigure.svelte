<script lang="ts">
  import type { BotReaction } from '../../app/reaction';
  import type { LevelId } from '../../core/levels';
  import { BOT_SHAPES } from '../bots';

  /**
   * The bot of the ladder standing across the table, behind its pieces (PLAN.md, v1.4): the figure
   * of the levels screen, coloured as there. It takes the player's moves: it flinches when it loses a
   * piece, starts back at a check and slumps when mated. Decorative: the moves are announced elsewhere.
   */
  let { level, mood }: { level: LevelId; mood: { kind: BotReaction; id: number } | null } = $props();
</script>

<!-- Keyed on the reaction, so the same gesture twice in a row plays twice. -->
{#key mood?.id ?? 0}
  <div class="figure bot-react {mood?.kind ?? ''}" aria-hidden="true">
    <svg class="piece-art side-w" viewBox="0 0 100 120">
      {#each BOT_SHAPES[level] as [role, d], i (i)}
        <path class={role} {d} />
      {/each}
    </svg>
  </div>
{/key}

<style>
  .figure {
    position: absolute;
    inset: 0;
    transform-origin: 50% 100%;
  }

  svg {
    overflow: visible;
  }
</style>
