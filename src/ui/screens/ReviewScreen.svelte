<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import { explain } from '../../app/explain';
  import { resultFor } from '../../core/archive';
  import type { MoveReview } from '../../core/review';
  import type { Color, Square } from '../../core/types';
  import Icon from '../components/Icon.svelte';
  import StaticBoard from '../components/StaticBoard.svelte';

  let { controller: c }: { controller: AppController } = $props();
  const h = $derived(c.history);
  const entry = $derived(h.current);
  const review = $derived(h.review);
  const flipped = $derived(entry?.humanColor === 'b');
  /** Columns of the summary: the bottom player first. */
  const order = $derived<Color[]>(flipped ? ['b', 'w'] : ['w', 'b']);
  const COUNTED = ['inaccuracy', 'mistake', 'blunder'] as const;

  /** Every move with its review once that part of the game has been analysed. */
  const moves = $derived.by(() => {
    if (!entry) return [];
    const byPly = new Map((review?.moves ?? []).map((m) => [m.ply, m]));
    const startsBlack = entry.game.initialFen.split(' ')[1] === 'b';
    return entry.game.moves.map((uci, ply) => {
      const pos = h.positions[ply];
      const half = ply + (startsBlack ? 1 : 0);
      return {
        ply,
        uci,
        san: byPly.get(ply)?.san ?? pos?.sanOf(uci) ?? uci,
        number: Math.floor(half / 2) + 1,
        color: (half % 2 === 0 ? 'w' : 'b') as Color,
        review: byPly.get(ply) ?? null,
      };
    });
  });

  /** The move that led to the position on view. */
  const shown = $derived(h.ply > 0 ? (moves[h.ply - 1] ?? null) : null);
  const verdict = $derived<MoveReview | null>(shown?.review ?? null);

  const lastMove = $derived.by(() => {
    if (!shown) return null;
    return { from: shown.uci.slice(0, 2) as Square, to: shown.uci.slice(2, 4) as Square };
  });
  /** After a weak move, the move the engine preferred, drawn from where it would have started. */
  const arrow = $derived.by(() => {
    const best = verdict && verdict.cls !== 'good' ? verdict.best?.uci : null;
    return best ? { from: best.slice(0, 2) as Square, to: best.slice(2, 4) as Square } : null;
  });

  const progress = $derived(
    entry ? Math.round((h.evals.filter(Boolean).length / (entry.game.moves.length + 1)) * 100) : 0,
  );

  function label(m: { number: number; color: Color; san: string }): string {
    return `${m.number}${m.color === 'w' ? '.' : '…'} ${m.san}`;
  }

  function sideName(color: Color): string {
    if (!entry || entry.mode === 'local') return c.sideName(color);
    return color === entry.humanColor ? c.t('game.you') : c.levelName(entry.level);
  }

  const heading = $derived.by(() => {
    if (!entry) return '';
    const who =
      entry.mode === 'bot' ? c.t('games.vsBot', { name: c.levelName(entry.level) }) : c.t('games.local');
    if (entry.mode === 'local' && entry.outcome.winner)
      return `${who} · ${c.t(entry.outcome.winner === 'w' ? 'over.whiteWins' : 'over.blackWins')}`;
    return `${who} · ${c.t(`games.${resultFor(entry)}`)}`;
  });

  // The advantage graph: white's winning chances along the game, white below.
  const W = 100;
  const H = 24;
  const graph = $derived.by(() => {
    const win = review?.whiteWin ?? [];
    const n = Math.max(1, entry?.game.moves.length ?? 1);
    const known = win.slice(0, h.evals.length);
    const pts = known.map((v, i) => `${((i / n) * W).toFixed(2)},${((1 - v / 100) * H).toFixed(2)}`);
    const lastX = known.length ? (((known.length - 1) / n) * W).toFixed(2) : '0';
    return {
      area: known.length ? `M0,${H} L${pts.join(' L')} L${lastX},${H} Z` : '',
      x: (h.ply / n) * W,
      keys: (review?.keyMoments ?? []).map((ply) => ({ ply, x: ((ply + 1) / n) * W })),
    };
  });

  let graphEl = $state<HTMLDivElement>();
  function seek(e: PointerEvent) {
    if (!graphEl || !entry) return;
    const r = graphEl.getBoundingClientRect();
    h.go(Math.round(((e.clientX - r.left) / r.width) * entry.game.moves.length));
  }

  function onkeydown(e: KeyboardEvent) {
    if (c.dialog || (e.target as HTMLElement | null)?.closest('input, textarea')) return;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => h.go(h.ply - 1),
      ArrowRight: () => h.go(h.ply + 1),
      Home: () => h.go(0),
      End: () => h.go(h.lastPly),
    };
    const action = keys[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  }
</script>

<svelte:window {onkeydown} />

{#if entry}
  <main class="review">
    <div class="column">
      <header class="bar">
        <button class="icon-button bare" aria-label={c.t('setup.back')} onclick={() => c.leaveReview()}>
          <Icon name="back" />
        </button>
        <div class="titles">
          <h1>{c.t('review.title')}</h1>
          <p>{heading}</p>
        </div>
      </header>

      <div class="board-box">
        <StaticBoard
          pieces={h.pieces}
          {flipped}
          {lastMove}
          {arrow}
          badge={verdict && lastMove ? { square: lastMove.to, cls: verdict.cls } : null}
          coords
          moveMs={h.snap ? 0 : c.moveMs}
        />
      </div>

      <!-- The graph is a pointer shortcut; the buttons and the move list below do the same by keyboard. -->
      <div class="graph" bind:this={graphEl} onpointerdown={seek} aria-hidden="true">
        <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none">
          <rect class="black-side" width={W} height={H} />
          {#if graph.area}<path class="white-side" d={graph.area} />{/if}
          <line class="mid" x1="0" x2={W} y1={H / 2} y2={H / 2} />
          {#each graph.keys as k (k.ply)}
            <line class="key" x1={k.x} x2={k.x} y1="0" y2={H} />
          {/each}
          <line class="now" x1={graph.x} x2={graph.x} y1="0" y2={H} />
        </svg>
      </div>

      <section class="card" aria-live="polite">
        {#if !shown}
          <p class="move">{c.t('review.start')}</p>
        {:else}
          <p class="move">
            <strong>{label(shown)}</strong>
            {#if verdict}<span class="cls {verdict.cls}">{c.t(`review.cls.${verdict.cls}`)}</span>{/if}
          </p>
          {#if verdict?.reason}<p class="why">{explain(verdict.reason, c.t)}</p>{/if}
          {#if verdict?.best && verdict.cls !== 'good' && verdict.reason?.kind !== 'better'}
            <p class="best-move">{c.t('review.best', { san: verdict.best.san })}</p>
          {/if}
        {/if}
        {#if h.analysis === 'running'}
          <p class="status" role="status">{c.t('review.analyzing', { pct: progress })}</p>
        {:else if h.analysis === 'failed'}
          <p class="status">{c.t('review.failed')}</p>
          <button class="link" onclick={() => void h.analyze()}>{c.t('review.retry')}</button>
        {/if}
      </section>

      <nav class="nav" aria-label={c.t('review.title')}>
        <button disabled={h.ply === 0} aria-label={c.t('review.first')} onclick={() => h.go(0)}>
          <Icon name="first" />
        </button>
        <button disabled={h.ply === 0} aria-label={c.t('review.prev')} onclick={() => h.go(h.ply - 1)}>
          <Icon name="prev" />
        </button>
        <button disabled={h.ply >= h.lastPly} aria-label={c.t('review.next')} onclick={() => h.go(h.ply + 1)}>
          <Icon name="next" />
        </button>
        <button disabled={h.ply >= h.lastPly} aria-label={c.t('review.last')} onclick={() => h.go(h.lastPly)}>
          <Icon name="last" />
        </button>
      </nav>

      <div class="scroll">
        <ol class="moves" aria-label={c.t('history.title')}>
          {#each moves as m (m.ply)}
            <li class:white={m.color === 'w'}>
              {#if m.color === 'w' || m.ply === 0}<span class="n">
                  {m.number}{m.color === 'w' ? '.' : '…'}
                </span>{/if}
              <button
                class="mv {m.review?.cls ?? ''}"
                aria-current={h.ply === m.ply + 1}
                aria-label="{label(m)}{m.review ? `, ${c.t(`review.cls.${m.review.cls}`)}` : ''}"
                onclick={() => h.go(m.ply + 1)}
              >
                {m.san}
              </button>
            </li>
          {/each}
        </ol>

        {#if review && h.analysis === 'done'}
          <section class="summary" aria-labelledby="summary-title">
            <h2 id="summary-title" class="visually-hidden">{c.t('review.accuracy')}</h2>
            <table>
              <thead>
                <tr>
                  <td></td>
                  {#each order as side (side)}
                    <th scope="col">{sideName(side)}</th>
                  {/each}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">{c.t('review.accuracy')}</th>
                  {#each order as side (side)}
                    {@const acc = review.accuracy[side]}
                    <td class="acc">{acc === null ? '–' : `${Math.round(acc)} %`}</td>
                  {/each}
                </tr>
                {#each COUNTED as cls (cls)}
                  <tr>
                    <th scope="row"><span class="dot {cls}"></span>{c.t(`review.count.${cls}`)}</th>
                    {#each order as side (side)}
                      <td>{review.counts[side][cls]}</td>
                    {/each}
                  </tr>
                {/each}
              </tbody>
            </table>

            {#if review.keyMoments.length > 0}
              <h2 class="key-title">{c.t('review.keyMoments')}</h2>
              <div class="keys">
                {#each review.keyMoments as ply (ply)}
                  {@const m = moves[ply]}
                  {#if m}
                    <button class="btn key {m.review?.cls ?? ''}" onclick={() => h.go(ply + 1)}>
                      {label(m)}
                    </button>
                  {/if}
                {/each}
              </div>
            {/if}
            <p class="note">{c.t('review.note')}</p>
          </section>
        {/if}
      </div>
    </div>
  </main>
{/if}

<style>
  /* One scrolling column: board and verdict first, then the moves and the summary; the step
     buttons stay at hand at the bottom. */
  .review {
    position: fixed;
    inset: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .column {
    display: flex;
    flex-direction: column;
    gap: 8px;
    inline-size: min(100%, 36rem);
    min-block-size: 100%;
    margin-inline: auto;
    padding: calc(var(--safe-top) + 8px) calc(var(--safe-right) + 12px) 0 calc(var(--safe-left) + 12px);
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-inline-start: -8px;
  }

  .titles h1 {
    font-size: 1.25rem;
  }

  .titles p {
    margin: 0;
    color: var(--muted);
    font-size: 0.9rem;
  }

  .board-box {
    flex: none;
    inline-size: min(100%, 52dvh);
    aspect-ratio: 1;
    align-self: center;
  }

  .graph {
    flex: none;
    block-size: 36px;
    border-radius: 6px;
    overflow: hidden;
    border: 1px solid var(--line);
    cursor: pointer;
    touch-action: none;
  }

  .graph svg {
    display: block;
    inline-size: 100%;
    block-size: 100%;
  }

  .black-side {
    fill: var(--b-fill);
  }

  .white-side {
    fill: var(--w-fill);
  }

  .mid {
    stroke: var(--muted);
    stroke-width: 0.3;
    stroke-dasharray: 1 1;
    vector-effect: non-scaling-stroke;
  }

  .key {
    stroke: var(--cls-blunder);
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
    opacity: 0.8;
  }

  .now {
    stroke: var(--gold);
    stroke-width: 2.5;
    vector-effect: non-scaling-stroke;
  }

  .card {
    flex: none;
    display: grid;
    gap: 4px;
    min-block-size: 4rem;
    padding: 10px 12px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }

  .card p {
    margin: 0;
  }

  .move {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .cls {
    padding: 2px 8px;
    border-radius: 999px;
    color: #fff;
    font-size: 0.85rem;
    font-weight: 700;
  }

  .cls.best,
  .dot.best {
    background: var(--cls-best);
  }

  .cls.good {
    background: var(--cls-good);
  }

  .cls.inaccuracy,
  .dot.inaccuracy {
    background: var(--cls-inaccuracy);
  }

  .cls.mistake,
  .dot.mistake {
    background: var(--cls-mistake);
  }

  .cls.blunder,
  .dot.blunder {
    background: var(--cls-blunder);
  }

  .why {
    line-height: 1.35;
  }

  .status {
    color: var(--muted);
    font-size: 0.9rem;
  }

  .best-move {
    font-weight: 700;
    color: var(--arrow);
  }

  .link {
    justify-self: start;
    min-block-size: var(--target-size);
    padding: 0;
    border: 0;
    background: none;
    color: var(--primary);
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .nav {
    position: sticky;
    inset-block-end: 0;
    z-index: 6;
    order: 10;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-block-start: auto;
    margin-inline: -12px;
    padding: 8px 12px calc(var(--safe-bottom) + 8px);
    background: var(--bg);
    border-block-start: 1px solid var(--line);
  }

  .nav button {
    display: grid;
    place-items: center;
    min-block-size: 48px;
    border-radius: var(--radius);
    border: 1px solid var(--line);
    background: var(--surface);
  }

  .nav button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .scroll {
    display: grid;
    align-content: start;
    gap: 12px;
    padding-block-end: 12px;
  }

  .moves {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .moves li {
    display: flex;
    align-items: center;
  }

  .moves li.white {
    margin-inline-start: 6px;
  }

  .n {
    color: var(--muted);
    font-size: 0.85rem;
    margin-inline-end: 2px;
  }

  .mv {
    min-block-size: 36px;
    min-inline-size: 36px;
    padding: 2px 6px;
    border: 0;
    border-radius: 6px;
    background: none;
    font-weight: 700;
    border-block-end: 3px solid transparent;
  }

  .mv.inaccuracy {
    border-block-end-color: var(--cls-inaccuracy);
  }

  .mv.mistake {
    border-block-end-color: var(--cls-mistake);
  }

  .mv.blunder {
    border-block-end-color: var(--cls-blunder);
  }

  .mv[aria-current='true'] {
    background: var(--primary);
    color: var(--on-primary);
  }

  .summary {
    display: grid;
    gap: 8px;
    padding: 10px 12px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }

  table {
    border-collapse: collapse;
    inline-size: 100%;
  }

  th,
  td {
    padding: 4px 6px;
    text-align: center;
  }

  tbody th {
    text-align: start;
    font-weight: 400;
  }

  .acc {
    font-size: 1.2rem;
    font-weight: 800;
  }

  .dot {
    display: inline-block;
    inline-size: 10px;
    block-size: 10px;
    margin-inline-end: 6px;
    border-radius: 50%;
  }

  .key-title {
    font-size: 1rem;
  }

  .keys {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .keys .btn {
    inline-size: auto;
  }

  .note {
    margin: 0;
    color: var(--muted);
    font-size: 0.85rem;
  }
</style>
