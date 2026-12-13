<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';

  let { controller: c }: { controller: AppController } = $props();

  $effect(() => {
    if (!c.offlineReady) return;
    const timer = setTimeout(() => (c.offlineReady = false), 3500);
    return () => clearTimeout(timer);
  });

  $effect(() => {
    if (!c.engineNotice) return;
    const timer = setTimeout(() => (c.engineNotice = null), 5000);
    return () => clearTimeout(timer);
  });
</script>

<div
  class="toasts"
  class:in-game={c.screen === 'game'}
  class:on-menu={c.screen === 'menu'}
  role="status"
  aria-live="polite"
>
  {#if c.updateAvailable}
    <div class="toast">
      <p><strong>{c.t('update.available')}</strong></p>
      {#if c.screen === 'game'}<p>{c.t('update.saved')}</p>{/if}
      <div class="row">
        <button class="btn primary center" onclick={() => c.installUpdate()}>{c.t('update.apply')}</button>
        <button class="btn center" onclick={() => c.dismissUpdate()}>{c.t('update.later')}</button>
      </div>
    </div>
  {:else if c.installSuggested && c.installMode && c.screen === 'menu'}
    <div class="toast">
      <p><strong>{c.t('install.suggest')}</strong></p>
      <p>{c.t('install.suggestHint')}</p>
      <div class="row">
        <button class="btn primary center" onclick={() => void c.install()}>
          {c.t('install.suggestYes')}
        </button>
        <button class="btn center" onclick={() => c.dismissInstall()}>{c.t('install.suggestLater')}</button>
      </div>
    </div>
  {:else if c.history.removed}
    {@const n = c.history.removed.length}
    <div class="toast">
      <div class="row spread">
        <p>{n === 1 ? c.t('games.removed1') : c.t('games.removed', { n })}</p>
        <button class="btn center undo" onclick={() => void c.history.undoRemove()}>
          {c.t('games.undo')}
        </button>
      </div>
    </div>
  {:else if c.engineNotice}
    <div class="toast passive"><p>{c.t(c.engineNotice)}</p></div>
  {:else if c.offlineReady}
    <div class="toast passive"><p>{c.t('offline.ready')}</p></div>
  {/if}
</div>

<style>
  .toasts {
    position: fixed;
    inset-inline: calc(var(--safe-left) + 0.75rem) calc(var(--safe-right) + 0.75rem);
    /* Just under the screen's header: the main action of most screens sits at the bottom. */
    top: calc(var(--safe-top) + 72px);
    display: grid;
    justify-items: center;
    pointer-events: none;
  }

  .toasts.in-game {
    top: calc(var(--safe-top) + 76px);
  }

  /* On the menu, at the bottom: the title stays visible. */
  .toasts.on-menu {
    top: auto;
    bottom: calc(var(--safe-bottom) + 16px);
  }

  .toast {
    pointer-events: auto;
    inline-size: min(100%, 26rem);
    padding: 14px 16px;
    border-radius: 16px;
    background: var(--ink);
    color: var(--bg);
    box-shadow: var(--shadow);
    display: grid;
    gap: 0.4rem;
  }

  /* A notice without buttons never blocks a tap on the board beneath it. */
  .toast.passive {
    pointer-events: none;
  }

  .row {
    display: flex;
    gap: 0.5rem;
    margin-block-start: 0.25rem;
  }

  .row.spread {
    align-items: center;
    justify-content: space-between;
    margin: 0;
  }

  .row.spread p {
    margin: 0;
  }

  .undo {
    inline-size: auto;
  }

  @media (prefers-reduced-motion: no-preference) {
    .toast {
      animation: drop 0.25s ease-out;
    }
  }

  @keyframes drop {
    from {
      transform: translateY(-12px);
      opacity: 0;
    }
  }
</style>
