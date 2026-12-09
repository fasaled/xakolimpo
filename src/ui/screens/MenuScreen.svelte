<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import Hero from '../components/Hero.svelte';
  import Icon from '../components/Icon.svelte';
  import MenuGlyph from '../components/MenuGlyph.svelte';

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
        <MenuGlyph kind="continue" />
        <span>{c.t('menu.continue')}<small>{c.continueHint}</small></span>
      </button>
    {/if}
    <button class="btn" class:primary={!c.hasSavedGame} onclick={() => c.openSetup()}>
      <MenuGlyph kind="bot" light={!c.hasSavedGame} />
      <span>{c.t('menu.vsBot')}<small>{c.t('menu.vsBotHint')}</small></span>
    </button>
    <button class="btn" onclick={() => c.openDialog('twoPlayers', 'w')}>
      <MenuGlyph kind="two" />
      <span>{c.t('menu.vsHuman')}<small>{c.t('menu.vsHumanHint')}</small></span>
    </button>
    <button class="btn" onclick={() => c.openEditor()}>
      <MenuGlyph kind="editor" />
      <span>{c.t('menu.editor')}<small>{c.t('menu.editorHint')}</small></span>
    </button>
    <button class="btn" onclick={() => c.openGames()}>
      <MenuGlyph kind="games" />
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
</main>

<style>
  .menu {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    /* Centred while it fits; scrolls from the top when it does not. */
    justify-content: safe center;
    gap: 18px;
    inline-size: min(100%, 30rem);
    margin-inline: auto;
    padding: calc(var(--safe-top) + 28px) calc(var(--safe-right) + 20px) calc(var(--safe-bottom) + 20px)
      calc(var(--safe-left) + 20px);
    overflow-y: auto;
  }

  /* When the menu is taller than the screen it scrolls: nothing may shrink, the Greek key least. */
  .menu > :global(*) {
    flex: none;
  }

  .brand {
    display: grid;
    gap: 6px;
  }

  h1 {
    font-family: var(--font-display);
    font-size: 2.4rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    line-height: 1.05;
  }

  .brand p {
    color: var(--muted);
    font-size: 1.05rem;
  }

  /* Line icons take the same slot as the chess glyphs, so every title lines up. */
  .actions :global(.btn > .icon) {
    box-sizing: content-box;
    padding: 8px;
  }

  .actions {
    display: grid;
    gap: 10px;
    margin-block-start: 8px;
  }
</style>
