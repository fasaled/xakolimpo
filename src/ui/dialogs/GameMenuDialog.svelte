<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';

  let { controller: c }: { controller: AppController } = $props();
  const over = $derived(c.view.outcome !== null);
</script>

<Modal open={c.dialog === 'gameMenu'} labelledby="game-menu-title" onclose={() => (c.dialog = null)}>
  <div class="panel">
    <div class="greca"></div>
    <h1 id="game-menu-title">{c.t('game.menu')}</h1>
    <button class="icon-button close" aria-label={c.t('game.close')} onclick={() => (c.dialog = null)}>
      <Icon name="close" />
    </button>
    <div class="actions">
      <button class="block wide" onclick={() => (c.dialog = 'settings')}>
        <Icon name="settings" />{c.t('menu.settings')}
      </button>
      <button class="block wide" onclick={() => (c.dialog = 'confirmRestart')}>{c.t('game.restart')}</button>
      {#if !over}
        <button class="block danger wide" onclick={() => (c.dialog = 'confirmResign')}>
          {c.t('game.resign')}
        </button>
      {/if}
      <button class="block aegean wide" onclick={() => c.goToMenu()}>{c.t('game.exit')}</button>
    </div>
  </div>
</Modal>
