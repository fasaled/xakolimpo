<script lang="ts">
  import { untrack } from 'svelte';
  import type { AppController } from '../../app/controller.svelte';
  import { LEVELS, STARTING_LEVEL, type Experience, type LevelId } from '../../core/levels';
  import type { ColorChoice } from '../../core/persistence';
  import Icon from '../components/Icon.svelte';
  import { LEVEL_PIXELS, pixelPath } from '../pixels';
  import PieceIcon from '../components/PieceIcon.svelte';

  let { controller: c }: { controller: AppController } = $props();

  // Initial choices come from the saved progress; afterwards they are local to this screen.
  let level = $state<LevelId>(untrack(() => c.progress.lastLevel));
  let color = $state<ColorChoice>(untrack(() => c.progress.lastColor));
  let recommended = $state<LevelId | null>(null);

  const experiences: Experience[] = ['learning', 'sometimes', 'often'];

  function answer(e: Experience) {
    c.answerOnboarding(e);
    level = STARTING_LEVEL[e];
    recommended = level;
  }

  const colors: { value: ColorChoice; label: () => string }[] = [
    { value: 'w', label: () => c.t('color.w') },
    { value: 'b', label: () => c.t('color.b') },
    { value: 'random', label: () => c.t('color.random') },
  ];
</script>

<main class="setup">
  <header class="bar">
    <button class="icon-button back" aria-label={c.t('setup.back')} onclick={() => c.goToMenu()}>
      <Icon name="back" size={28} />
    </button>
    <h1>{c.t('setup.title')}</h1>
  </header>

  {#if !c.progress.onboardingDone}
    <section class="panel onboarding" aria-labelledby="onboarding-q">
      <div class="greca"></div>
      <h2 id="onboarding-q">{c.t('onboarding.question')}</h2>
      <div class="answers">
        {#each experiences as e (e)}
          <button class="block wide" onclick={() => answer(e)}>{c.t(`onboarding.${e}`)}</button>
        {/each}
      </div>
    </section>
  {:else}
    <div class="scroll">
      <fieldset class="ladder">
        <legend class="visually-hidden">{c.t('setup.title')}</legend>
        {#each LEVELS as info (info.id)}
          {@const record = c.progress.levels[info.id]}
          <label
            class="rung"
            class:selected={level === info.id}
            {@attach (node) => {
              if (level === info.id) node.scrollIntoView({ block: 'center' });
            }}
          >
            <input type="radio" name="level" value={info.id} bind:group={level} />
            <span class="sigil" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 12 12" shape-rendering="crispEdges">
                <path d={pixelPath(LEVEL_PIXELS[info.id])} fill="currentColor" />
              </svg>
              <span class="num">{info.id}</span>
            </span>
            <span class="text">
              <span class="name">
                {c.levelName(info.id)}
                {#if recommended === info.id}<em class="tag">{c.t('setup.recommended')}</em>{/if}
              </span>
              <span class="desc">{c.t(`level.${info.id}.desc`)}</span>
              {#if record}
                <span class="record">
                  {c.t('setup.record', { wins: record.wins, losses: record.losses, draws: record.draws })}
                </span>
              {/if}
            </span>
            <span class="elo">{info.eloLabel}</span>
          </label>
        {/each}
      </fieldset>

      <details class="elo-info">
        <summary><Icon name="info" size={18} /> {c.t('setup.eloInfoLabel')}</summary>
        <p>{c.t('setup.eloInfo')}</p>
      </details>
    </div>

    <footer class="panel footer">
      <fieldset class="colors">
        <legend>{c.t('setup.color')}</legend>
        <div class="segmented">
          {#each colors as option (option.value)}
            <label class:selected={color === option.value}>
              <input type="radio" name="color" value={option.value} bind:group={color} />
              {#if option.value === 'random'}
                <span class="dice" aria-hidden="true">?</span>
              {:else}
                <PieceIcon type="k" color={option.value} size={22} />
              {/if}
              {option.label()}
            </label>
          {/each}
        </div>
      </fieldset>
      <button class="block primary wide start" onclick={() => c.startBotGame(level, color)}>
        <span>{c.t('setup.start')}</span>
        <small>{c.levelName(level)} {c.levelLabel(level)}</small>
      </button>
    </footer>
  {/if}
</main>

<style>
  .setup {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: calc(var(--safe-top) + 0.5rem) calc(var(--safe-right) + 0.75rem)
      calc(var(--safe-bottom) + 0.75rem) calc(var(--safe-left) + 0.75rem);
    background: var(--wash);
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    color: #fff;
  }

  .bar h1 {
    font-family: var(--font-display);
    font-size: 1.6rem;
    text-shadow: 0 3px 0 var(--obsidian);
  }

  .onboarding {
    margin-block: auto;
  }

  .onboarding h2 {
    font-family: var(--font-display);
    font-size: 1.5rem;
    margin-block-end: 1rem;
  }

  .answers {
    display: grid;
    gap: 0.6rem;
  }

  .scroll {
    flex: 1;
    min-block-size: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    touch-action: pan-y;
    padding-inline: 0.15rem;
  }

  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-inline-size: 0;
  }

  .ladder {
    display: grid;
    gap: 0.45rem;
  }

  .rung {
    display: grid;
    grid-template-columns: 2.4rem 1fr auto;
    align-items: center;
    gap: 0.7rem;
    min-block-size: 64px;
    padding: 0.55rem 0.8rem;
    background: var(--panel);
    border: 3px solid var(--obsidian);
    clip-path: var(--pixel-corners);
    cursor: pointer;
  }

  .rung.selected {
    background: #fff4d1;
    box-shadow: inset 0 0 0 3px var(--gold);
  }

  .rung:has(input:focus-visible) {
    outline: 3px solid var(--styx);
    outline-offset: -6px;
  }

  input[type='radio'] {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  /* Numbers use the legible text face: pixel digits are ambiguous (2/Z, 5/S). */
  .sigil {
    position: relative;
    display: grid;
    place-items: center;
    block-size: 2.4rem;
    font-family: var(--font-text);
    font-weight: 700;
    font-size: 1.2rem;
    color: #fff;
    background: var(--aegean);
    border: 3px solid var(--obsidian);
  }

  .num {
    position: absolute;
    inset: auto -7px -7px auto;
    min-inline-size: 1.15rem;
    padding: 0 0.2rem;
    font-size: 0.72rem;
    line-height: 1.15rem;
    text-align: center;
    background: var(--obsidian);
    color: #fff;
  }

  .rung.selected .sigil {
    background: var(--gold);
    color: var(--obsidian);
  }

  .text {
    display: grid;
    gap: 0.1rem;
    min-inline-size: 0;
  }

  .name {
    font-family: var(--font-display);
    font-size: 1.15rem;
  }

  .tag {
    font-family: var(--font-text);
    font-style: normal;
    font-size: 0.75rem;
    font-weight: 700;
    padding: 0.1rem 0.4rem;
    margin-inline-start: 0.3rem;
    background: var(--olive);
    color: var(--obsidian-deep);
    vertical-align: middle;
  }

  .desc {
    font-size: 0.9rem;
    line-height: 1.3;
  }

  .record {
    font-size: 0.8rem;
    color: var(--aegean-dark);
    font-weight: 700;
  }

  .elo {
    font-family: var(--font-text);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    font-size: 1rem;
    padding: 0.3rem 0.5rem;
    background: var(--obsidian);
    color: var(--gold);
    white-space: nowrap;
  }

  .elo-info {
    margin: 0.75rem 0.25rem 0.5rem;
    color: var(--obsidian-deep);
  }

  .elo-info summary {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-block-size: var(--target-size);
    font-weight: 700;
    cursor: pointer;
  }

  .footer {
    display: grid;
    gap: 0.75rem;
  }

  .colors legend {
    font-weight: 700;
    margin-block-end: 0.4rem;
  }

  .segmented {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.4rem;
  }

  .segmented label {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    min-block-size: 48px;
    border: 3px solid var(--obsidian);
    background: #fff;
    font-weight: 700;
    clip-path: var(--pixel-corners);
    cursor: pointer;
  }

  .segmented label.selected {
    background: var(--aegean);
    color: #fff;
  }

  .segmented label:has(input:focus-visible) {
    outline: 3px solid var(--styx);
    outline-offset: -6px;
  }

  .start {
    flex-direction: column;
    gap: 0.1rem;
  }

  .start small {
    font-family: var(--font-text);
    font-size: 0.85rem;
  }

  .dice {
    font-family: var(--font-display);
    font-size: 1.2rem;
  }
</style>
