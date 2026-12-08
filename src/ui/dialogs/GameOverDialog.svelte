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
    <h1 id="game-over-title">{headline}</h1>
    {#if outcome}
      <p class="lead">{c.t(`over.reason.${outcome.reason}`)}</p>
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
        <button class="btn primary center" autofocus onclick={() => c.restart()}>{c.t('over.again')}</button>
      {/if}
      <button class="btn center" onclick={() => (c.dialog = null)}>{c.t('over.viewBoard')}</button>
      <button class="btn center" onclick={() => c.goToMenu()}>{c.t('over.menu')}</button>
    </div>
  </div>
</Modal>

<style>
  h1 {
    font-size: 1.8rem;
    margin-block-start: 8px;
  }

  .suggestion {
    padding: 10px 12px;
    border-radius: var(--radius);
    background: var(--primary-soft);
    color: var(--primary);
    font-weight: 700;
  }
</style>
