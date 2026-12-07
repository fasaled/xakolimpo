<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import { levelInfo } from '../../core/levels';
  import Modal from '../components/Modal.svelte';

  let { controller: c }: { controller: AppController } = $props();

  const outcome = $derived(c.view.outcome);
  const headline = $derived.by(() => {
    if (!outcome) return '';
    if (outcome.winner === null) return c.t('over.draw');
    if (c.mode === 'bot') return outcome.winner === c.humanColor ? c.t('over.youWin') : c.t('over.youLose');
    return outcome.winner === 'w' ? c.t('over.whiteWins') : c.t('over.blackWins');
  });
  const mood = $derived(
    !outcome || outcome.winner === null
      ? 'draw'
      : c.mode === 'local' || outcome.winner === c.humanColor
        ? 'win'
        : 'loss',
  );
  const suggestion = $derived(
    c.suggestion ? { name: c.levelName(c.suggestion), elo: levelInfo(c.suggestion).elo } : null,
  );
</script>

<Modal open={c.dialog === 'gameOver'} labelledby="game-over-title" onclose={() => (c.dialog = null)}>
  <div class="panel over {mood}">
    <div class="greca"></div>
    <h1 id="game-over-title">{headline}</h1>
    {#if outcome}
      <p>{c.t(`over.reason.${outcome.reason}`)}</p>
    {/if}
    {#if suggestion && c.suggestion}
      <p class="suggestion">
        {c.t(c.suggestion > c.level ? 'over.suggestUp' : 'over.suggestDown', suggestion)}
      </p>
    {/if}
    <div class="actions">
      {#if suggestion}
        <!-- svelte-ignore a11y_autofocus -->
        <button class="block primary wide" autofocus onclick={() => c.playSuggested()}>
          {c.t('over.tryLevel', { name: suggestion.name })}
        </button>
        <button class="block wide" onclick={() => c.restart()}>{c.t('over.again')}</button>
      {:else}
        <!-- svelte-ignore a11y_autofocus -->
        <button class="block primary wide" autofocus onclick={() => c.restart()}>{c.t('over.again')}</button>
      {/if}
      <button class="block wide" onclick={() => (c.dialog = null)}>{c.t('over.viewBoard')}</button>
      <button class="block aegean wide" onclick={() => c.goToMenu()}>{c.t('over.menu')}</button>
    </div>
  </div>
</Modal>

<style>
  .over h1 {
    font-size: 2rem;
  }

  .win h1 {
    color: var(--gold-deep);
    text-shadow: 0 3px 0 var(--obsidian);
  }

  .suggestion {
    margin-block-start: 0.75rem;
    padding: 0.6rem 0.75rem;
    background: rgb(107 203 59 / 0.2);
    border-inline-start: 6px solid var(--olive);
    font-weight: 700;
  }
</style>
