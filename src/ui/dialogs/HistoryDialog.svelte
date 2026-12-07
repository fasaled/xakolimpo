<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';

  let { controller: c }: { controller: AppController } = $props();
</script>

<Modal open={c.dialog === 'history'} labelledby="history-title" onclose={() => (c.dialog = null)}>
  <div class="panel history">
    <div class="greca"></div>
    <h1 id="history-title">{c.t('history.title')}</h1>
    <button class="icon-button close" aria-label={c.t('game.close')} onclick={() => (c.dialog = null)}>
      <Icon name="close" />
    </button>
    {#if c.view.history.length === 0}
      <p>{c.t('history.empty')}</p>
    {:else}
      <!-- Scrollable region: focusable so it can be scrolled with the keyboard. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="moves" role="region" tabindex="0" aria-labelledby="history-title">
        <ol>
          {#each c.view.history as entry (entry.number)}
            <li>
              <span class="n">{entry.number}.</span>
              <span class="w">{entry.white ?? '…'}</span>
              <span class="b">{entry.black ?? ''}</span>
            </li>
          {/each}
        </ol>
      </div>
    {/if}
  </div>
</Modal>

<style>
  .history {
    inline-size: min(26rem, calc(100vw - 1.5rem));
  }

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
  }

  li {
    display: grid;
    grid-template-columns: 3rem 1fr 1fr;
    gap: 0.5rem;
    padding: 0.35rem 0.5rem;
    font-size: 1.05rem;
  }

  li:nth-child(odd) {
    background: rgb(15 163 184 / 0.1);
  }

  li:last-child {
    background: rgb(255 194 51 / 0.35);
  }

  .n {
    color: var(--aegean-dark);
    font-weight: 700;
  }

  .w,
  .b {
    font-weight: 700;
  }
</style>
