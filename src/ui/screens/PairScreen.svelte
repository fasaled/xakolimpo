<script lang="ts">
  import { untrack } from 'svelte';
  import type { AppController } from '../../app/controller.svelte';
  import { MAX_NAME } from '../../core/friends';
  import type { ColorChoice } from '../../core/persistence';
  import Icon from '../components/Icon.svelte';
  import PairDuo from '../components/PairDuo.svelte';
  import Piece from '../components/Piece.svelte';
  import QrCode from '../components/QrCode.svelte';
  import Scanner from '../components/Scanner.svelte';
  import StaticBoard from '../components/StaticBoard.svelte';
  import { piecesFromFen } from '../../core/archive';

  /**
   * Pairing two devices and the room once connected (PLAN.md §7 bis). Each step shows who does
   * what (two phones: who shows, who scans), one thing to read and one main button at the bottom.
   * Each player writes their own name before showing their code; it is kept for next time.
   */
  let { controller: c }: { controller: AppController } = $props();
  const r = $derived(c.remote);

  let name = $state(untrack(() => c.settings.name));
  let color = $state<ColorChoice>(untrack(() => c.progress.lastColor));
  let copied = $state(false);

  const colors: { value: ColorChoice; label: () => string }[] = [
    { value: 'w', label: () => c.t('color.w') },
    { value: 'b', label: () => c.t('color.b') },
    { value: 'random', label: () => c.t('color.random') },
  ];

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(r.code);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {
      copied = false;
    }
  }

  /** Step 1: the invitation travels; step 2: the reply comes back. */
  const step = $derived(
    r.stage === 'invite' || r.stage === 'scanInvite' || r.stage === 'confirm'
      ? 1
      : r.stage === 'scanReply' || r.stage === 'reply' || r.stage === 'connecting'
        ? 2
        : 0,
  );
  const again = $derived(c.friends.find((f) => f.key === c.pairWith) ?? null);
  const friend = $derived(c.connectedFriend);
  const positionPieces = $derived(
    c.roomStart ? piecesFromFen(c.roomStart).map((p, id) => ({ ...p, id })) : [],
  );
  const lostFriend = $derived(c.friends.find((f) => f.key === r.peer?.key) ?? null);
  /** The other person's name once known (re-pairing, or read from their code). */
  const them = $derived(
    r.pending?.name || (again ? c.friendName(again) : '') || r.peer?.name || c.t('pair.them'),
  );
  const title = $derived(
    friend && r.stage === 'connected'
      ? c.friendName(friend)
      : again
        ? c.t('pair.again', { name: c.friendName(again) })
        : c.t('pair.title'),
  );
  const nameOk = $derived(name.trim().length > 0);
</script>

<main class="pair">
  <header class="bar">
    <button class="icon-button bare" aria-label={c.t('setup.back')} onclick={() => c.leavePair()}>
      <Icon name="back" />
    </button>
    <h1>{title}</h1>
  </header>

  <div class="body">
    {#if step}
      <p class="step">
        <span class="dots" aria-hidden="true">
          <span class="on"></span><span class:on={step === 2}></span>
        </span>
        {c.t(step === 2 ? 'pair.step2' : 'pair.step1')}
      </p>
    {/if}

    {#if r.stage === 'name'}
      <PairDuo controller={c} mine="shows" {them} />
      <h2>{c.t('pair.nameTitle')}</h2>
      <p class="lead">
        {again ? c.t('pair.againLead', { name: c.friendName(again) }) : c.t('pair.nameLead')}
      </p>
      {@render nameField()}
    {:else if r.stage === 'invite' || r.stage === 'reply'}
      <PairDuo controller={c} mine="shows" {them} />
      <h2>{r.stage === 'invite' ? c.t('pair.inviteTitle') : c.t('pair.replyTitle', { name: them })}</h2>
      <div class="qr"><QrCode text={r.code} label={c.t('pair.qrLabel')} /></div>
      {#if r.stage === 'invite'}
        <p class="lead">{c.t('pair.inviteHint')}</p>
      {:else}
        <p class="waiting" role="status">
          <span class="spinner" aria-hidden="true"></span>{c.t('pair.waiting')}
        </p>
      {/if}
      <button class="link" onclick={() => void copy()}>{c.t(copied ? 'pair.copied' : 'pair.copy')}</button>
    {:else if r.stage === 'scanReply' || r.stage === 'scanInvite'}
      <PairDuo controller={c} mine="scans" {them} />
      <h2>{c.t(r.stage === 'scanReply' ? 'pair.scanReplyTitle' : 'pair.scanInviteTitle')}</h2>
      <Scanner
        controller={c}
        oncode={(text) => (r.stage === 'scanReply' ? r.submitReply(text) : r.readInvite(text))}
      />
    {:else if r.stage === 'confirm' && r.pending}
      {@render person(r.pending.name || c.t('pair.them'), null)}
      <h2>{c.t('pair.confirmTitle', { name: them })}</h2>
      <p class="lead">{c.t('pair.confirmLead')}</p>
      {@render nameField()}
    {:else if r.stage === 'connecting'}
      <p class="waiting big" role="status">
        <span class="spinner" aria-hidden="true"></span>{c.t('pair.connecting')}
      </p>
    {:else if r.stage === 'connected' && friend}
      {@render person(c.friendName(friend), 'online')}
      {#if c.outgoingGame}
        <p class="waiting big" role="status">
          <span class="spinner" aria-hidden="true"></span>{c.t('room.waiting', {
            name: c.friendName(friend),
          })}
        </p>
      {:else}
        <p class="lead">{c.t('room.lead')}</p>
        <fieldset class="colors">
          <legend>{c.t('setup.color')}</legend>
          <div class="segmented">
            {#each colors as option (option.value)}
              <label class:selected={color === option.value}>
                <input type="radio" name="color" value={option.value} bind:group={color} />
                {#if option.value === 'random'}
                  <Icon name="shuffle" size={20} />
                {:else}
                  <span class="king"><Piece type="k" color={option.value} /></span>
                {/if}
                {option.label()}
              </label>
            {/each}
          </div>
        </fieldset>
        <button class="btn" onclick={() => c.openDialog('clock', 'w')}>
          <Icon name="clock" />
          <span>{c.t('clock.label')}<small>{c.clockChoice?.id ?? c.t('clock.none')}</small></span>
        </button>
        {#if c.roomStart}
          <!-- A free-board position replaces the advantage: it already says where each piece is. -->
          <div class="position">
            <span class="thumb"><StaticBoard pieces={positionPieces} /></span>
            <span class="text"><b>{c.t('room.position')}</b><small>{c.t('room.positionHint')}</small></span>
            <button
              class="icon-button bare"
              aria-label={c.t('room.positionRemove')}
              onclick={() => (c.roomStart = null)}
            >
              <Icon name="close" />
            </button>
          </div>
        {:else}
          <button class="btn" onclick={() => c.openOdds()}>
            <Icon name="odds" />
            <span>{c.t('odds.label')}<small>{c.oddsLabel()}</small></span>
          </button>
        {/if}
      {/if}
      {#if c.remoteNotice}<p class="notice" role="status">{c.remoteNoticeText}</p>{/if}
    {:else if r.stage === 'lost'}
      {@render person(lostFriend ? c.friendName(lostFriend) : them, 'offline')}
      <h2>{c.t('room.lost', { name: lostFriend ? c.friendName(lostFriend) : them })}</h2>
      <p class="lead">{c.t('room.lostHint')}</p>
    {/if}

    {#if r.error}
      <div class="error" role="alert">
        <p>{c.t(r.error)}</p>
        {#if r.stage !== 'scanReply' && r.stage !== 'scanInvite' && r.stage !== 'confirm'}
          <button class="btn center" onclick={() => c.openPair(c.pairWith)}>{c.t('pair.retry')}</button>
        {/if}
      </div>
    {/if}
  </div>

  <footer class="foot">
    {#if r.stage === 'name'}
      <button class="btn primary center" disabled={r.busy || !nameOk} onclick={() => c.showInvite(name)}>
        {c.t('pair.create')}
      </button>
      {#if again}
        <button class="btn center" onclick={() => r.reset('scanInvite')}>
          <Icon name="scan" /><span>{c.t('pair.scanTheirs')}</span>
        </button>
      {/if}
    {:else if r.stage === 'invite'}
      <p class="next">{c.t('pair.inviteNext')}</p>
      <button class="btn primary center" onclick={() => (r.stage = 'scanReply')}>
        <Icon name="scan" /><span>{c.t('pair.scanReply')}</span>
      </button>
    {:else if r.stage === 'confirm'}
      <button class="btn primary center" disabled={r.busy || !nameOk} onclick={() => c.acceptInvite(name)}>
        {c.t('pair.accept')}
      </button>
    {:else if r.stage === 'connected' && friend}
      {#if c.outgoingGame}
        <button class="btn center" onclick={() => c.cancelProposal()}>{c.t('room.cancel')}</button>
      {:else}
        <button
          class="btn primary center"
          onclick={() =>
            c.proposeGame(color, c.clockChoice?.id ?? null, c.roomStart ? { fen: c.roomStart } : undefined)}
        >
          <Icon name="play" /><span>{c.t('room.propose')}</span>
        </button>
      {/if}
      <button class="link" onclick={() => c.disconnect()}>{c.t('room.disconnect')}</button>
    {:else if r.stage === 'lost'}
      <button class="btn primary center" onclick={() => c.openPair(r.peer?.key ?? null)}>
        <Icon name="link" /><span>{c.t('room.pairAgain')}</span>
      </button>
    {/if}
  </footer>
</main>

{#snippet nameField()}
  <label class="field">
    <span>{c.t('pair.nameLabel')}</span>
    <input
      type="text"
      bind:value={name}
      maxlength={MAX_NAME}
      autocomplete="nickname"
      enterkeyhint="go"
      onkeydown={(e) => {
        if (e.key !== 'Enter' || !nameOk) return;
        if (r.stage === 'confirm') c.acceptInvite(name);
        else c.showInvite(name);
      }}
    />
  </label>
{/snippet}

{#snippet person(who: string, status: 'online' | 'offline' | null)}
  <div class="person">
    <span class="avatar" aria-hidden="true">{Array.from(who)[0]?.toLocaleUpperCase(c.locale) ?? '?'}</span>
    <span class="who">
      <strong>{who}</strong>
      {#if status}
        <span class="status {status}">
          <span class="dot" aria-hidden="true"></span>{c.t(
            status === 'online' ? 'room.connected' : 'friends.offline',
          )}
        </span>
      {/if}
    </span>
  </div>
{/snippet}

<style>
  .pair {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    inline-size: min(100%, 32rem);
    margin-inline: auto;
    padding: calc(var(--safe-top) + 8px) calc(var(--safe-right) + 16px) calc(var(--safe-bottom) + 16px)
      calc(var(--safe-left) + 16px);
    overflow-y: auto;
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-inline-start: -8px;
  }

  .bar h1 {
    font-size: 1.4rem;
  }

  .body {
    display: grid;
    gap: 14px;
    align-content: start;
  }

  h2 {
    margin: 0;
    font-size: 1.25rem;
    line-height: 1.3;
    text-align: center;
    text-wrap: balance;
  }

  .lead,
  .next,
  .note {
    margin: 0;
    color: var(--muted);
    text-align: center;
    text-wrap: pretty;
  }

  .next {
    color: var(--ink);
    font-weight: 700;
  }

  .note {
    font-size: 0.9rem;
  }

  .step {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    margin: 0;
    font-weight: 800;
    font-size: 0.85rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--primary);
  }

  .dots {
    display: inline-flex;
    gap: 6px;
  }

  .dots span {
    inline-size: 22px;
    block-size: 6px;
    border-radius: 3px;
    background: var(--line);
  }

  .dots span.on {
    background: var(--primary);
  }

  .actions {
    display: grid;
    gap: 10px;
  }

  .colors {
    margin: 0;
    padding: 0;
    border: 0;
  }

  .colors legend {
    font-weight: 700;
    margin-block-end: 6px;
  }

  .segmented {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }

  .segmented label {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-block-size: 48px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    font-weight: 700;
    cursor: pointer;
  }

  .segmented input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .segmented label.selected {
    background: var(--solid);
    border-color: var(--solid);
    color: var(--on-solid);
  }

  .segmented label:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .king {
    inline-size: 20px;
    block-size: 24px;
  }

  .king.big {
    inline-size: 44px;
    block-size: 52px;
    flex: none;
  }

  .waiting {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    margin: 0;
    color: var(--muted);
    font-weight: 700;
  }

  .spinner {
    inline-size: 16px;
    block-size: 16px;
    border-radius: 50%;
    border: 2px solid var(--line);
    border-block-start-color: var(--primary);
    animation: spin 0.9s linear infinite;
  }

  @keyframes spin {
    to {
      rotate: 1turn;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation-duration: 3s;
    }
  }

  .link {
    justify-self: center;
    min-block-size: var(--target-size);
    padding-inline: 12px;
    border: 0;
    background: none;
    color: var(--primary);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }

  .error {
    display: grid;
    gap: 10px;
    padding: 12px 14px;
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--danger) 10%, var(--surface));
    border: 1px solid color-mix(in srgb, var(--danger) 35%, var(--line));
  }

  .error p {
    margin: 0;
  }

  .pair {
    padding-block-end: calc(var(--safe-bottom) + 12px);
  }

  .body {
    flex: 1;
    min-block-size: 0;
    overflow-y: auto;
    /* Room on the sides for focus rings, which a scrolling box would cut. */
    padding: 4px 8px 12px;
    margin-inline: -8px;
  }

  .foot {
    display: grid;
    gap: 8px;
  }

  .foot:empty {
    display: none;
  }

  .qr {
    justify-self: center;
    inline-size: min(100%, 17rem);
    padding: 10px;
    border-radius: calc(var(--radius) + 6px);
    background: var(--surface);
    border: 1px solid var(--line);
    box-shadow: var(--lift);
  }

  .field {
    display: grid;
    gap: 6px;
    font-weight: 700;
  }

  .field input {
    min-block-size: 52px;
    padding-inline: 14px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: 1.1rem;
    font-weight: 600;
  }

  .field input:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 1px;
    border-color: var(--primary);
  }

  .person {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;
    border-radius: var(--radius);
    background: var(--surface);
    border: 1px solid var(--line);
    box-shadow: var(--lift);
  }

  .avatar {
    display: grid;
    place-items: center;
    inline-size: 48px;
    block-size: 48px;
    flex: none;
    border-radius: 50%;
    background: var(--primary-soft);
    color: var(--primary);
    font-family: var(--font-display, inherit);
    font-size: 1.4rem;
    font-weight: 800;
  }

  .who {
    display: grid;
    gap: 2px;
    min-inline-size: 0;
  }

  .who strong {
    font-size: 1.15rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.9rem;
    color: var(--muted);
  }

  .status .dot {
    inline-size: 9px;
    block-size: 9px;
    border-radius: 50%;
    background: var(--muted);
    opacity: 0.6;
  }

  .status.online {
    color: var(--ink);
    font-weight: 700;
  }

  .status.online .dot {
    background: var(--cls-best);
    opacity: 1;
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--cls-best) 25%, transparent);
  }

  .waiting.big {
    padding-block: 18px;
    font-size: 1.05rem;
  }

  .notice {
    margin: 0;
    padding: 10px 14px;
    border-radius: var(--radius);
    background: var(--surface-2);
    text-align: center;
  }

  /* The free-board position to propose, with a thumbnail of it. */
  .position {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 8px 8px 12px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--lift);
    text-align: start;
  }

  .position .thumb {
    flex: none;
    inline-size: 48px;
    block-size: 48px;
  }

  .position .text {
    flex: 1;
    display: grid;
    gap: 2px;
  }

  .position small {
    color: var(--muted);
    font-size: 0.88rem;
  }
</style>
