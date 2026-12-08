<script lang="ts">
  import { onMount } from 'svelte';
  import type { AppController } from '../app/controller.svelte';
  import { BoardScene } from '../render/scene';
  import ConfirmDialog from './dialogs/ConfirmDialog.svelte';
  import GameMenuDialog from './dialogs/GameMenuDialog.svelte';
  import GameOverDialog from './dialogs/GameOverDialog.svelte';
  import HistoryDialog from './dialogs/HistoryDialog.svelte';
  import PromotionDialog from './dialogs/PromotionDialog.svelte';
  import SettingsDialog from './dialogs/SettingsDialog.svelte';
  import Toasts from './components/Toasts.svelte';
  import GameScreen from './screens/GameScreen.svelte';
  import MenuScreen from './screens/MenuScreen.svelte';
  import SetupScreen from './screens/SetupScreen.svelte';

  let { controller: c }: { controller: AppController } = $props();
  let stage: HTMLDivElement;
  let sceneFailed = $state(false);

  onMount(() => {
    let scene: BoardScene;
    try {
      scene = new BoardScene(stage);
    } catch (error) {
      console.error('WebGL unavailable', error);
      sceneFailed = true;
      return;
    }
    c.attachScene(scene);
    document.documentElement.dataset.webgl = 'on';
    return () => {
      delete document.documentElement.dataset.webgl;
      c.detachScene();
      scene.dispose();
    };
  });
</script>

<svelte:window onpointerdown={() => c.userGesture()} onkeydown={() => c.userGesture()} />

<div class="stage" class:in-game={c.screen === 'game'} bind:this={stage}>
  {#if sceneFailed}
    <p class="no-webgl">WebGL ✕</p>
  {/if}
</div>

{#if c.screen === 'menu'}
  <MenuScreen controller={c} />
{:else if c.screen === 'setup'}
  <SetupScreen controller={c} />
{:else}
  <GameScreen controller={c} />
{/if}

<SettingsDialog controller={c} />
<HistoryDialog controller={c} />
<GameMenuDialog controller={c} />
<PromotionDialog controller={c} />
<GameOverDialog controller={c} />
<ConfirmDialog
  controller={c}
  kind="confirmResign"
  title={c.t('confirm.resign.title')}
  body={c.t('confirm.resign.body')}
  confirmLabel={c.t('confirm.resign.ok')}
  onconfirm={() => c.resign()}
/>
<ConfirmDialog
  controller={c}
  kind="confirmRestart"
  title={c.t('confirm.restart.title')}
  body={c.t('confirm.restart.body')}
  confirmLabel={c.t('confirm.restart.ok')}
  onconfirm={() => c.restart()}
/>
<Toasts controller={c} />

<style>
  .stage {
    position: fixed;
    inset: 0;
    touch-action: none;
    transition: inset 0.35s ease-out;
  }

  .stage.in-game {
    inset: var(--hud-top) 0 var(--hud-bottom) 0;
  }

  .stage :global(.board-canvas) {
    display: block;
    inline-size: 100%;
    block-size: 100%;
  }

  .no-webgl {
    position: absolute;
    inset: auto 0 50% 0;
    text-align: center;
    font-family: var(--font-display);
    color: #fff;
  }

  @media (prefers-reduced-motion: reduce) {
    .stage {
      transition: none;
    }
  }
</style>
