<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import { emptySetup, possibleCastling, setupProblems, startSetup, type Setup } from '../../core/position';
  import type { Color, PieceType, Square } from '../../core/types';
  import EditorBoard from '../components/EditorBoard.svelte';
  import Icon from '../components/Icon.svelte';
  import Piece from '../components/Piece.svelte';
  import SideChoice from '../components/SideChoice.svelte';

  /**
   * The free board (PLAN.md §7 ter): set up any position, from a book say, and play it. Pick a
   * piece and tap squares to put it there (tap again to take it off); drag pieces around, or off
   * the board to remove them.
   */
  let { controller: c }: { controller: AppController } = $props();

  type Tool = 'pointer' | 'eraser' | `${Color}${PieceType}`;
  const TYPES: PieceType[] = ['k', 'q', 'r', 'b', 'n', 'p'];

  let tool = $state<Tool>('pointer');
  /** With the pointer: the piece picked up by a tap, to put down on the next square tapped. */
  let selected = $state<Square | null>(null);

  const setup = $derived(c.editor);
  const possible = $derived(possibleCastling(setup.board));
  const problem = $derived(setupProblems(setup)[0] ?? null);

  function update(patch: Partial<Setup>) {
    c.setEditor({ ...setup, ...patch });
  }

  function put(square: Square, piece: Setup['board'][Square] | null) {
    const board = { ...setup.board };
    if (piece) board[square] = piece;
    else delete board[square];
    update({ board });
  }

  function choose(next: Tool) {
    tool = next;
    selected = null;
  }

  function tap(square: Square) {
    const here = setup.board[square];
    if (tool === 'eraser') {
      if (here) put(square, null);
      return;
    }
    if (tool === 'pointer') {
      if (selected && selected !== square) {
        move(selected, square);
        selected = null;
      } else selected = here && selected !== square ? square : null;
      return;
    }
    const color = tool[0] as Color;
    const type = tool[1] as PieceType;
    // The same piece again takes it off: a tap undoes a slip of the finger.
    put(square, here?.color === color && here.type === type ? null : { type, color });
  }

  function move(from: Square, to: Square | null) {
    const piece = setup.board[from];
    if (!piece) return;
    const board = { ...setup.board };
    delete board[from];
    if (to) board[to] = piece;
    update({ board });
  }

  function label(square: Square): string {
    const piece = setup.board[square];
    if (!piece) return c.t('game.emptySquare', { square });
    const name = c.t(`piece.${piece.type}`);
    return c.t('game.square', { square, piece: c.t(`pieceOf.${piece.color}`, { piece: name }) });
  }

  const toolHint = $derived(
    tool === 'pointer'
      ? 'editor.hint.pointer'
      : tool === 'eraser'
        ? 'editor.hint.eraser'
        : 'editor.hint.piece',
  );

  /** "White: short and long · Black: no castling", and the en passant square if any. */
  const rights = $derived.by(() => {
    const side = (short: boolean, long: boolean) =>
      c.t(
        short && long
          ? 'editor.castleBoth'
          : short
            ? 'editor.castleShort'
            : long
              ? 'editor.castleLong'
              : 'editor.castleNone',
      );
    const on = (k: 'K' | 'Q' | 'k' | 'q') => setup.castling[k] && possible[k];
    const text = c.t('editor.rightsSummary', { w: side(on('K'), on('Q')), b: side(on('k'), on('q')) });
    return setup.enPassant ? `${text} · ${c.t('editor.epAt', { square: setup.enPassant })}` : text;
  });

  const problemText = $derived.by(() => {
    if (!problem) return '';
    return 'color' in problem
      ? c.t(`editor.problem.${problem.code}.${problem.color}`)
      : c.t(`editor.problem.${problem.code}`);
  });
</script>

<main class="editor">
  <header class="bar">
    <button class="icon-button bare" aria-label={c.t('setup.back')} onclick={() => c.goToMenu()}>
      <Icon name="back" />
    </button>
    <h1>{c.t('editor.title')}</h1>
    <button
      class="icon-button bare"
      aria-label={c.t('editor.flip')}
      onclick={() => (c.editorFlipped = !c.editorFlipped)}
    >
      <Icon name="flip" />
    </button>
    <button class="icon-button bare" aria-label={c.t('fen.title')} onclick={() => c.openDialog('fen', 'w')}>
      <Icon name="clipboard" />
    </button>
  </header>

  <div class="board-box">
    <EditorBoard
      board={setup.board}
      flipped={c.editorFlipped}
      {selected}
      {label}
      boardLabel={c.t('game.boardLabel')}
      ontap={tap}
      ondrop={move}
    />
  </div>

  <fieldset class="palette">
    <legend class="visually-hidden">{c.t('editor.tools')}</legend>
    {#each ['w', 'b'] as const as color (color)}
      {#each TYPES as type (type)}
        {@const id = `${color}${type}` as Tool}
        <label class="tool" class:selected={tool === id}>
          <input type="radio" name="tool" checked={tool === id} onchange={() => choose(id)} />
          <span class="visually-hidden">{c.t(`pieceOf.${color}`, { piece: c.t(`piece.${type}`) })}</span>
          <span class="art"><Piece {type} {color} /></span>
        </label>
      {/each}
      {@const extra = color === 'w' ? 'pointer' : 'eraser'}
      <label class="tool icon" class:selected={tool === extra}>
        <input type="radio" name="tool" checked={tool === extra} onchange={() => choose(extra)} />
        <span class="visually-hidden">{c.t(`editor.${extra}`)}</span>
        <Icon name={extra} />
      </label>
    {/each}
  </fieldset>
  <p class="tool-hint">{c.t(toolHint)}</p>

  <div class="scroll">
    <SideChoice
      legend={c.t('editor.toMove')}
      name="turn"
      options={[
        { value: 'w', label: c.t('color.w'), king: 'w' },
        { value: 'b', label: c.t('color.b'), king: 'b' },
      ]}
      value={setup.turn}
      onchange={(turn) => update({ turn: turn as Color })}
    />
    <button class="btn rights" onclick={() => c.openDialog('editorRights', 'w')}>
      <span>{c.t('editor.rights')}<small>{rights}</small></span>
      <Icon name="next" size={20} />
    </button>
    <div class="pair">
      <button class="btn center" onclick={() => c.setEditor(startSetup())}>
        <Icon name="restart" /><span>{c.t('editor.start')}</span>
      </button>
      <button
        class="btn center"
        onclick={() =>
          c.setEditor({
            ...emptySetup(),
            turn: setup.turn,
            castling: { K: true, Q: true, k: true, q: true },
          })}
      >
        <Icon name="trash" /><span>{c.t('editor.clear')}</span>
      </button>
    </div>
  </div>

  <footer class="footer">
    {#if problem}
      <p class="problem" role="status"><Icon name="info" size={20} />{problemText}</p>
    {/if}
    <button
      class="btn primary center"
      disabled={problem !== null}
      onclick={() => c.openDialog('editorPlay', 'w')}
    >
      <Icon name="play" /><span>{c.t('editor.play')}</span>
    </button>
  </footer>
</main>

<style>
  .editor {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    inline-size: min(100%, 32rem);
    margin-inline: auto;
    padding: calc(var(--safe-top) + 8px) calc(var(--safe-right) + 16px) calc(var(--safe-bottom) + 16px)
      calc(var(--safe-left) + 16px);
  }

  .editor > :global(*) {
    flex: none;
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-inline: -8px;
  }

  .bar h1 {
    flex: 1;
    font-size: 1.4rem;
  }

  /* As large as it can be while the palette and the play button stay in view. */
  .board-box {
    inline-size: min(100%, max(15rem, 100dvh - 32rem - var(--safe-top) - var(--safe-bottom)));
    margin-inline: auto;
  }

  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-inline-size: 0;
  }

  /* The pieces to place, white above black, with the pointer and the eraser at the end. */
  .palette {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 4px;
    padding: 6px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--lift);
  }

  .tool {
    position: relative;
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    max-block-size: 52px;
    border-radius: 9px;
    border: 1px solid transparent;
    cursor: pointer;
  }

  .tool .art {
    inline-size: 78%;
    block-size: 88%;
  }

  .tool.icon {
    color: var(--muted);
    background: var(--surface-2);
    border-color: var(--line);
  }

  .tool.selected {
    background: var(--primary-soft);
    border-color: var(--primary);
    box-shadow: inset 0 0 0 1px var(--primary);
    color: var(--primary);
  }

  .tool:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: 1px;
  }

  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .tool-hint {
    margin-block-start: -4px;
    color: var(--muted);
    font-size: 0.88rem;
    text-align: center;
  }

  .scroll {
    flex: 1 1 0;
    min-block-size: 0;
    display: grid;
    align-content: start;
    gap: 14px;
    overflow-y: auto;
    overscroll-behavior: contain;
    touch-action: pan-y;
    /* Room for the focus rings at the edges. */
    padding: 4px;
    margin: -4px;
    /* Fade the bottom edge only while there is more below. The scroll
       timeline is inactive when nothing overflows, and browsers without
       scroll timelines keep the initial 0px: no fade either way. */
    mask-image: linear-gradient(to bottom, #000 calc(100% - var(--fade)), transparent);
    animation: scroll-fade linear both;
    animation-timeline: scroll(self);
  }

  @property --fade {
    syntax: '<length>';
    inherits: false;
    initial-value: 0px;
  }

  @keyframes scroll-fade {
    from {
      --fade: 28px;
    }
    95% {
      --fade: 28px;
    }
    to {
      --fade: 0px;
    }
  }

  .rights {
    justify-content: space-between;
    min-block-size: 52px;
  }

  .rights :global(.icon) {
    flex: none;
    color: var(--muted);
  }

  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .pair .btn {
    min-block-size: 48px;
    gap: 8px;
    padding-inline: 10px;
    font-size: 0.98rem;
  }

  .footer {
    display: grid;
    gap: 10px;
  }

  .problem {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--danger);
    font-weight: 700;
    line-height: 1.3;
  }

  .problem :global(.icon) {
    flex: none;
  }
</style>
