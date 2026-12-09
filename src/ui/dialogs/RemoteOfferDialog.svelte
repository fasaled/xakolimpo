<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import Modal from '../components/Modal.svelte';
  import Piece from '../components/Piece.svelte';
  import Icon from '../components/Icon.svelte';
  import StaticBoard from '../components/StaticBoard.svelte';
  import { piecesFromFen } from '../../core/archive';
  import { oddsOf } from '../../core/position';

  /**
   * The friend proposes something: a new game (their colour and clock), carrying on the unfinished
   * one, a draw or taking back their move. Accept or decline.
   */
  let { controller: c }: { controller: AppController } = $props();
  const game = $derived(c.incomingGame);
  const what = $derived(c.incomingOffer);
  const friend = $derived(c.connectedFriend);
  const name = $derived(friend ? c.friendName(friend) : c.t('remote.rival'));
  const pendingMoves = $derived(friend?.game?.game.moves.length ?? 0);

  /** The start proposed, if not the standard one: an advantage (for whom, how much) or a position. */
  const start = $derived.by(() => {
    if (!game?.fen) return null;
    const odds = oddsOf(game.fen);
    if (!odds)
      return { kind: 'position' as const, pieces: piecesFromFen(game.fen).map((p, id) => ({ ...p, id })) };
    const mine = game.color === 'w' ? 'b' : 'w';
    const amount = c.t(`odds.${odds.odds}`).toLocaleLowerCase(c.locale);
    // The giver starts without the piece; the advantage is the other side's.
    const text =
      odds.giver === mine ? c.t('odds.forFriend', { name, amount }) : c.t('odds.forYou', { amount });
    return { kind: 'odds' as const, text };
  });
</script>

<Modal
  open={c.dialog === 'remoteOffer' && (game !== null || what !== null)}
  labelledby="offer-title"
  onclose={() => c.answerOffer(false)}
>
  <div class="sheet">
    {#if game?.resume}
      <h1 id="offer-title">{c.t('remote.offer.resume', { name })}</h1>
      <p class="lead">{c.t('remote.offer.resumeHint', { n: Math.floor(pendingMoves / 2) + 1 })}</p>
    {:else if game}
      {@const mine = game.color === 'w' ? 'b' : 'w'}
      <h1 id="offer-title">{c.t('remote.offer.game', { name })}</h1>
      <div class="card">
        <span class="king"><Piece type="k" color={mine} /></span>
        <span>
          {c.t('remote.offer.gameHint', {
            color: c.sideName(mine).toLocaleLowerCase(c.locale),
            clock: game.control ?? c.t('clock.none'),
          })}
        </span>
      </div>
      {#if start?.kind === 'odds'}
        <div class="card"><span class="mark"><Icon name="odds" /></span><span>{start.text}</span></div>
      {:else if start?.kind === 'position'}
        <div class="card">
          <span class="thumb"><StaticBoard pieces={start.pieces} flipped={mine === 'b'} /></span>
          <span>{c.t('remote.offer.position')}</span>
        </div>
      {/if}
    {:else if what}
      <h1 id="offer-title">{c.t(`remote.offer.${what}`, { name })}</h1>
      {#if what === 'undo' && c.lastSan}
        <p class="lead">{c.t('game.undoHint', { san: c.lastSan })}</p>
      {/if}
    {/if}
    <div class="actions">
      <!-- svelte-ignore a11y_autofocus -->
      <button class="btn primary center" autofocus onclick={() => c.answerOffer(true)}>
        {c.t('remote.accept')}
      </button>
      <button class="btn center" onclick={() => c.answerOffer(false)}>{c.t('remote.decline')}</button>
    </div>
  </div>
</Modal>

<style>
  .card {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    border-radius: var(--radius);
    background: var(--surface-2);
    font-weight: 700;
  }

  .mark {
    display: grid;
    place-items: center;
    inline-size: 32px;
    flex: none;
    color: var(--primary);
  }

  .thumb {
    inline-size: 48px;
    block-size: 48px;
    flex: none;
  }

  .king {
    inline-size: 32px;
    block-size: 38px;
    flex: none;
  }
</style>
