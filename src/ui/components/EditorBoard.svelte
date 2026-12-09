<script lang="ts">
  import type { Placement } from '../../core/position';
  import type { Square } from '../../core/types';
  import Piece from './Piece.svelte';

  /**
   * The free board: the game board's frame, squares and pieces, flat. A tap is the screen's to
   * decide (place, take off, select or move); a piece dragged lands on another square, or comes
   * off the board when dropped outside it.
   */
  let {
    board,
    flipped = false,
    selected = null,
    label,
    boardLabel,
    ontap,
    ondrop,
  }: {
    board: Placement;
    flipped?: boolean;
    selected?: Square | null;
    label: (square: Square) => string;
    boardLabel: string;
    ontap: (square: Square) => void;
    ondrop: (from: Square, to: Square | null) => void;
  } = $props();

  const FILES = 'abcdefgh';
  /** As on the game board: a piece under a finger is lifted so the finger does not hide it. */
  const LIFT = 0.7;
  const DRAG_START = 6;

  const squares = $derived(
    Array.from({ length: 64 }, (_, i) => {
      const col = i % 8;
      const row = Math.floor(i / 8);
      const file = flipped ? 7 - col : col;
      const rank = flipped ? row + 1 : 8 - row;
      return { square: `${FILES[file]}${rank}` as Square, col, row, dark: (file + rank) % 2 === 0 };
    }),
  );

  function cell(square: Square): { col: number; row: number } {
    const file = FILES.indexOf(square.charAt(0));
    const rank = Number(square.charAt(1));
    return flipped ? { col: 7 - file, row: rank - 1 } : { col: file, row: 8 - rank };
  }

  let boardEl: HTMLDivElement;
  let press: { square: Square; x: number; y: number; touch: boolean } | null = null;
  /** The piece being dragged: where it is (in squares) and the square under it, if any. */
  let drag = $state<{ from: Square; x: number; y: number; over: Square | null } | null>(null);

  function local(e: PointerEvent): { x: number; y: number } {
    const r = boardEl.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 8, y: ((e.clientY - r.top) / r.height) * 8 };
  }

  function squareAt(x: number, y: number): Square | null {
    if (x < 0 || y < 0 || x >= 8 || y >= 8) return null;
    const col = Math.floor(x);
    const row = Math.floor(y);
    const file = flipped ? 7 - col : col;
    const rank = flipped ? row + 1 : 8 - row;
    return `${FILES[file]}${rank}` as Square;
  }

  function onpointerdown(e: PointerEvent) {
    if (e.button !== 0 || press) return;
    const p = local(e);
    const square = squareAt(p.x, p.y);
    if (!square) return;
    press = { square, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' };
    if (board[square]) boardEl.setPointerCapture(e.pointerId);
  }

  function onpointermove(e: PointerEvent) {
    if (!press || !board[press.square]) return;
    if (!drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_START) return;
    const p = local(e);
    const y = p.y - (press.touch ? LIFT : 0);
    drag = { from: press.square, x: p.x, y, over: squareAt(p.x, y) };
  }

  function onpointerup(e: PointerEvent) {
    if (!press) return;
    const start = press;
    press = null;
    if (drag) {
      const { from, over } = drag;
      drag = null;
      if (over !== from) ondrop(from, over);
      return;
    }
    const p = local(e);
    if (squareAt(p.x, p.y) === start.square) ontap(start.square);
  }

  function onpointercancel() {
    press = null;
    drag = null;
  }
</script>

<div class="frame">
  <div
    class="board"
    role="group"
    aria-label={boardLabel}
    bind:this={boardEl}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    {onpointercancel}
  >
    {#each squares as s (s.square)}
      <button
        class="square"
        class:dark={s.dark}
        class:selected={selected === s.square}
        class:over={drag?.over === s.square && drag.over !== drag.from}
        data-square={s.square}
        aria-label={label(s.square)}
        onclick={(e) => {
          // Pointer input is handled on the board; this is for the keyboard.
          if (e.detail === 0) ontap(s.square);
        }}
      ></button>
    {/each}

    {#each squares as s (s.square)}
      {#if s.col === 0 || s.row === 7}
        <div class="coords" class:dark={s.dark} style:--col={s.col} style:--row={s.row} aria-hidden="true">
          {#if s.col === 0}<span class="rank">{s.square[1]}</span>{/if}
          {#if s.row === 7}<span class="file">{s.square[0]}</span>{/if}
        </div>
      {/if}
    {/each}

    {#each squares as s (s.square)}
      {@const piece = board[s.square]}
      {#if piece}
        {@const dragged = drag?.from === s.square}
        {@const at = cell(s.square)}
        <div
          class="piece"
          class:dragged
          class:leaving={dragged && drag?.over === null}
          style:--col={dragged && drag ? drag.x - 0.5 : at.col}
          style:--row={dragged && drag ? drag.y - 0.5 : at.row}
        >
          <Piece type={piece.type} color={piece.color} />
        </div>
      {/if}
    {/each}
  </div>
</div>

<style>
  .frame {
    position: relative;
    inline-size: 100%;
    aspect-ratio: 1;
    padding: 3.2%;
    border-radius: 10px;
    background: var(--frame);
    border: 2px solid var(--frame-line);
  }

  .frame::before {
    content: '';
    position: absolute;
    inset: 1.2%;
    border: 1.5px solid var(--frame-line);
    border-radius: 6px;
    opacity: 0.55;
    pointer-events: none;
  }

  .board {
    position: relative;
    inline-size: 100%;
    block-size: 100%;
    display: grid;
    grid-template: repeat(8, 1fr) / repeat(8, 1fr);
    border: 1px solid var(--frame-line);
    touch-action: none;
    container-type: size;
  }

  .square {
    position: relative;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: var(--sq-light);
    cursor: pointer;
  }

  .square.dark {
    background: var(--sq-dark);
  }

  .square:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
    z-index: 1;
  }

  .square.selected::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--last);
    box-shadow: inset 0 0 0 3px var(--gold);
  }

  .square.over::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--last);
    box-shadow: inset 0 0 0 3px var(--target);
  }

  .coords {
    position: absolute;
    inset: 0 auto auto 0;
    inline-size: 12.5%;
    block-size: 12.5%;
    pointer-events: none;
    z-index: 2;
    transform: translate(calc(var(--col) * 100%), calc(var(--row) * 100%));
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
    position: absolute;
    inset: 0 auto auto 0;
    inline-size: 12.5%;
    block-size: 12.5%;
    padding: 0.4cqw 0.75cqw 0.5cqw;
    pointer-events: none;
    z-index: 3;
    transform: translate(calc(var(--col) * 100%), calc(var(--row) * 100%));
  }

  .piece.dragged {
    z-index: 4;
  }

  .piece.dragged :global(svg) {
    scale: 1.18;
    filter: drop-shadow(0 6px 4px rgb(0 0 0 / 0.25));
  }

  /* Held outside the board: let go and it comes off. */
  .piece.leaving {
    opacity: 0.45;
  }
</style>
