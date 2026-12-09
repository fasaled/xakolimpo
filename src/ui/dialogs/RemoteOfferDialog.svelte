<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import Modal from '../components/Modal.svelte';
  import Piece from '../components/Piece.svelte';
  import StaticBoard from '../components/StaticBoard.svelte';
  import { piecesFromFen } from '../../core/archive';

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

  /** The pieces of the position proposed, if it is not the standard start. */
  const startPieces = $derived(game?.fen ? piecesFromFen(game.fen).map((p, id) => ({ ...p, id })) : null);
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
      {#if startPieces}
        <div class="card">
          <span class="thumb"><StaticBoard pieces={startPieces} flipped={mine === 'b'} /></span>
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
