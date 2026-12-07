<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import type { PromotionPiece } from '../../core/types';
  import Modal from '../components/Modal.svelte';
  import PieceIcon from '../components/PieceIcon.svelte';

  let { controller: c }: { controller: AppController } = $props();
  const pieces: PromotionPiece[] = ['q', 'r', 'b', 'n'];
</script>

<Modal open={c.dialog === 'promotion'} labelledby="promotion-title" onclose={() => c.cancelPromotion()}>
  <div class="panel">
    <div class="greca"></div>
    <h1 id="promotion-title">{c.t('promotion.title')}</h1>
    <div class="choices">
      {#each pieces as p, i (p)}
        <!-- svelte-ignore a11y_autofocus -->
        <button class="block choice" autofocus={i === 0} onclick={() => c.choosePromotion(p)}>
          <PieceIcon type={p} color={c.view.turn} size={44} />
          <span>{c.t(`piece.${p}`)}</span>
        </button>
      {/each}
    </div>
  </div>
</Modal>

<style>
  .choices {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.6rem;
    margin-block-start: 0.75rem;
  }

  .choice {
    flex-direction: column;
    min-block-size: 96px;
  }
</style>
