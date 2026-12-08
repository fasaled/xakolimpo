<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import Icon from '../components/Icon.svelte';

  let { controller: c }: { controller: AppController } = $props();
  let heading: HTMLHeadingElement;

  // Keep the 3D wordmark over the heading as the layout changes.
  $effect(() => {
    const place = () => {
      const r = heading.getBoundingClientRect();
      c.placeLogo({ top: r.top, bottom: r.bottom, width: Math.min(r.width, window.innerWidth * 0.9) });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(heading);
    return () => {
      observer.disconnect();
      c.placeLogo(null);
    };
  });
</script>

<main class="menu">
  <header class="title">
    <h1 bind:this={heading}>Xakolimpo</h1>
    <p>{c.t('app.tagline')}</p>
  </header>

  <nav class="panel actions-panel" aria-label="Xakolimpo">
    <div class="greca"></div>
    {#if c.hasSavedGame}
      <button class="block primary wide" onclick={() => c.continueGame()}>{c.t('menu.continue')}</button>
    {/if}
    <button class="block wide {c.hasSavedGame ? 'aegean' : 'primary'}" onclick={() => c.openSetup()}>
      {c.t('menu.vsBot')}
    </button>
    <button class="block aegean wide two-players" onclick={() => c.startLocalGame()}>
      <span>{c.t('menu.vsHuman')}</span>
      <small>{c.t('menu.vsHumanHint')}</small>
    </button>
    <button class="block wide" onclick={() => (c.dialog = 'settings')}>
      <Icon name="settings" />
      {c.t('menu.settings')}
    </button>
  </nav>
</main>

<style>
  .menu {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template-rows: auto 1fr auto;
    padding: calc(var(--safe-top) + 1.5rem) calc(var(--safe-right) + 1rem) calc(var(--safe-bottom) + 1rem)
      calc(var(--safe-left) + 1rem);
    pointer-events: none;
  }

  .title {
    text-align: center;
    color: #fff;
  }

  h1 {
    font-family: var(--font-display);
    font-size: clamp(2.6rem, 13vw, 4.2rem);
    letter-spacing: 0.02em;
    line-height: 1;
    color: var(--gold);
    text-shadow:
      3px 0 0 var(--obsidian),
      -3px 0 0 var(--obsidian),
      0 3px 0 var(--obsidian),
      0 -3px 0 var(--obsidian),
      3px 6px 0 var(--obsidian);
  }

  /* When the voxel wordmark is drawn in the 3D scene, the heading stays for screen readers
     and keeps its space, but is not painted twice. */
  :global(:root[data-webgl]) h1 {
    color: transparent;
    text-shadow: none;
  }

  .title p {
    margin-block-start: 0.6rem;
    font-weight: 700;
    font-size: 1.05rem;
    text-shadow: 0 2px 0 var(--aegean-dark);
  }

  .actions-panel {
    grid-row: 3;
    display: grid;
    gap: 0.7rem;
    inline-size: min(100%, 26rem);
    margin-inline: auto;
    pointer-events: auto;
  }

  .two-players {
    flex-direction: column;
    gap: 0.15rem;
  }

  .two-players small {
    font-family: var(--font-text);
    font-size: 0.85rem;
    font-weight: 400;
    text-shadow: none;
  }
</style>
