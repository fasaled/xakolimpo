<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import { levelInfo } from '../../core/levels';
  import Modal from '../components/Modal.svelte';
  import Owl from '../components/Owl.svelte';
  import ResultGlyph from '../components/ResultGlyph.svelte';

  let { controller: c }: { controller: AppController } = $props();

  const outcome = $derived(c.view.outcome);
  const headline = $derived.by(() => {
    if (!outcome) return '';
    if (outcome.winner === null) return c.t('over.draw');
    if (c.mode !== 'local') return outcome.winner === c.humanColor ? c.t('over.youWin') : c.t('over.youLose');
    return outcome.winner === 'w' ? c.t('over.whiteWins') : c.t('over.blackWins');
  });
  /** Against the bot the owl has a word for the player. */
  const owl = $derived.by(() => {
    if (!outcome || c.mode !== 'bot' || !c.settings.owl) return null;
    if (outcome.winner === null) return { mood: 'idle', line: c.t('over.owl.draw') } as const;
    return outcome.winner === c.humanColor
      ? ({ mood: 'happy', line: c.t('over.owl.win') } as const)
      : ({ mood: 'sorry', line: c.t('over.owl.loss') } as const);
  });
  const suggestion = $derived(
    c.suggestion ? { name: c.levelName(c.suggestion), elo: levelInfo(c.suggestion).elo } : null,
  );
</script>

<Modal
  open={c.dialog === 'gameOver'}
  labelledby="game-over-title"
  facingTop={c.dialogFlipped}
  onclose={() => (c.dialog = null)}
>
  <div class="sheet">
    <span class="meander" aria-hidden="true"></span>
    {#if outcome}<ResultGlyph winner={outcome.winner} />{/if}
    <h1 id="game-over-title">{headline}</h1>
    {#if outcome}
      <p class="lead">{c.t(`over.reason.${outcome.reason}`)}</p>
    {/if}
    {#if owl}
      <div class="owl-says">
        <Owl size={48} mood={owl.mood} />
        <p>{owl.line}</p>
      </div>
    {/if}
    {#if suggestion && c.suggestion}
      <p class="suggestion">
        {c.t(c.suggestion > c.level ? 'over.suggestUp' : 'over.suggestDown', suggestion)}
      </p>
    {/if}
    <div class="actions">
      {#if suggestion}
        <!-- svelte-ignore a11y_autofocus -->
        <button class="btn primary center" autofocus onclick={() => c.playSuggested()}>
          {c.t('over.tryLevel', { name: suggestion.name })}
        </button>
        <button class="btn center" onclick={() => c.restart()}>{c.t('over.again')}</button>
      {:else}
        <!-- svelte-ignore a11y_autofocus -->
        <button
          class="btn primary center"
          autofocus
          disabled={c.mode === 'remote' && !c.canRematch}
          onclick={() => c.restart()}
        >
          {c.mode === 'remote' ? c.t('remote.rematch') : c.t('over.again')}
        </button>
      {/if}
      {#if c.mode === 'remote' && c.outgoingGame}
        <p class="waiting" role="status">{c.t('remote.waiting.game')}</p>
      {:else if c.mode === 'remote' && c.remoteNotice}
        <p class="waiting" role="status">{c.remoteNoticeText}</p>
      {/if}
      {#if c.canReviewLastGame}
        <button class="btn center" onclick={() => c.reviewLastGame()}>{c.t('over.review')}</button>
      {/if}
      <button class="btn center" onclick={() => (c.dialog = null)}>{c.t('over.viewBoard')}</button>
      <button class="btn center" onclick={() => c.goToMenu()}>{c.t('over.menu')}</button>
    </div>
  </div>
</Modal>

<style>
  h1 {
    font-size: 1.8rem;
  }

  .sheet > :global(.result) {
    margin-block-start: 8px;
  }

  .owl-says {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .owl-says p {
    margin: 0;
    padding: 8px 12px;
    border-radius: 12px;
    background: var(--surface-2);
    border: 1px solid var(--line);
  }

  .waiting {
    margin: 0;
    text-align: center;
    color: var(--muted);
  }

  .suggestion {
    padding: 10px 12px;
    border-radius: var(--radius);
    background: var(--primary-soft);
    color: var(--primary);
    font-weight: 700;
  }
</style>
