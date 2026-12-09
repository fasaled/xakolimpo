<script lang="ts">
  import type { AppController, OddsChoice } from '../../app/controller.svelte';
  import { ODDS, type Odds } from '../../core/position';
  import type { PieceType } from '../../core/types';
  import Icon from '../components/Icon.svelte';
  import MenuGlyph from '../components/MenuGlyph.svelte';
  import Modal from '../components/Modal.svelte';
  import Piece from '../components/Piece.svelte';

  /**
   * An odds game (PLAN.md §7 ter): who gets the advantage and how much. The other side starts
   * without that piece, as in the classic odds games. Opened from the bot's ladder, the two-player
   * start or the friend's room; any other start is set up on the free board.
   */
  let { controller: c }: { controller: AppController } = $props();

  const PIECE: Record<Odds, PieceType> = { pawn: 'p', knight: 'n', rook: 'r', queen: 'q' };

  const open = $derived(c.dialog === 'odds');
  const context = $derived(c.oddsContext);
  const friend = $derived(c.connectedFriend);
  /** A friend on an older version would start from the standard position: no odds with them. */
  const blocked = $derived(context === 'remote' && !c.peerTakesPositions);
  const choice = $derived(c.oddsChoice);

  const receivers = $derived<{ value: OddsChoice['receiver'] | null; label: string }[]>([
    { value: null, label: c.t('odds.nobody') },
    {
      value: 'player',
      label: context === 'local' ? c.t('color.w') : c.t('odds.you'),
    },
    {
      value: 'rival',
      label:
        context === 'local'
          ? c.t('color.b')
          : context === 'remote'
            ? friend
              ? c.friendName(friend)
              : c.t('remote.rival')
            : c.t('odds.bot'),
    },
  ]);

  function setReceiver(receiver: OddsChoice['receiver'] | null) {
    c.setOdds(receiver ? { receiver, odds: choice?.odds ?? 'pawn' } : null);
  }
</script>

<Modal {open} labelledby="odds-title" onclose={() => c.closeOdds()}>
  <div class="sheet">
    <h1 id="odds-title">{c.t('odds.title')}</h1>
    <button class="icon-button bare close" aria-label={c.t('game.close')} onclick={() => c.closeOdds()}>
      <Icon name="close" />
    </button>
    <p class="lead">{c.t('odds.lead')}</p>

    {#if blocked && friend}
      <p class="note" role="status">{c.t('odds.oldFriend', { name: c.friendName(friend) })}</p>
    {:else}
      <fieldset>
        <legend>{c.t('odds.receiver')}</legend>
        <div class="options three">
          {#each receivers as r (r.value ?? 'none')}
            <label class="option" class:selected={(choice?.receiver ?? null) === r.value}>
              <input
                type="radio"
                name="odds-receiver"
                checked={(choice?.receiver ?? null) === r.value}
                onchange={() => setReceiver(r.value)}
              />
              {r.label}
            </label>
          {/each}
        </div>
      </fieldset>

      {#if choice}
        <fieldset>
          <legend>{c.t('odds.amount')}</legend>
          <div class="options two">
            {#each ODDS as odds (odds)}
              <label class="option amount" class:selected={choice.odds === odds}>
                <input
                  type="radio"
                  name="odds-amount"
                  checked={choice.odds === odds}
                  onchange={() => c.setOdds({ ...choice, odds })}
                />
                <span class="piece" aria-hidden="true"><Piece type={PIECE[odds]} color="w" /></span>
                {c.t(`odds.${odds}`)}
              </label>
            {/each}
          </div>
        </fieldset>
      {/if}
    {/if}

    <div class="actions">
      <button class="btn" onclick={() => c.openEditor()}>
        <MenuGlyph kind="editor" />
        <span>{c.t('odds.custom')}<small>{c.t('odds.customHint')}</small></span>
      </button>
      <!-- svelte-ignore a11y_autofocus -->
      <button class="btn primary center" autofocus onclick={() => c.closeOdds()}>{c.t('clock.done')}</button>
    </div>
  </div>
</Modal>

<style>
  fieldset {
    display: grid;
    gap: 6px;
    margin: 4px 0 0;
    padding: 0;
    border: 0;
    min-inline-size: 0;
  }

  legend {
    margin-block-end: 6px;
    font-weight: 700;
    color: var(--muted);
  }

  .options {
    display: grid;
    gap: 6px;
  }

  .options.three {
    grid-template-columns: repeat(3, 1fr);
  }

  .options.two {
    grid-template-columns: repeat(2, 1fr);
  }

  /* The clock sheet's choices: filled when chosen. */
  .option {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-block-size: var(--target-size);
    padding: 4px 10px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    font-weight: 700;
    text-align: center;
    overflow-wrap: anywhere;
    cursor: pointer;
  }

  .option.amount {
    justify-content: flex-start;
    min-block-size: 52px;
  }

  .option.selected {
    background: var(--solid);
    border-color: var(--solid);
    color: var(--on-solid);
  }

  .option:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .piece {
    flex: none;
    inline-size: 26px;
    block-size: 31px;
  }

  .note {
    color: var(--muted);
  }

  .actions :global(.btn > .glyph) {
    margin-inline-start: -4px;
  }
</style>
