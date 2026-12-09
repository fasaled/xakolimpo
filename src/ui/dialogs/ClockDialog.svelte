<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import { TIME_CONTROLS, type TimeCategory } from '../../core/clock';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';

  /**
   * Choosing the clock: from the bot's ladder ("clock") or before a two-player game, where it
   * also starts the game ("localStart"). The choice is remembered for next time.
   */
  let { controller: c }: { controller: AppController } = $props();

  const open = $derived(c.dialog === 'clock' || c.dialog === 'localStart');
  const starting = $derived(c.dialog === 'localStart');
  const chosen = $derived(c.clockChoice?.id ?? 'none');

  const CATEGORIES: TimeCategory[] = ['bullet', 'blitz', 'rapid', 'classical'];
  const groups = CATEGORIES.map((category) => ({
    category,
    controls: TIME_CONTROLS.filter((t) => t.category === category),
  }));

  function choose(id: string) {
    c.setClockChoice(id === 'none' ? null : id);
  }
</script>

<Modal {open} labelledby="clock-title" onclose={() => (c.dialog = null)}>
  <div class="sheet">
    <h1 id="clock-title">{starting ? c.t('local.title') : c.t('clock.title')}</h1>
    <button class="icon-button bare close" aria-label={c.t('game.close')} onclick={() => (c.dialog = null)}>
      <Icon name="close" />
    </button>
    <p class="lead">{c.t('clock.lead')}</p>
    <fieldset>
      <legend class="visually-hidden">{c.t('clock.label')}</legend>
      <label class="option none" class:selected={chosen === 'none'}>
        <input
          type="radio"
          name="clock"
          value="none"
          checked={chosen === 'none'}
          onchange={() => choose('none')}
        />
        {c.t('clock.none')}
      </label>
      {#each groups as g (g.category)}
        <div class="group">
          <span class="category" aria-hidden="true">{c.t(`clock.${g.category}`)}</span>
          <div class="options">
            {#each g.controls as t (t.id)}
              <label class="option" class:selected={chosen === t.id}>
                <input
                  type="radio"
                  name="clock"
                  value={t.id}
                  checked={chosen === t.id}
                  aria-label="{c.t(`clock.${g.category}`)} {t.id}"
                  onchange={() => choose(t.id)}
                />
                {t.id}
              </label>
            {/each}
          </div>
        </div>
      {/each}
    </fieldset>
    <div class="actions">
      {#if starting}
        <button class="btn" onclick={() => c.openOdds()}>
          <Icon name="odds" />
          <span>{c.t('odds.label')}<small>{c.oddsLabel()}</small></span>
        </button>
        <!-- svelte-ignore a11y_autofocus -->
        <button class="btn primary center" autofocus onclick={() => c.startLocalGame()}>
          {c.t('local.start')}
        </button>
      {:else}
        <!-- svelte-ignore a11y_autofocus -->
        <button class="btn primary center" autofocus onclick={() => (c.dialog = null)}>
          {c.t('clock.done')}
        </button>
      {/if}
    </div>
  </div>
</Modal>

<style>
  fieldset {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    border: 0;
    min-inline-size: 0;
  }

  .group {
    display: grid;
    grid-template-columns: 5.5rem 1fr;
    align-items: center;
    gap: 8px;
  }

  .category {
    font-weight: 700;
    color: var(--muted);
  }

  .options {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .option {
    position: relative;
    display: grid;
    place-items: center;
    min-inline-size: 3.6rem;
    min-block-size: var(--target-size);
    padding-inline: 10px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }

  .option.none {
    justify-self: stretch;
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
</style>
