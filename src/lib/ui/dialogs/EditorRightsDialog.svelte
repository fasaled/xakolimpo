<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import { enPassantSquares, possibleCastling, type Castling } from '../../core/position';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';

  /**
   * The free board's castling rights and en passant square. Only what the placement allows can be
   * turned on; a right asked for comes back by itself when king and rook are home again.
   */
  let { controller: c }: { controller: AppController } = $props();

  const setup = $derived(c.editor);
  const possible = $derived(possibleCastling(setup.board));
  const epSquares = $derived(enPassantSquares(setup));

  function toggle(key: keyof Castling) {
    const on = setup.castling[key] && possible[key];
    c.setEditor({ ...setup, castling: { ...setup.castling, [key]: !on } });
  }
</script>

<Modal open={c.dialog === 'editorRights'} labelledby="rights-title" onclose={() => (c.dialog = null)}>
  <div class="sheet">
    <h1 id="rights-title">{c.t('editor.rights')}</h1>
    <button class="icon-button bare close" aria-label={c.t('game.close')} onclick={() => (c.dialog = null)}>
      <Icon name="close" />
    </button>
    <p class="lead">{c.t('editor.rightsLead')}</p>

    <fieldset>
      <legend>{c.t('editor.castling')}</legend>
      <div class="options">
        {#each ['K', 'Q', 'k', 'q'] as const as key (key)}
          {@const on = setup.castling[key] && possible[key]}
          <button
            class="chip"
            class:on
            aria-pressed={on}
            disabled={!possible[key]}
            onclick={() => toggle(key)}
          >
            {c.t(`editor.castle.${key}`)}
          </button>
        {/each}
      </div>
    </fieldset>

    {#if epSquares.length > 0}
      <fieldset>
        <legend>{c.t('editor.enPassant')}</legend>
        <div class="options">
          <button
            class="chip"
            class:on={!setup.enPassant}
            aria-pressed={!setup.enPassant}
            onclick={() => c.setEditor({ ...setup, enPassant: null })}
          >
            {c.t('editor.enPassantNone')}
          </button>
          {#each epSquares as square (square)}
            <button
              class="chip"
              class:on={setup.enPassant === square}
              aria-pressed={setup.enPassant === square}
              onclick={() => c.setEditor({ ...setup, enPassant: square })}
            >
              {square}
            </button>
          {/each}
        </div>
      </fieldset>
    {/if}

    <div class="actions">
      <!-- svelte-ignore a11y_autofocus -->
      <button class="btn primary center" autofocus onclick={() => (c.dialog = null)}>
        {c.t('clock.done')}
      </button>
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
    grid-template-columns: repeat(2, 1fr);
    gap: 6px;
  }

  /* The clock sheet's choices: filled when on. */
  .chip {
    min-block-size: var(--target-size);
    padding: 4px 10px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .chip.on {
    background: var(--solid);
    border-color: var(--solid);
    color: var(--on-solid);
  }

  .chip:disabled {
    opacity: 0.45;
  }

  .chip:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
</style>
