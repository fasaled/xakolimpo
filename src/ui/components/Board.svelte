<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import type { Color, Square } from '../../core/types';
  import CaptureBurst from './CaptureBurst.svelte';
  import Piece from './Piece.svelte';

  let { controller: c }: { controller: AppController } = $props();

  const FILES = 'abcdefgh';
  /** Square size a dragged piece is lifted by, so the finger does not hide it. */
  const LIFT = 0.7;
  /** Pointer travel (px) before a press becomes a drag. */
  const DRAG_START = 6;

  const flipped = $derived(c.bottomColor === 'b');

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

  const occupant = $derived(new Map(c.pieces.map((p) => [p.square, p])));
  const targets = $derived(new Map(c.highlights.targets.map((t) => [t.square, t.capture])));

  /** In table mode the top player's pieces face them. */
  const turned = (color: Color) => c.tableMode && color === 'b';

  let boardEl: HTMLDivElement;
  let press: { square: Square; x: number; y: number; draggable: boolean; wasSelected: boolean } | null = null;
  /** The piece under the finger: position in squares from the board's top-left corner. */
  let drag = $state<{ id: number; from: Square; x: number; y: number; over: Square | null } | null>(null);

  function local(e: PointerEvent): { x: number; y: number } {
    const r = boardEl.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 8, y: ((e.clientY - r.top) / r.height) * 8 };
  }

  function squareAt(x: number, y: number): Square | null {
    const col = Math.floor(x);
    const row = Math.floor(y);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return squares[row * 8 + col]?.square ?? null;
  }

  function onpointerdown(e: PointerEvent) {
    if (e.button !== 0 || press) return;
    const p = local(e);
    const square = squareAt(p.x, p.y);
    if (!square) return;
    const wasSelected = c.highlights.selected === square;
    const draggable = c.beginDrag(square);
    press = { square, x: e.clientX, y: e.clientY, draggable, wasSelected };
    if (draggable) boardEl.setPointerCapture(e.pointerId);
  }

  function onpointermove(e: PointerEvent) {
    if (!press?.draggable) return;
    if (!drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_START) return;
    const piece = occupant.get(press.square);
    if (!piece) return;
    const p = local(e);
    const lift = turned(piece.color) ? LIFT : -LIFT;
    drag = { id: piece.id, from: press.square, x: p.x, y: p.y + lift, over: squareAt(p.x, p.y + lift) };
  }

  function onpointerup(e: PointerEvent) {
    if (!press) return;
    const start = press;
    press = null;
    if (drag) {
      const to = drag.over;
      drag = null;
      c.drop(start.square, to);
      return;
    }
    const p = local(e);
    const square = squareAt(p.x, p.y);
    if (square !== start.square) return;
    // A press on a piece already selected it; a second tap on it deselects.
    if (!start.draggable || start.wasSelected) c.tapSquare(square);
  }

  function onpointercancel() {
    press = null;
    drag = null;
  }

  function label(square: Square): string {
    const piece = occupant.get(square);
    if (!piece) return c.t('game.emptySquare', { square });
    const name = c.t(`piece.${piece.type}`);
    return c.t('game.square', { square, piece: c.t(`pieceOf.${piece.color}`, { piece: name }) });
  }
</script>

<div class="frame">
  <div
    class="board"
    role="group"
    aria-label={c.t('game.boardLabel')}
    bind:this={boardEl}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    {onpointercancel}
    style:--move="{c.snap ? 0 : c.moveMs}ms"
  >
    {#each squares as s (s.square)}
      <button
        class="square"
        class:dark={s.dark}
        class:last={c.highlights.lastMove?.from === s.square || c.highlights.lastMove?.to === s.square}
        class:selected={c.highlights.selected === s.square}
        class:target={targets.has(s.square)}
        class:capture={targets.get(s.square) === true}
        class:check={c.highlights.check === s.square}
        class:over={drag?.over === s.square && drag.over !== drag.from}
        data-square={s.square}
        aria-label={label(s.square)}
        onclick={(e) => {
          // Pointer input is handled on the board; this is for the keyboard.
          if (e.detail === 0) c.tapSquare(s.square);
        }}
      >
        {#if c.highlights.hint?.to === s.square}<span class="hint-ring"></span>{/if}
      </button>
    {/each}

    <!-- Coordinates are drawn for sight, outside the buttons: each square's name already says them. -->
    {#each squares as s (s.square)}
      {#if s.col === 0 || s.row === 7}
        <div class="coords" class:dark={s.dark} style:--col={s.col} style:--row={s.row} aria-hidden="true">
          {#if s.col === 0}<span class="rank">{s.square[1]}</span>{/if}
          {#if s.row === 7}<span class="file">{s.square[0]}</span>{/if}
        </div>
      {/if}
    {/each}

    {#each c.pieces as p (p.id)}
      {@const at = cell(p.square)}
      {@const dragged = drag?.id === p.id}
      {@const fx = dragged ? undefined : c.pieceFx[p.id]}
      <div
        class="piece {fx ?? ''}"
        class:dragged
        class:turned={turned(p.color)}
        style:--col={dragged && drag ? drag.x - 0.5 : at.col}
        style:--row={dragged && drag ? drag.y - 0.5 : at.row}
      >
        <Piece type={p.type} color={p.color} />
      </div>
    {/each}

    {#each c.effects as effect (effect.id)}
      <CaptureBurst
        {effect}
        cell={cell(effect.square)}
        turned={turned(effect.color)}
        onend={() => c.endEffect(effect.id)}
      />
    {/each}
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

  .square.last::after,
  .square.selected::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--last);
  }

  .square.selected::after {
    box-shadow: inset 0 0 0 3px var(--gold);
  }

  .square.check {
    background-image: radial-gradient(circle, rgb(214 60 48 / 0.85) 0 30%, rgb(214 60 48 / 0) 72%);
    background-position: center;
    background-repeat: no-repeat;
    background-size: 100%;
  }

  /* The threat throbs twice when check is given, then stays still. */
  @media (prefers-reduced-motion: no-preference) {
    .square.check {
      animation: check-pulse 0.55s ease-out 2;
    }
  }

  @keyframes check-pulse {
    0% {
      background-size: 45%;
    }
    55% {
      background-size: 135%;
    }
    100% {
      background-size: 100%;
    }
  }

  .square.target::before {
    content: '';
    position: absolute;
    inset: 36%;
    border-radius: 50%;
    background: var(--target);
    opacity: 0.55;
    z-index: 2;
  }

  /* A capture target: a ring around the piece instead of a dot over it. */
  .square.capture::before {
    inset: 4%;
    background: none;
    border: 4px solid var(--target);
  }

  .square.over::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--last);
    box-shadow: inset 0 0 0 3px var(--target);
  }

  /* The hint's target: a gold ring that breathes a few times. */
  .hint-ring {
    position: absolute;
    inset: 5%;
    border-radius: 50%;
    border: 3px dashed var(--gold);
    z-index: 2;
    pointer-events: none;
  }

  @media (prefers-reduced-motion: no-preference) {
    .hint-ring {
      animation: hint-breathe 0.9s ease-in-out 4 alternate;
    }
  }

  @keyframes hint-breathe {
    to {
      scale: 0.82;
    }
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
    pointer-events: none;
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
    transition: transform var(--move) cubic-bezier(0.3, 0.7, 0.3, 1);
  }

  .piece.dragged {
    z-index: 4;
    transition: none;
  }

  .piece.dragged :global(svg) {
    scale: 1.18;
    filter: drop-shadow(0 6px 4px rgb(0 0 0 / 0.25));
  }

  .piece.turned :global(svg) {
    rotate: 180deg;
  }

  /* Sliding: the piece rises and settles; a knight jumps. Lasts as long as the slide. */
  .piece.lift,
  .piece.hop {
    z-index: 4;
  }

  .piece.lift :global(svg) {
    animation: lift var(--move) ease-in-out;
  }

  .piece.hop :global(svg) {
    animation: hop var(--move) ease-in-out;
  }

  @keyframes lift {
    50% {
      scale: 1.12;
      filter: drop-shadow(0 5px 3px rgb(0 0 0 / 0.22));
    }
  }

  @keyframes hop {
    50% {
      scale: 1.26;
      translate: 0 -14%;
      filter: drop-shadow(0 12px 5px rgb(0 0 0 / 0.2));
    }
  }

  /* Promotion: the new piece pops out of a golden ring. 600 ms, as PROMOTE_MS. */
  .piece.promote::after {
    content: '';
    position: absolute;
    inset: 6%;
    border-radius: 50%;
    border: 3px solid var(--gold);
    opacity: 0;
    animation: crown-ring 600ms ease-out;
  }

  .piece.promote :global(svg) {
    animation: crown 600ms cubic-bezier(0.3, 1.6, 0.5, 1);
  }

  @keyframes crown {
    0% {
      scale: 0.55;
      filter: brightness(1.8);
    }
    100% {
      scale: 1;
      filter: none;
    }
  }

  @keyframes crown-ring {
    0% {
      scale: 0.4;
      opacity: 0.95;
    }
    100% {
      scale: 1.55;
      opacity: 0;
    }
  }

  /* The end: the beaten king topples over and the winner's shines. */
  .piece :global(svg) {
    transition:
      rotate 0.7s cubic-bezier(0.55, 0, 0.8, 1.25),
      translate 0.7s ease-in,
      filter 0.7s;
  }

  .piece.fallen :global(svg) {
    rotate: 78deg;
    translate: 8% 14%;
    filter: grayscale(0.55) brightness(0.92);
  }

  .piece.turned.fallen :global(svg) {
    rotate: 258deg;
    translate: -8% -14%;
  }

  .piece.victor :global(svg) {
    filter: drop-shadow(0 0 0.9cqw var(--gold)) drop-shadow(0 0 0.3cqw var(--gold));
  }

  @media (prefers-reduced-motion: reduce) {
    .piece :global(svg) {
      transition: none;
    }

    .piece.promote :global(svg),
    .piece.promote::after {
      animation: none;
    }
  }
</style>
