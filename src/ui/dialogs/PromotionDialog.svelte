<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import type { PromotionPiece } from '../../core/types';
  import Modal from '../components/Modal.svelte';
  import Piece from '../components/Piece.svelte';

  let { controller: c }: { controller: AppController } = $props();
  const pieces: PromotionPiece[] = ['q', 'r', 'b', 'n'];
</script>

<Modal
  open={c.dialog === 'promotion'}
  labelledby="promotion-title"
  facingTop={c.dialogFlipped}
  onclose={() => c.cancelPromotion()}
>
  <div class="sheet">
    <h1 id="promotion-title">{c.t('promotion.title')}</h1>
    <div class="choices">
      {#each pieces as p, i (p)}
        <!-- svelte-ignore a11y_autofocus -->
        <button class="choice" autofocus={i === 0} onclick={() => c.choosePromotion(p)}>
          <span class="art"><Piece type={p} color={c.view.turn} /></span>
          <span>{c.t(`piece.${p}`)}</span>
        </button>
      {/each}
    </div>
  </div>
</Modal>

<style>
  .choices {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-block-start: 8px;
  }

  .choice {
    display: grid;
    justify-items: center;
    gap: 4px;
    padding: 10px 4px;
    border-radius: var(--radius);
    border: 1px solid var(--line);
    background: var(--sq-light);
    color: #1b2b34;
    font-weight: 700;
    font-size: 0.9rem;
  }

  .art {
    inline-size: 48px;
    block-size: 58px;
  }
</style>
