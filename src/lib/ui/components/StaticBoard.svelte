<script lang="ts">
  import type { MoveClass } from '../../core/review';
  import type { Square } from '../../core/types';
  import Piece from './Piece.svelte';

  /**
   * A board to look at, not to play on: history thumbnails and the review. Pieces keep their ids,
   * so a step forwards slides them like the game board does.
   */
  let {
    pieces,
    flipped = false,
    lastMove = null,
    arrow = null,
    badge = null,
    coords = false,
    moveMs = 0,
  }: {
    pieces: readonly {
      id: number;
      square: Square;
      type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
      color: 'w' | 'b';
    }[];
    flipped?: boolean;
    lastMove?: { from: Square; to: Square } | null;
    /** The engine's move, drawn as an arrow. */
    arrow?: { from: Square; to: Square } | null;
    /** The verdict on the last move, pinned to its square. */
    badge?: { square: Square; cls: MoveClass } | null;
    coords?: boolean;
    moveMs?: number;
  } = $props();

  const uid = $props.id();
  const FILES = 'abcdefgh';
  const SYMBOL: Record<MoveClass, string> = {
    best: '★',
    good: '✓',
    inaccuracy: '?!',
    mistake: '?',
    blunder: '??',
  };

  function cell(square: Square): { col: number; row: number } {
    const file = FILES.indexOf(square.charAt(0));
    const rank = Number(square.charAt(1));
    return flipped ? { col: 7 - file, row: rank - 1 } : { col: file, row: 8 - rank };
  }

  const squares = $derived(
    Array.from({ length: 64 }, (_, i) => {
      const col = i % 8;
      const row = Math.floor(i / 8);
      const file = flipped ? 7 - col : col;
      const rank = flipped ? row + 1 : 8 - row;
      return { square: `${FILES[file]}${rank}` as Square, col, row, dark: (file + rank) % 2 === 0 };
    }),
  );

  const arrowLine = $derived.by(() => {
    if (!arrow) return null;
    const a = cell(arrow.from);
    const b = cell(arrow.to);
    const dx = b.col - a.col;
    const dy = b.row - a.row;
    const len = Math.hypot(dx, dy) || 1;
    // Stop short of the centre so the head sits inside the target square.
    const end = (len - 0.32) / len;
    return { x1: a.col + 0.5, y1: a.row + 0.5, x2: a.col + 0.5 + dx * end, y2: a.row + 0.5 + dy * end };
  });
</script>

<div class="frame" class:small={!coords} aria-hidden="true">
  <div class="board" style:--move="{moveMs}ms">
    {#each squares as s (s.square)}
      <div
        class="square"
        class:dark={s.dark}
        class:last={lastMove?.from === s.square || lastMove?.to === s.square}
      ></div>
    {/each}

    {#if coords}
      {#each squares as s (s.square)}
        {#if s.col === 0 || s.row === 7}
          <div class="coords" class:dark={s.dark} style:--col={s.col} style:--row={s.row}>
            {#if s.col === 0}<span class="rank">{s.square[1]}</span>{/if}
            {#if s.row === 7}<span class="file">{s.square[0]}</span>{/if}
          </div>
        {/if}
      {/each}
    {/if}

    {#each pieces as p (p.id)}
      {@const at = cell(p.square)}
      <div class="piece" style:--col={at.col} style:--row={at.row}>
        <Piece type={p.type} color={p.color} />
      </div>
    {/each}

    {#if arrowLine}
      <svg class="arrow" viewBox="0 0 8 8">
        <defs>
          <marker
            id="{uid}-head"
            viewBox="0 0 10 10"
            refX="5"
            refY="5"
            markerWidth="3"
            markerHeight="3"
            orient="auto"
          >
            <path d="M0 0L10 5L0 10z" />
          </marker>
        </defs>
        <line {...arrowLine} marker-end="url(#{uid}-head)" />
      </svg>
    {/if}

    {#if badge}
      {@const at = cell(badge.square)}
      <div class="badge-cell" style:--col={at.col} style:--row={at.row}>
        <span class="badge {badge.cls}">{SYMBOL[badge.cls]}</span>
      </div>
    {/if}
  </div>
</div>

<style>
  .frame {
    position: relative;
    inline-size: 100%;
    block-size: 100%;
    padding: 3.2%;
    border-radius: 10px;
    background: var(--frame);
    border: 2px solid var(--frame-line);
  }

  .frame.small {
    padding: 0;
    border-width: 1px;
    border-radius: 4px;
    overflow: hidden;
  }

  .board {
    position: relative;
    inline-size: 100%;
    block-size: 100%;
    display: grid;
    grid-template: repeat(8, 1fr) / repeat(8, 1fr);
    container-type: size;
    /* Read-only: any tap belongs to whatever contains the board. */
    pointer-events: none;
  }

  .square {
    position: relative;
    background: var(--sq-light);
  }

  .square.dark {
    background: var(--sq-dark);
  }

  .square.last::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--last);
  }

  .coords,
  .piece,
  .badge-cell {
    position: absolute;
    inset: 0 auto auto 0;
    inline-size: 12.5%;
    block-size: 12.5%;
    transform: translate(calc(var(--col) * 100%), calc(var(--row) * 100%));
  }

  .coords {
    z-index: 2;
  }

  .rank,
  .file {
    position: absolute;
    font-size: clamp(8px, 2.6cqw, 12px);
    font-weight: 700;
    line-height: 1;
    color: var(--sq-dark);
  }

  .dark .rank,
  .dark .file {
    color: var(--sq-light);
  }

  .rank {
    inset: 3px auto auto 3px;
  }

  .file {
    inset: auto 3px 2px auto;
  }

  .piece {
    padding: 0.4cqw 0.75cqw 0.5cqw;
    z-index: 3;
    transition: transform var(--move) cubic-bezier(0.3, 0.7, 0.3, 1);
  }

  .arrow {
    position: absolute;
    inset: 0;
    z-index: 4;
    overflow: visible;
  }

  .arrow line {
    stroke: var(--arrow);
    stroke-width: 0.16;
    stroke-linecap: round;
    opacity: 0.85;
  }

  .arrow path {
    fill: var(--arrow);
  }

  .badge-cell {
    z-index: 5;
  }

  .badge {
    position: absolute;
    inset: -14% -14% auto auto;
    display: grid;
    place-items: center;
    inline-size: 46%;
    aspect-ratio: 1;
    border-radius: 50%;
    border: 2px solid var(--surface);
    font-size: clamp(9px, 3.2cqw, 16px);
    font-weight: 800;
    line-height: 1;
    color: #fff;
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
  }

  .badge.best {
    background: var(--cls-best);
  }

  .badge.good {
    background: var(--cls-good);
  }

  .badge.inaccuracy {
    background: var(--cls-inaccuracy);
  }

  .badge.mistake {
    background: var(--cls-mistake);
  }

  .badge.blunder {
    background: var(--cls-blunder);
  }
</style>
