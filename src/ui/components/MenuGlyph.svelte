<script lang="ts">
  import Piece from './Piece.svelte';

  /**
   * The chess glyphs of the main menu, drawn with the game's own pieces in the current style:
   * a knight to play the bot, two kings face to face for two players, a pawn stepping forward to
   * continue, a corner of the board for past games, and a few pieces set out on a patch of board
   * for the free board.
   */
  let { kind, light = false }: { kind: 'bot' | 'two' | 'continue' | 'games' | 'editor'; light?: boolean } =
    $props();
</script>

<span class="glyph {kind}" aria-hidden="true">
  {#if kind === 'bot'}
    <span class="p solo"><Piece type="n" color={light ? 'w' : 'b'} /></span>
  {:else if kind === 'continue'}
    <span class="p solo"><Piece type="p" color="w" /></span>
  {:else if kind === 'two'}
    <span class="p left"><Piece type="k" color="w" /></span>
    <span class="p right"><Piece type="k" color="b" /></span>
  {:else if kind === 'editor'}
    <span class="patch">
      {#each [0, 1, 2, 3, 4, 5, 6, 7, 8] as i (i)}<span class="sq {i % 2 ? 'dark' : 'light'}"></span>{/each}
    </span>
    <span class="p set-king"><Piece type="k" color="b" /></span>
    <span class="p set-pawn"><Piece type="p" color="w" /></span>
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

  /* Pottery's white pieces are terracotta, like its filled button: a lone piece there would melt
     into the glaze, so it turns black-figure instead. Pieces standing on squares keep their side. */
  :global(:root[data-style='pottery'] .btn.primary) .solo :global(.piece-art.side-w) {
    --fill: var(--b-fill);
    --stroke: var(--b-line);
    --detail: var(--b-detail);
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

  /* A patch of board with a king and a pawn set out on it, as when setting up a position. */
  .patch {
    display: grid;
    grid-template: repeat(3, 1fr) / repeat(3, 1fr);
    inline-size: 33px;
    block-size: 33px;
    margin-block-start: 4px;
    border-radius: 5px;
    overflow: hidden;
    box-shadow: 0 0 0 1px var(--frame-line);
  }

  .set-king {
    inset: -3px auto auto 18px;
    inline-size: 19px;
    block-size: 23px;
  }

  .set-pawn {
    inset: 18px auto auto 1px;
    inline-size: 17px;
    block-size: 21px;
  }

  /* The king is set down a beat after the pawn. */
  :global(.btn:active:not(:disabled)) .set-king {
    transition-delay: 30ms;
  }

  .light {
    background: var(--sq-light);
  }

  .dark {
    background: var(--sq-dark);
  }
</style>
