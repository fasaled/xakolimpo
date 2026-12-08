<script lang="ts">
  import { onMount } from 'svelte';
  import type { CaptureEffect } from '../../app/controller.svelte';
  import { SHARDS } from '../pieces';
  import Piece from './Piece.svelte';

  let {
    effect,
    cell,
    turned,
    onend,
  }: { effect: CaptureEffect; cell: { col: number; row: number }; turned: boolean; onend: () => void } =
    $props();

  /** Longest shard flight, in ms; keep in step with the CSS below. */
  const DURATION = 700;

  // A timer rather than animationend: it also fires when the tab is hidden.
  onMount(() => {
    const timer = setTimeout(onend, effect.delay + DURATION + 50);
    return () => clearTimeout(timer);
  });
</script>

<div
  class="burst"
  class:turned
  style:--col={cell.col}
  style:--row={cell.row}
  style:--delay="{effect.delay}ms"
>
  <span class="ring"></span>
  {#each SHARDS as s, i (i)}
    <span
      class="shard"
      style:clip-path={s.clip}
      style:--dx="{s.dx}%"
      style:--dy="{s.dy}%"
      style:--rot="{s.rot}deg"
    >
      <Piece type={effect.type} color={effect.color} />
    </span>
  {/each}
</div>

<style>
  .burst {
    position: absolute;
    inset: 0 auto auto 0;
    inline-size: 12.5%;
    block-size: 12.5%;
    pointer-events: none;
    z-index: 2;
    transform: translate(calc(var(--col) * 100%), calc(var(--row) * 100%));
  }

  .shard {
    position: absolute;
    inset: 0;
    padding: 0.4cqw 0.75cqw 0.5cqw;
    animation: shatter 700ms cubic-bezier(0.25, 0.6, 0.5, 1) var(--delay) both;
  }

  .turned .shard :global(svg) {
    rotate: 180deg;
  }

  .ring {
    position: absolute;
    inset: 8%;
    border-radius: 50%;
    border: 3px solid var(--gold);
    opacity: 0;
    animation: ring 450ms ease-out var(--delay) both;
  }

  @keyframes shatter {
    0% {
      transform: none;
      opacity: 1;
    }
    12% {
      transform: scale(1.06);
      opacity: 1;
    }
    100% {
      transform: translate(var(--dx), calc(var(--dy) + 55%)) rotate(var(--rot)) scale(0.7);
      opacity: 0;
    }
  }

  @keyframes ring {
    0% {
      transform: scale(0.3);
      opacity: 0.9;
    }
    100% {
      transform: scale(1.5);
      opacity: 0;
    }
  }

  /* Reduced motion: the piece just fades where it stood. */
  @media (prefers-reduced-motion: reduce) {
    .shard {
      animation-name: fade;
      animation-duration: 250ms;
    }

    .ring {
      display: none;
    }
  }

  @keyframes fade {
    to {
      opacity: 0;
    }
  }
</style>
