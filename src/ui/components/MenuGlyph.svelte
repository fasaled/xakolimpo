<script lang="ts">
  import Piece from './Piece.svelte';

  /**
   * The chess glyphs of the main menu, drawn with the game's own pieces in the current style:
   * a knight to play the bot, two kings face to face for two players, a pawn stepping forward to
   * continue and a corner of the board for past games.
   */
  let { kind, light = false }: { kind: 'bot' | 'two' | 'continue' | 'games'; light?: boolean } = $props();
</script>

<span class="glyph {kind}" aria-hidden="true">
  {#if kind === 'bot'}
    <span class="p solo"><Piece type="n" color={light ? 'w' : 'b'} /></span>
  {:else if kind === 'continue'}
    <span class="p solo"><Piece type="p" color="w" /></span>
  {:else if kind === 'two'}
    <span class="p left"><Piece type="k" color="w" /></span>
    <span class="p right"><Piece type="k" color="b" /></span>
  {:else}
    <span class="corner">
      <span class="sq light"></span><span class="sq dark"></span>
      <span class="sq dark"></span><span class="sq light"></span>
    </span>
    <span class="p on-board"><Piece type="r" color="w" /></span>
  {/if}
</span>

<style>
  .glyph {
    position: relative;
    flex: none;
    display: grid;
    place-items: center;
    inline-size: 40px;
    block-size: 40px;
  }

  .p {
    position: absolute;
    inline-size: 30px;
    block-size: 36px;
    /* Released, the piece comes down onto its square with a small bounce. */
    transition:
      translate 280ms cubic-bezier(0.3, 1.7, 0.5, 1),
      filter 280ms;
  }

  /* Pressed, the piece is picked up, as a hand lifts it to play. */
  :global(.btn:active:not(:disabled)) .p {
    translate: 0 -5px;
    filter: drop-shadow(0 5px 2px rgb(0 0 0 / 0.2));
    transition-duration: 70ms;
  }

  /* Two kings: the second follows a beat later. */
  :global(.btn:active:not(:disabled)) .right {
    transition-delay: 30ms;
  }

  @media (prefers-reduced-motion: reduce) {
    .p,
    :global(.btn:active:not(:disabled)) .p {
      translate: none;
      transition: none;
    }
  }

  .solo {
    inset: 2px auto auto 5px;
  }

  .left {
    inset: 4px auto auto -1px;
    inline-size: 26px;
    block-size: 31px;
  }

  .right {
    inset: 4px auto auto 15px;
    inline-size: 26px;
    block-size: 31px;
  }

  /* A corner of the board with a rook standing on it. */
  .corner {
    display: grid;
    grid-template: 1fr 1fr / 1fr 1fr;
    inline-size: 30px;
    block-size: 30px;
    margin: 6px 0 0 -6px;
    border-radius: 5px;
    overflow: hidden;
    box-shadow: 0 0 0 1px var(--frame-line);
  }

  .on-board {
    inset: 0 auto auto 14px;
    inline-size: 24px;
    block-size: 29px;
  }

  .light {
    background: var(--sq-light);
  }

  .dark {
    background: var(--sq-dark);
  }
</style>
