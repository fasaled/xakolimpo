<script lang="ts">
  import { getController } from '#lib/app/context.ts';
  import { formatClock } from '#lib/core/clock.ts';
  import type { Color } from '#lib/core/types.ts';
  import Backdrop from '#lib/ui/components/Backdrop.svelte';
  import Board from '#lib/ui/components/Board.svelte';
  import BotFigure from '#lib/ui/components/BotFigure.svelte';
  import { BOT_DROPS } from '#lib/ui/bots.ts';
  import Icon from '#lib/ui/components/Icon.svelte';
  import PlayerStrip from '#lib/ui/components/PlayerStrip.svelte';
  import { footprint } from '#lib/ui/projection.ts';

  const FOOTPRINT = footprint();

  const c = getController();

  const bottom = $derived<Color>(c.bottomColor);
  const top = $derived<Color>(bottom === 'w' ? 'b' : 'w');

  function nameOf(color: Color): { name: string; detail?: string } {
    if (c.sidesByColor) return { name: c.sideName(color) };
    if (color === c.humanColor) return { name: c.t('game.you'), detail: c.sideName(color) };
    if (c.mode === 'remote') return { name: c.rivalName, detail: c.sideName(color) };
    return { name: c.levelName(c.level), detail: c.t('level.number', { n: c.level }) };
  }

  function statusOf(color: Color): string {
    if (c.view.outcome || c.view.turn !== color) return '';
    if (c.view.inCheck) return c.t('game.check');
    if (c.mode === 'bot' && color !== c.humanColor) return c.t('game.thinking');
    if (c.mode === 'remote' && color !== c.humanColor) return '';
    if (c.hint) return c.t('hint.move', { san: c.hint.san });
    return c.t('game.yourTurn');
  }

  function strip(color: Color) {
    return {
      color,
      ...nameOf(color),
      status: statusOf(color),
      active: !c.view.outcome && c.view.turn === color,
      check: !c.view.outcome && c.view.inCheck && c.view.turn === color,
      captured: c.view.captured[color],
      capturedLabel: c.t('game.captured'),
      menuLabel: c.t('game.menuOf', { side: c.sideName(color) }),
      onmenu: c.tableMode ? () => c.openDialog('gameMenu', color) : undefined,
      clock: c.clockView(color),
      clockLabel: c.clockView(color)
        ? c.t('clock.left', { time: formatClock(c.clockView(color)?.ms ?? 0) })
        : '',
      bot: c.mode === 'bot' && color !== c.humanColor ? c.level : undefined,
      // The portrait reacts only when the figure across the table is not there to.
      mood: c.mode === 'bot' && color !== c.humanColor && !figure ? c.botMood : null,
    };
  }

  // The bot stands across the table, in the sky above the board, as tall as fits there (PLAN.md,
  // v1.4). Its base goes behind the board's far edge: deeper in perspective, where the back row's
  // pieces stand in front of it.
  let tableW = $state(0);
  let tableH = $state(0);
  /** Share of the figure's height hidden behind the board. */
  const SINK = { perspective: 0.42, flat: 0.1 };
  /** The figure's height, in board widths, when the sky has room for it. */
  const TALL = { perspective: 0.46, flat: 0.36 };
  /** Below this height (px) the figure would be a speck: it stays away. */
  const SMALLEST = 72;
  const figure = $derived.by(() => {
    if (c.mode !== 'bot' || c.settings.backdrop !== 'olympus' || tableW === 0) return null;
    const ratio = c.perspective ? FOOTPRINT : 1;
    // The board box, as `.board-box` sizes it inside the table's 8px padding.
    const innerW = tableW - 16;
    const innerH = tableH - 16;
    const w = Math.min(innerW, innerH / ratio, 640);
    const boxTop = 8 + (innerH - w * ratio) / 2;
    const sink = c.perspective ? SINK.perspective : SINK.flat;
    const h = Math.min((c.perspective ? TALL.perspective : TALL.flat) * w, (boxTop - 6) / (1 - sink));
    if (h < SMALLEST) return null;
    return { h, top: boxTop - h * (1 - sink) };
  });
</script>

<main class="game" class:table-mode={c.tableMode}>
  <p class="visually-hidden" aria-live="polite">{c.announcement}</p>
  <div class="top">
    <PlayerStrip {...strip(top)} />
  </div>
  <div class="table" bind:clientWidth={tableW} bind:clientHeight={tableH}>
    {#if c.settings.backdrop === 'olympus'}<Backdrop
        style={c.settings.pieceStyle}
        perspective={c.perspective}
        sky={c.sky}
      />{/if}
    {#if figure}
      <div class="opponent" style:top="{figure.top}px" style:height="{figure.h}px">
        <BotFigure level={c.level} mood={c.botMood} ondrop={() => c.botDropped(BOT_DROPS[c.level].sound)} />
      </div>
    {/if}
    <div class="board-box" style:--ratio={c.perspective ? FOOTPRINT : 1}><Board controller={c} /></div>
  </div>
  <div class="bottom">
    {#if c.mode === 'remote' && !c.view.outcome && (c.remoteNotice || c.outgoingOffer)}
      <div class="notice" role="status">
        <p>
          {c.outgoingOffer ? c.t(`remote.waiting.${c.outgoingOffer}`) : c.remoteNoticeText}
        </p>
        {#if !c.remote.connected}
          <button class="btn center" onclick={() => c.openPair(c.remoteInfo?.rivalKey ?? null)}>
            <Icon name="link" /><span>{c.t('remote.reconnect')}</span>
          </button>
        {/if}
      </div>
    {/if}
    <PlayerStrip {...strip(bottom)} />
    {#if !c.tableMode}
      <nav class="bar" aria-label={c.t('game.menu')}>
        {#if !c.timed}
          <button disabled={!c.canUndo} onclick={() => c.undo()}>
            <Icon name="undo" />{c.t('game.undo')}
          </button>
        {/if}
        {#if (c.mode === 'bot' || c.mode === 'practice') && !c.timed}
          <button disabled={!c.canHint} aria-busy={c.hintPending} onclick={() => void c.showHint()}>
            <Icon name="hint" />{c.t('game.hint')}
          </button>
        {/if}
        <button onclick={() => c.openDialog('history')}><Icon name="list" />{c.t('game.moves')}</button>
        <button onclick={() => c.openDialog('gameMenu')}><Icon name="menu" />{c.t('game.menu')}</button>
      </nav>
    {/if}
  </div>
</main>

<style>
  .game {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template-rows: auto 1fr auto;
    padding-inline: var(--safe-left) var(--safe-right);
  }

  /* At least the height of the opaque band at the top edge (styles.css), which would otherwise
     cover the top of the strip where the system reserves no space above it. */
  .top {
    padding-block-start: max(var(--safe-top), 11px);
    background: var(--surface);
    border-block-end: 1px solid var(--line);
  }

  /* Table mode: the top player sits across the table, so their strip faces them. */
  .table-mode .top {
    rotate: 180deg;
    padding-block: 0 max(var(--safe-top), 11px);
    border-block: 1px solid var(--line) 0;
  }

  .bottom {
    padding-block-end: var(--safe-bottom);
    background: var(--surface);
    border-block-start: 1px solid var(--line);
  }

  .table {
    position: relative;
    display: grid;
    place-items: center;
    min-block-size: 0;
    padding: 8px;
    container-type: size;
  }

  /* The bot across the table: centred, behind the board (earlier in the table, so beneath it). */
  .opponent {
    position: absolute;
    inset-inline-start: 50%;
    aspect-ratio: 100 / 120;
    translate: -50% 0;
    pointer-events: none;
  }

  /* --ratio: the board's height over its width; below 1 when it is drawn in perspective. */
  .board-box {
    position: relative;
    inline-size: min(100cqw, 100cqh / var(--ratio), 40rem);
    aspect-ratio: 1 / var(--ratio);
  }

  /* About the other device: an offer waiting for an answer, or the connection lost. */
  .notice {
    display: grid;
    gap: 8px;
    margin: 0 12px 8px;
    padding: 10px 12px;
    border-radius: var(--radius);
    background: var(--primary-soft);
    color: var(--ink);
    font-weight: 700;
    text-align: center;
  }

  .notice p {
    margin: 0;
  }

  .bar {
    display: grid;
    /* minmax(0, …): a long label at a large text size wraps instead of widening the screen. */
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: 8px;
    padding: 0 12px 12px;
  }

  .bar button {
    display: grid;
    place-items: center;
    gap: 2px;
    min-block-size: 56px;
    padding: 6px;
    border-radius: var(--radius);
    border: 1px solid var(--line);
    background: var(--surface);
    /* Four labels in a row: they grow with the text size only as far as the button allows. */
    font-size: min(0.9rem, 4vw);
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  .bar button:disabled {
    opacity: 0.45;
    cursor: default;
  }
</style>
