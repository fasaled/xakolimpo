<script lang="ts">
  import type { AppController } from '../app/controller.svelte';
  import ClockDialog from './dialogs/ClockDialog.svelte';
  import ConfirmDialog from './dialogs/ConfirmDialog.svelte';
  import GameMenuDialog from './dialogs/GameMenuDialog.svelte';
  import GameOverDialog from './dialogs/GameOverDialog.svelte';
  import HistoryDialog from './dialogs/HistoryDialog.svelte';
  import InstallDialog from './dialogs/InstallDialog.svelte';
  import PromotionDialog from './dialogs/PromotionDialog.svelte';
  import SettingsDialog from './dialogs/SettingsDialog.svelte';
  import Toasts from './components/Toasts.svelte';
  import GameScreen from './screens/GameScreen.svelte';
  import GamesScreen from './screens/GamesScreen.svelte';
  import MenuScreen from './screens/MenuScreen.svelte';
  import ReviewScreen from './screens/ReviewScreen.svelte';
  import SetupScreen from './screens/SetupScreen.svelte';

  let { controller: c }: { controller: AppController } = $props();
</script>

<svelte:window onpointerdown={() => c.userGesture()} onkeydown={() => c.userGesture()} />

{#if c.shownScreen === 'menu'}
  <MenuScreen controller={c} />
{:else if c.shownScreen === 'setup'}
  <SetupScreen controller={c} />
{:else if c.shownScreen === 'games'}
  <GamesScreen controller={c} />
{:else if c.shownScreen === 'review'}
  <ReviewScreen controller={c} />
{:else}
  <GameScreen controller={c} />
{/if}

<SettingsDialog controller={c} />
<HistoryDialog controller={c} />
<GameMenuDialog controller={c} />
<PromotionDialog controller={c} />
<GameOverDialog controller={c} />
<InstallDialog controller={c} />
<ClockDialog controller={c} />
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
<ConfirmDialog
  controller={c}
  kind="confirmClearHistory"
  title={c.t('confirm.clear.title')}
  body={c.t('confirm.clear.body', { n: c.history.entries.length })}
  confirmLabel={c.t('confirm.clear.ok')}
  cancelLabel={c.t('confirm.clear.cancel')}
  onconfirm={() => {
    c.dialog = null;
    void c.history.removeAll();
  }}
/>
<Toasts controller={c} />
