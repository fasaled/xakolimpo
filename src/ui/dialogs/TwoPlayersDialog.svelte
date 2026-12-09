<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import Icon from '../components/Icon.svelte';
  import MenuGlyph from '../components/MenuGlyph.svelte';
  import Modal from '../components/Modal.svelte';

  /** Two players: on this device (table mode) or each on their own, and the friends paired with (PLAN.md §7 bis). */
  let { controller: c }: { controller: AppController } = $props();
</script>

<Modal open={c.dialog === 'twoPlayers'} labelledby="two-title" onclose={() => (c.dialog = null)}>
  <div class="sheet">
    <h1 id="two-title">{c.t('two.title')}</h1>
    <button class="icon-button bare close" aria-label={c.t('game.close')} onclick={() => (c.dialog = null)}>
      <Icon name="close" />
    </button>
    <div class="actions">
      <!-- svelte-ignore a11y_autofocus -->
      <button class="btn" autofocus onclick={() => c.openDialog('localStart', 'w')}>
        <MenuGlyph kind="two" />
        <span>{c.t('two.here')}<small>{c.t('two.hereHint')}</small></span>
      </button>
      {#if c.connectedFriend}
        <button class="btn primary" onclick={() => c.openRoom()}>
          <Icon name="play" />
          <span>
            {c.t('two.room', { name: c.friendName(c.connectedFriend) })}<small>{c.t('two.roomHint')}</small>
          </span>
        </button>
      {/if}
      <button class="btn" onclick={() => c.openPair()}>
        <Icon name="link" />
        <span>{c.t('two.invite')}<small>{c.t('two.inviteHint')}</small></span>
      </button>
      <button class="btn" onclick={() => c.openJoin()}>
        <Icon name="scan" />
        <span>{c.t('two.join')}<small>{c.t('two.joinHint')}</small></span>
      </button>
      {#if c.friends.length > 0}
        <button class="btn" onclick={() => c.openFriends()}>
          <Icon name="friends" />
          <span>{c.t('two.friends')} ({c.friends.length})<small>{c.t('two.friendsHint')}</small></span>
        </button>
      {/if}
    </div>
    <p class="note">{c.t('two.note')}</p>
  </div>
</Modal>

<style>
  .sheet :global(.btn > .icon) {
    box-sizing: content-box;
    padding: 8px;
  }

  .note {
    margin: 4px 0 0;
    font-size: 0.9rem;
    color: var(--muted);
  }
</style>
