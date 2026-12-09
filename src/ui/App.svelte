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
  import FriendsScreen from './screens/FriendsScreen.svelte';
  import PairScreen from './screens/PairScreen.svelte';
  import TwoPlayersDialog from './dialogs/TwoPlayersDialog.svelte';
  import RemoteOfferDialog from './dialogs/RemoteOfferDialog.svelte';
  import TurnPhone from './components/TurnPhone.svelte';
  import LicensesDialog from './dialogs/LicensesDialog.svelte';
  import EditorScreen from './screens/EditorScreen.svelte';
  import EditorPlayDialog from './dialogs/EditorPlayDialog.svelte';
  import FenDialog from './dialogs/FenDialog.svelte';
  import EditorRightsDialog from './dialogs/EditorRightsDialog.svelte';

  let { controller: c }: { controller: AppController } = $props();
</script>

<!-- Audio unlocks on a gesture; iOS counts only the end of a touch (pointerup, touchend, click). -->
<svelte:window
  onpointerdown={() => c.userGesture()}
  onpointerup={() => c.userGesture()}
  ontouchend={() => c.userGesture()}
  onclick={(e) => {
    c.userGesture();
    c.uiClick(e.target);
  }}
  onkeydown={() => c.userGesture()}
/>

{#if c.shownScreen === 'menu'}
  <MenuScreen controller={c} />
{:else if c.shownScreen === 'setup'}
  <SetupScreen controller={c} />
{:else if c.shownScreen === 'games'}
  <GamesScreen controller={c} />
{:else if c.shownScreen === 'review'}
  <ReviewScreen controller={c} />
{:else if c.shownScreen === 'pair'}
  <PairScreen controller={c} />
{:else if c.shownScreen === 'friends'}
  <FriendsScreen controller={c} />
{:else if c.shownScreen === 'editor'}
  <EditorScreen controller={c} />
{:else}
  <GameScreen controller={c} />
{/if}

<!--
  iOS 26+ draws a blur under the status bar of Home Screen apps, over the top rows of each screen,
  unless an opaque fixed box spans the top edge. This band, the colour of the page, keeps it off.
-->
<div class="top-edge" aria-hidden="true"></div>

<SettingsDialog controller={c} />
<LicensesDialog controller={c} />
<HistoryDialog controller={c} />
<GameMenuDialog controller={c} />
<PromotionDialog controller={c} />
<GameOverDialog controller={c} />
<InstallDialog controller={c} />
<ClockDialog controller={c} />
<TwoPlayersDialog controller={c} />
<RemoteOfferDialog controller={c} />
<EditorPlayDialog controller={c} />
<FenDialog controller={c} />
<EditorRightsDialog controller={c} />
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
<ConfirmDialog
  controller={c}
  kind="confirmResetRecords"
  title={c.t('confirm.records.title')}
  body={c.t('confirm.records.body')}
  confirmLabel={c.t('confirm.records.ok')}
  onconfirm={() => {
    c.dialog = null;
    c.resetRecords();
  }}
/>
<Toasts controller={c} />
<TurnPhone controller={c} />
