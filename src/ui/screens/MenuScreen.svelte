<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import Credits from '../components/Credits.svelte';
  import Hero from '../components/Hero.svelte';
  import Icon from '../components/Icon.svelte';

  let { controller: c }: { controller: AppController } = $props();
</script>

<main class="menu">
  <header class="brand">
    <h1>Xakolimpo</h1>
    <p>{c.t('app.tagline')}</p>
  </header>

  <Hero />
  <span class="meander" aria-hidden="true"></span>

  <nav class="actions" aria-label="Xakolimpo">
    {#if c.hasSavedGame}
      <button class="btn primary" onclick={() => c.continueGame()}>
        <Icon name="play" />
        <span>{c.t('menu.continue')}<small>{c.continueHint}</small></span>
      </button>
    {/if}
    <button class="btn" class:primary={!c.hasSavedGame} onclick={() => c.openSetup()}>
      <Icon name="bot" />
      <span>{c.t('menu.vsBot')}<small>{c.t('menu.vsBotHint')}</small></span>
    </button>
    <button class="btn" onclick={() => c.openDialog('localStart', 'w')}>
      <Icon name="two" />
      <span>{c.t('menu.vsHuman')}<small>{c.t('menu.vsHumanHint')}</small></span>
    </button>
    <button class="btn" onclick={() => c.openGames()}>
      <Icon name="games" />
      <span>{c.t('menu.games')}<small>{c.t('menu.gamesHint')}</small></span>
    </button>
    {#if c.installMode}
      <button class="btn" onclick={() => void c.install()}>
        <Icon name="install" />
        <span>{c.t('menu.install')}<small>{c.t('menu.installHint')}</small></span>
      </button>
    {/if}
    <button class="btn" onclick={() => c.openDialog('settings', 'w')}>
      <Icon name="settings" />
      <span>{c.t('menu.settings')}</span>
    </button>
  </nav>
  <footer><Credits controller={c} /></footer>
</main>

<style>
  .menu {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 18px;
    inline-size: min(100%, 30rem);
    margin-inline: auto;
    padding: calc(var(--safe-top) + 28px) calc(var(--safe-right) + 20px) calc(var(--safe-bottom) + 20px)
      calc(var(--safe-left) + 20px);
    overflow-y: auto;
  }

  .brand {
    display: grid;
    gap: 6px;
  }

  h1 {
    font-size: 2.2rem;
    letter-spacing: -0.01em;
    line-height: 1.05;
  }

  .brand p {
    color: var(--muted);
    font-size: 1.05rem;
  }

  .actions {
    display: grid;
    gap: 10px;
    margin-block-start: 8px;
  }
</style>
