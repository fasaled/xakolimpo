<script lang="ts">
  import type { Color } from '../../core/types';
  import Piece from './Piece.svelte';

  /**
   * The result in pieces: both kings, white on the left; the beaten one lies on the ground as it
   * does on the board, fallen away from the winner. A draw leaves both standing.
   */
  let { winner }: { winner: Color | null } = $props();
</script>

<span class="result" aria-hidden="true">
  {#each ['w', 'b'] as const as color (color)}
    {@const fallen = winner !== null && winner !== color}
    <span class="slot {color}" class:fallen class:won={winner === color}>
      <span class="king"><Piece type="k" {color} /></span>
    </span>
  {/each}
</span>

<style>
  .result {
    display: flex;
    align-items: end;
    gap: 8px;
    block-size: 54px;
  }

  .slot {
    position: relative;
    inline-size: 42px;
    block-size: 50px;
  }

  /* Lying down, a king is wider than tall. */
  .slot.fallen {
    inline-size: 52px;
    block-size: 38px;
  }

  .king {
    position: absolute;
    inset: auto 0 0;
    margin-inline: auto;
    inline-size: 42px;
    block-size: 50px;
  }

  .won .king {
    filter: drop-shadow(0 0 6px color-mix(in srgb, var(--gold) 70%, transparent));
  }

  /* The beaten king topples, once, when the sheet opens, and rests on its side. */
  .fallen .king {
    inset: auto auto -4px 5px;
    rotate: var(--fall);
    filter: grayscale(0.4);
    animation: topple 0.7s 0.15s cubic-bezier(0.55, 0, 0.8, 1.25) both;
  }

  .w {
    --fall: -90deg;
  }

  .b {
    --fall: 90deg;
  }

  @keyframes topple {
    from {
      rotate: 0deg;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .fallen .king {
      animation: none;
    }
  }
</style>
