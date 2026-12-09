<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import { MAX_NAME, type Friend } from '../../core/friends';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';

  /**
   * The people played with on other devices (PLAN.md §7 bis, "Amigos"): who is connected now, who
   * must be paired again, their unfinished games. They can be renamed and deleted like games.
   */
  let { controller: c }: { controller: AppController } = $props();

  let renaming = $state<Friend | null>(null);
  let alias = $state('');

  const selection = $derived(c.friendSelection);
  const allSelected = $derived(c.friends.length > 0 && selection.length === c.friends.length);

  function open(f: Friend): void {
    if (c.isReachable(f)) c.openRoom();
    else c.openPair(f.key);
  }

  function startRename(f: Friend): void {
    renaming = f;
    alias = c.friendName(f);
  }

  function saveRename(): void {
    if (renaming) c.renameFriend(renaming.key, alias);
    renaming = null;
  }

  function pending(f: Friend): string {
    const moves = f.game?.game.moves.length ?? 0;
    return moves > 0 ? c.t('friends.pending', { n: Math.floor(moves / 2) + 1 }) : '';
  }
</script>

<main class="friends">
  <header class="bar">
    <button class="icon-button bare" aria-label={c.t('setup.back')} onclick={() => c.goToMenu()}>
      <Icon name="back" />
    </button>
    <h1>{c.t('friends.title')}</h1>
    {#if c.friends.length > 0}
      <button class="text-button" onclick={() => (c.selectingFriends = !c.selectingFriends)}>
        {c.t(c.selectingFriends ? 'friends.cancel' : 'friends.select')}
      </button>
    {/if}
  </header>

  <div class="scroll">
    {#if c.friends.length === 0}
      <p class="empty">{c.t('friends.empty')}</p>
    {:else}
      <ul class="list" aria-label={c.t('friends.title')}>
        {#each c.friends as f (f.key)}
          {@const name = c.friendName(f)}
          <li class="row" class:checked={selection.includes(f.key)}>
            {#if c.selectingFriends}
              <label class="main">
                <input
                  type="checkbox"
                  checked={selection.includes(f.key)}
                  onchange={() => c.toggleFriend(f.key)}
                  aria-label={name}
                />
                {@render body(f, name)}
              </label>
            {:else}
              <button class="main" onclick={() => open(f)}>{@render body(f, name)}</button>
              <button
                class="icon-button bare tool"
                aria-label="{c.t('friends.rename')}: {name}"
                onclick={() => startRename(f)}
              >
                <Icon name="edit" />
              </button>
              <button
                class="icon-button bare tool"
                aria-label="{c.t('friends.deleteOne')}: {name}"
                onclick={() => c.removeFriends([f.key])}
              >
                <Icon name="trash" />
              </button>
            {/if}
          </li>
        {/each}
      </ul>
      <p class="note">{c.t('friends.deleteNote')}</p>
    {/if}
  </div>

  {#if c.selectingFriends}
    <div class="foot two">
      <button
        class="btn center"
        aria-pressed={allSelected}
        onclick={() => (c.friendSelection = allSelected ? [] : c.friends.map((f) => f.key))}
      >
        {c.t('friends.selectAll')}
      </button>
      <button
        class="btn danger center"
        disabled={selection.length === 0}
        onclick={() => c.removeFriends([...selection])}
      >
        <Icon name="trash" />{c.t('friends.delete', { n: selection.length })}
      </button>
    </div>
  {:else}
    <div class="foot two">
      <button class="btn center" onclick={() => c.openPair()}>
        <Icon name="link" /><span>{c.t('two.invite')}</span>
      </button>
      <button class="btn center" onclick={() => c.openJoin()}>
        <Icon name="scan" /><span>{c.t('two.join')}</span>
      </button>
    </div>
  {/if}
</main>

<Modal open={renaming !== null} labelledby="rename-title" onclose={() => (renaming = null)}>
  <form
    class="sheet"
    onsubmit={(e) => {
      e.preventDefault();
      saveRename();
    }}
  >
    <h1 id="rename-title">{c.t('friends.rename')}</h1>
    {#if renaming}
      <p class="lead">{c.t('friends.renameLead', { name: renaming.name || c.t('remote.rival') })}</p>
    {/if}
    <!-- svelte-ignore a11y_autofocus -->
    <input
      class="input"
      type="text"
      bind:value={alias}
      maxlength={MAX_NAME}
      autofocus
      aria-labelledby="rename-title"
    />
    <div class="actions">
      <button class="btn primary center" type="submit">{c.t('friends.save')}</button>
    </div>
  </form>
</Modal>

{#snippet body(f: Friend, name: string)}
  <span class="avatar" aria-hidden="true">{Array.from(name)[0]?.toLocaleUpperCase(c.locale) ?? '?'}</span>
  <span class="text">
    <span class="name">{name}</span>
    <span class="meta" class:online={c.isReachable(f)}>
      <span class="dot" aria-hidden="true"></span>{c.t(
        c.isReachable(f) ? 'friends.online' : 'friends.offline',
      )}
    </span>
    {#if pending(f)}<span class="pending">{pending(f)}</span>{/if}
  </span>
{/snippet}

<style>
  .friends {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    inline-size: min(100%, 36rem);
    margin-inline: auto;
    padding: calc(var(--safe-top) + 8px) calc(var(--safe-right) + 16px) calc(var(--safe-bottom) + 16px)
      calc(var(--safe-left) + 16px);
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-inline-start: -8px;
  }

  .bar h1 {
    flex: 1;
    font-size: 1.4rem;
  }

  .text-button {
    min-block-size: var(--target-size);
    padding-inline: 10px;
    border: 0;
    background: none;
    color: var(--primary);
    font-weight: 700;
  }

  .scroll {
    flex: 1;
    min-block-size: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: grid;
    align-content: start;
    gap: 12px;
  }

  .empty {
    margin-block: 30vh 0;
    text-align: center;
    color: var(--muted);
  }

  .list {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .row {
    display: flex;
    align-items: center;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }

  .row.checked {
    border-color: var(--primary);
    box-shadow: inset 0 0 0 1px var(--primary);
  }

  .main {
    flex: 1;
    min-inline-size: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
  }

  .main input {
    inline-size: 22px;
    block-size: 22px;
    flex: none;
    accent-color: var(--primary);
  }

  .avatar {
    display: grid;
    place-items: center;
    inline-size: 42px;
    block-size: 42px;
    flex: none;
    border-radius: 50%;
    background: var(--primary-soft);
    color: var(--primary);
    font-size: 1.2rem;
    font-weight: 800;
  }

  .text {
    display: grid;
    gap: 2px;
    min-inline-size: 0;
  }

  .name {
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .meta {
    display: flex;
    align-items: baseline;
    gap: 6px;
    color: var(--muted);
    font-size: 0.85rem;
  }

  .pending {
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--primary);
  }

  .dot {
    inline-size: 8px;
    block-size: 8px;
    flex: none;
    align-self: center;
    border-radius: 50%;
    background: var(--muted);
    opacity: 0.5;
  }

  .meta.online {
    color: var(--ink);
    font-weight: 700;
  }

  .meta.online .dot {
    background: var(--cls-best);
    opacity: 1;
  }

  .tool {
    color: var(--muted);
  }

  .tool:last-child {
    margin-inline-end: 4px;
  }

  .note {
    margin: 0;
    font-size: 0.85rem;
    color: var(--muted);
    text-align: center;
    text-wrap: pretty;
  }

  .foot.two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .input {
    min-block-size: 52px;
    padding-inline: 14px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: 1.1rem;
  }

  .lead {
    margin: 0;
    color: var(--muted);
  }
</style>
