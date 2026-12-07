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

<div class="toasts" class:in-game={c.screen === 'game'} role="status" aria-live="polite">
  {#if c.updateAvailable}
    <div class="toast panel">
      <p><strong>{c.t('update.available')}</strong></p>
      {#if c.screen === 'game'}<p>{c.t('update.saved')}</p>{/if}
      <div class="row">
        <button class="block primary" onclick={() => c.installUpdate()}>{c.t('update.apply')}</button>
        <button class="block" onclick={() => c.dismissUpdate()}>{c.t('update.later')}</button>
      </div>
    </div>
  {:else if c.engineNotice}
    <div class="toast panel"><p>{c.t(c.engineNotice)}</p></div>
  {:else if c.offlineReady}
    <div class="toast panel"><p>{c.t('offline.ready')}</p></div>
  {/if}
</div>

<style>
  .toasts {
    position: fixed;
    inset-inline: calc(var(--safe-left) + 0.75rem) calc(var(--safe-right) + 0.75rem);
    top: calc(var(--safe-top) + 0.75rem);
    display: grid;
    justify-items: center;
    pointer-events: none;
  }

  /* On the menu, sit below the title instead of covering it. */
  .toasts:not(.in-game) {
    top: calc(var(--safe-top) + 9rem);
  }

  .toasts.in-game {
    top: calc(var(--hud-top) + 0.5rem);
  }

  .toast {
    pointer-events: auto;
    inline-size: min(100%, 26rem);
    padding: 0.9rem 1rem;
    display: grid;
    gap: 0.4rem;
  }

  .row {
    display: flex;
    gap: 0.5rem;
    margin-block-start: 0.25rem;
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
