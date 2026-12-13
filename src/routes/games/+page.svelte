<script lang="ts">
  import { getController } from '#lib/app/context.ts';
  import {
    moveCount,
    piecesFromFen,
    resultFor,
    type ArchivedGame,
    type PlayerResult,
  } from '#lib/core/archive.ts';
  import Icon from '#lib/ui/components/Icon.svelte';
  import StaticBoard from '#lib/ui/components/StaticBoard.svelte';

  const c = getController();
  const h = $derived(c.history);

  const dateFormat = $derived(new Intl.DateTimeFormat(c.locale, { dateStyle: 'medium', timeStyle: 'short' }));

  function title(e: ArchivedGame): string {
    if (e.mode === 'remote')
      return e.rival ? c.t('games.remote', { name: e.rival }) : c.t('games.remoteUnknown');
    if (e.mode === 'practice') return c.t('games.practice');
    return e.mode === 'bot' ? c.t('games.vsBot', { name: c.levelName(e.level) }) : c.t('games.local');
  }

  function result(e: ArchivedGame): { text: string; tone: PlayerResult } {
    const r = resultFor(e);
    if ((e.mode === 'local' || e.mode === 'practice') && e.outcome?.winner)
      return { text: c.t(e.outcome.winner === 'w' ? 'over.whiteWins' : 'over.blackWins'), tone: 'draw' };
    return { text: c.t(`games.${r}`), tone: r };
  }

  function moves(e: ArchivedGame): string {
    const n = moveCount(e);
    return n === 1 ? c.t('games.moves1') : c.t('games.moves', { n });
  }

  function meta(e: ArchivedGame): string {
    const parts = [dateFormat.format(e.endedAt), moves(e)];
    if (e.review) parts.push(c.t('games.reviewed'));
    return parts.join(' · ');
  }

  function thumb(e: ArchivedGame) {
    return piecesFromFen(e.finalFen).map((p, i) => ({ ...p, id: i }));
  }
</script>

<main class="games">
  <header class="bar">
    <button class="icon-button bare" aria-label={c.t('setup.back')} onclick={() => c.goToMenu()}>
      <Icon name="back" />
    </button>
    <h1>{c.t('games.title')}</h1>
    {#if h.entries.length > 0}
      {#if h.selecting}
        <button class="text-button" onclick={() => h.stopSelecting()}>{c.t('games.cancel')}</button>
      {:else}
        <button class="text-button" onclick={() => h.startSelecting()}>{c.t('games.select')}</button>
      {/if}
    {/if}
  </header>

  {#if h.ready && h.entries.length === 0}
    <p class="empty">{c.t('games.empty')}</p>
  {:else}
    <div class="scroll">
      <ul class="list" aria-label={c.t('games.title')}>
        {#each h.entries as e (e.id)}
          {@const r = result(e)}
          {@const label = `${title(e)}, ${r.text}`}
          <li class="row" class:checked={h.selection.includes(e.id)}>
            {#if h.selecting}
              <label class="main">
                <input
                  type="checkbox"
                  checked={h.selection.includes(e.id)}
                  onchange={() => h.toggle(e.id)}
                  aria-label={label}
                />
                {@render body(e, r)}
              </label>
            {:else}
              <button class="main" onclick={() => c.openReview(e.id)}>
                {@render body(e, r)}
              </button>
              <button
                class="icon-button bare delete"
                aria-label="{c.t('games.deleteOne')}: {label}"
                onclick={() => void h.remove([e.id])}
              >
                <Icon name="trash" />
              </button>
            {/if}
          </li>
        {/each}
      </ul>
      {#if !h.selecting && h.entries.length > 1}
        <button class="btn danger center clear" onclick={() => c.openDialog('confirmClearHistory', 'w')}>
          <Icon name="trash" />{c.t('games.deleteAll')}
        </button>
      {/if}
    </div>
  {/if}

  {#if h.selecting}
    <div class="selection-bar">
      <button class="btn center" onclick={() => h.selectAll()} aria-pressed={h.allSelected}>
        {c.t('games.selectAll')}
      </button>
      <button
        class="btn danger center"
        disabled={h.selection.length === 0}
        onclick={() => void h.remove([...h.selection])}
      >
        <Icon name="trash" />{c.t('games.deleteSelected', { n: h.selection.length })}
      </button>
    </div>
  {/if}
</main>

{#snippet body(e: ArchivedGame, r: { text: string; tone: string })}
  <span class="thumb"><StaticBoard pieces={thumb(e)} flipped={e.humanColor === 'b'} /></span>
  <span class="text">
    <span class="name">{title(e)}</span>
    <span class="result {r.tone}">{r.text}</span>
    <span class="meta">{meta(e)}</span>
  </span>
{/snippet}

<style>
  .games {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    inline-size: min(100%, 36rem);
    margin-inline: auto;
    padding: calc(var(--safe-top) + 8px) calc(var(--safe-right) + 16px) calc(var(--safe-bottom) + 16px)
      calc(var(--safe-left) + 16px);
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-inline-start: -8px;
  }

  .bar h1 {
    flex: 1;
    min-inline-size: 0;
    font-size: 1.4rem;
    overflow-wrap: anywhere;
  }

  .text-button {
    min-block-size: var(--target-size);
    padding-inline: 10px;
    border: 0;
    background: none;
    color: var(--primary);
    font-weight: 700;
  }

  .empty {
    margin-block: auto;
    text-align: center;
    color: var(--muted);
  }

  .scroll {
    flex: 1;
    min-block-size: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: grid;
    align-content: start;
    gap: 16px;
  }

  .list {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .row {
    display: flex;
    align-items: center;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    content-visibility: auto;
    contain-intrinsic-size: auto 76px;
  }

  .row.checked {
    border-color: var(--primary);
    box-shadow: inset 0 0 0 1px var(--primary);
  }

  .main {
    flex: 1;
    min-inline-size: 0;
    display: grid;
    grid-template-columns: auto auto 1fr;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border: 0;
    background: none;
    text-align: start;
    cursor: pointer;
  }

  button.main {
    grid-template-columns: auto 1fr;
  }

  .main input {
    inline-size: 22px;
    block-size: 22px;
    accent-color: var(--primary);
  }

  .thumb {
    inline-size: 52px;
    aspect-ratio: 1;
  }

  .text {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 8px;
    min-inline-size: 0;
  }

  .meta {
    flex-basis: 100%;
  }

  .name {
    font-weight: 700;
  }

  .meta {
    color: var(--muted);
    font-size: 0.85rem;
  }

  .result {
    padding: 1px 8px;
    border-radius: 999px;
    font-size: 0.8rem;
    font-weight: 700;
    background: var(--surface-2);
    border: 1px solid var(--line);
    white-space: nowrap;
  }

  .result.unfinished {
    background: transparent;
    border-style: dashed;
    color: var(--muted);
  }

  .result.win {
    background: var(--primary-soft);
    color: var(--primary);
    border-color: transparent;
  }

  .delete {
    margin-inline-end: 4px;
    color: var(--muted);
  }

  .clear {
    justify-self: center;
    inline-size: auto;
  }

  .selection-bar {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
</style>
