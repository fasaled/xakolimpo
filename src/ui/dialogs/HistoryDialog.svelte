<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';

  let { controller: c }: { controller: AppController } = $props();
</script>

<Modal
  open={c.dialog === 'history'}
  labelledby="history-title"
  facingTop={c.dialogFlipped}
  onclose={() => (c.dialog = null)}
>
  <div class="sheet">
    <h1 id="history-title">{c.t('history.title')}</h1>
    <button class="icon-button bare close" aria-label={c.t('game.close')} onclick={() => (c.dialog = null)}>
      <Icon name="close" />
    </button>
    {#if c.view.history.length === 0}
      <p class="lead">{c.t('history.empty')}</p>
    {:else}
      <!-- Scrollable region: focusable so it can be scrolled with the keyboard. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="moves" role="region" tabindex="0" aria-labelledby="history-title">
        <ol>
          {#each c.view.history as entry (entry.number)}
            <li>
              <span class="n">{entry.number}.</span>
              <span>{entry.white ?? '…'}</span>
              <span>{entry.black ?? ''}</span>
            </li>
          {/each}
        </ol>
      </div>
    {/if}
  </div>
</Modal>

<style>
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .moves {
    max-block-size: 55dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
    font-variant-numeric: tabular-nums;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }

  li {
    display: grid;
    grid-template-columns: 3rem 1fr 1fr;
    gap: 8px;
    padding: 8px 12px;
    font-size: 1.05rem;
    font-weight: 700;
  }

  li + li {
    border-block-start: 1px solid var(--line);
  }

  li:last-child {
    background: var(--primary-soft);
  }

  .n {
    color: var(--muted);
    font-weight: 400;
  }
</style>
