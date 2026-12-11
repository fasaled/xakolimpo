<script lang="ts">
  import type { BotReaction } from '../../app/reaction';
  import type { LevelId } from '../../core/levels';
  import { BOT_DROPS, BOT_SHAPES } from '../bots';

  /**
   * The bot of the ladder standing across the table, behind its pieces (PLAN.md, v1.4): the figure
   * of the levels screen, coloured as there. It takes the player's moves: it flinches when it loses a
   * piece, starts back at a check and, when mated, jumps with fright, trembles, lets fall what it
   * holds (BOT_DROPS, v1.5) and slumps. Decorative: the moves are announced elsewhere.
   */
  let {
    level,
    mood,
    ondrop,
  }: {
    level: LevelId;
    mood: { kind: BotReaction; id: number } | null;
    /** Called as the fallen thing starts to fall, for its sound. */
    ondrop?: () => void;
  } = $props();

  const shapes = $derived(BOT_SHAPES[level]);
  const drop = $derived(BOT_DROPS[level]);
  const defeated = $derived(mood?.kind === 'defeat');
  let sounded = -1;

  /** The fall starts (after the fright): its sound, once per defeat. */
  function started(e: AnimationEvent): void {
    if (!mood || (e.animationName !== 'bot-drop' && e.animationName !== 'bot-drop-front')) return;
    if (sounded === mood.id) return;
    sounded = mood.id;
    ondrop?.();
  }
</script>

<!-- Keyed on the reaction, so the same gesture twice in a row plays twice. -->
{#key mood?.id ?? 0}
  <div class="figure scene bot-react {mood?.kind ?? ''}" aria-hidden="true" onanimationstart={started}>
    <svg
      class="piece-art side-w"
      viewBox="0 0 100 120"
      style:--drop-ox="{drop.origin[0]}px"
      style:--drop-oy="{drop.origin[1]}px"
      style:--drop-x="{drop.to.x ?? 0}px"
      style:--drop-y="{drop.to.y ?? 0}px"
      style:--drop-rot="{drop.to.rot ?? 0}deg"
      style:--drop-sx={drop.to.sx ?? 1}
      style:--drop-sy={drop.to.sy ?? 1}
      style:--drop-opacity={drop.to.opacity ?? 1}
    >
      {#each shapes as [role, d], i (i)}
        {#if drop.parts.includes(i)}
          <path class="{role} {drop.front ? 'drop-hide' : 'drop'}" {d} />
        {:else}
          <path class={role} {d} />
        {/if}
      {/each}
      {#if drop.front && defeated}
        <!-- Drawn again over the rest of the figure while it falls. -->
        {#each drop.parts as i (i)}
          <path class="{shapes[i]![0]} drop front" d={shapes[i]![1]} />
        {/each}
      {/if}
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
