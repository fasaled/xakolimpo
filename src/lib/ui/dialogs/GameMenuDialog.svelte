<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import Icon from '../components/Icon.svelte';
  import MenuGlyph from '../components/MenuGlyph.svelte';
  import Modal from '../components/Modal.svelte';

  let { controller: c }: { controller: AppController } = $props();
  const over = $derived(c.view.outcome !== null);
  /** Table mode: settings, restarting and leaving belong to the phone's owner (the bottom player). */
  const owner = $derived(!c.dialogFlipped);
  const winnerKey = $derived(c.resigningSide === 'w' ? 'over.blackWins' : 'over.whiteWins');
  // The menu pauses the game, except between two devices: the other side plays on.
  const status = $derived(over ? 'game.finished' : c.mode === 'remote' ? 'game.live' : 'game.paused');
</script>

<Modal
  open={c.dialog === 'gameMenu'}
  labelledby="game-menu-title"
  facingTop={c.dialogFlipped}
  onclose={() => (c.dialog = null)}
>
  <div class="sheet">
    <p class="eyebrow">{c.t(status)}</p>
    <h1 id="game-menu-title">
      {c.tableMode ? c.t('game.menuOf', { side: c.sideName(c.dialogSide) }) : c.t('game.menu')}
    </h1>
    <div class="actions">
      {#if over}
        <!-- A finished game is not paused: the way back is to its result (review, play again). -->
        <!-- svelte-ignore a11y_autofocus -->
        <button class="btn primary" autofocus onclick={() => c.openDialog('gameOver')}>
          <MenuGlyph kind="continue" /><span>{c.t('game.showResult')}</span>
        </button>
      {:else}
        <!-- svelte-ignore a11y_autofocus -->
        <button class="btn primary" autofocus onclick={() => (c.dialog = null)}>
          <MenuGlyph kind="continue" /><span>{c.t('game.resume')}</span>
        </button>
      {/if}
      {#if c.tableMode}
        <button class="btn" disabled={!c.canUndo || over} onclick={() => c.undo()}>
          <Icon name="undo" />
          <span>
            {c.t('game.undoLast')}
            {#if c.lastSan}<small>{c.t('game.undoHint', { san: c.lastSan })}</small>{/if}
          </span>
        </button>
        <button class="btn" onclick={() => c.openDialog('history')}>
          <Icon name="list" /><span>{c.t('game.moves')}</span>
        </button>
      {/if}
      {#if !c.tableMode}
        {@const current = c.settings.view === 'perspective' ? 'view.perspective' : 'view.flat'}
        {@const other = c.settings.view === 'perspective' ? 'view.flat' : 'view.perspective'}
        <button class="btn" onclick={() => c.toggleView()}>
          <Icon name="view" />
          <span>
            {c.t('game.view', { view: c.t(current).toLocaleLowerCase(c.locale) })}
            <small>{c.t('game.viewHint', { other: c.t(other).toLocaleLowerCase(c.locale) })}</small>
          </span>
        </button>
      {/if}
      {#if c.mode === 'practice'}
        <button class="btn" onclick={() => c.flipBoard()}>
          <Icon name="flip" /><span>{c.t('game.flip')}</span>
        </button>
        <button class="btn" onclick={() => c.editPosition()}>
          <Icon name="edit" />
          <span>{c.t('game.editPosition')}<small>{c.t('game.editPositionHint')}</small></span>
        </button>
      {/if}
      {#if owner}
        <button class="btn" onclick={() => c.openDialog('settings')}>
          <Icon name="settings" /><span>{c.t('menu.settings')}</span>
        </button>
      {/if}
      {#if c.mode === 'remote' && !over}
        <button class="btn" disabled={!c.canOfferDraw} onclick={() => c.offer('draw')}>
          <Icon name="draw" />
          <span>{c.t('remote.offerDraw')}<small>{c.t('remote.offerDrawHint')}</small></span>
        </button>
      {/if}
      {#if owner && c.mode !== 'remote'}
        <button class="btn" onclick={() => c.openDialog('confirmRestart')}>
          <Icon name="restart" /><span>{c.t('game.restart')}</span>
        </button>
      {/if}
      {#if !over && c.mode !== 'practice'}
        <button class="btn danger" onclick={() => c.openDialog('confirmResign')}>
          <Icon name="flag" />
          <span>{c.t('game.resignSide')}<small>{c.t(winnerKey)}</small></span>
        </button>
      {/if}
      {#if owner}
        <button class="btn" onclick={() => c.goToMenu()}>
          <Icon name="exit" />
          <span>
            {c.t('game.exit')}{#if !over}<small>{c.t('game.exitHint')}</small>{/if}
          </span>
        </button>
      {/if}
    </div>
  </div>
</Modal>

<style>
  /* Line icons take the same slot as the chess glyph, so every title lines up. */
  .sheet :global(.btn > .icon) {
    box-sizing: content-box;
    padding: 8px;
  }
</style>
