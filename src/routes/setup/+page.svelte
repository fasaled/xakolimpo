<script lang="ts">
  import { untrack } from 'svelte';
  import { getController } from '#lib/app/context.ts';
  import { LEVELS, STARTING_LEVEL, type Experience, type LevelId } from '#lib/core/levels.ts';
  import type { ColorChoice } from '#lib/core/persistence.ts';
  import BotArt from '#lib/ui/components/BotArt.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import Owl from '#lib/ui/components/Owl.svelte';
  import Piece from '#lib/ui/components/Piece.svelte';

  const c = getController();

  // Initial choices come from the saved progress; afterwards they are local to this screen.
  let level = $state<LevelId>(untrack(() => c.playableLevel(c.progress.lastLevel)));
  // Once the device's speed is known, a level it cannot play is never left selected.
  $effect(() => {
    if (!c.levelPlayable(level)) level = c.playableLevel(level);
  });
  let color = $state<ColorChoice>(untrack(() => c.progress.lastColor));
  let recommended = $state<LevelId | null>(null);

  const experiences: Experience[] = ['learning', 'sometimes', 'often'];

  function answer(e: Experience) {
    c.answerOnboarding(e);
    level = c.playableLevel(STARTING_LEVEL[e]);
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
    <button class="icon-button bare" aria-label={c.t('setup.back')} onclick={() => c.goToMenu()}>
      <Icon name="back" />
    </button>
    <h1>{c.t('setup.title')}</h1>
  </header>

  {#if !c.progress.onboardingDone}
    <section class="onboarding" aria-labelledby="onboarding-q">
      <div class="ask">
        {#if c.settings.owl}<Owl size={64} />{/if}
        <h2 id="onboarding-q">{c.t('onboarding.question')}</h2>
      </div>
      <div class="answers">
        {#each experiences as e (e)}
          <button class="btn" onclick={() => answer(e)}>{c.t(`onboarding.${e}`)}</button>
        {/each}
      </div>
    </section>
  {:else}
    <div class="scroll">
      <fieldset class="ladder">
        <legend class="visually-hidden">{c.t('setup.title')}</legend>
        {#each LEVELS as info (info.id)}
          {@const record = c.progress.levels[info.id]}
          {@const playable = c.levelPlayable(info.id)}
          <label
            class="rung"
            class:selected={level === info.id}
            class:unavailable={!playable}
            {@attach (node) => {
              if (level === info.id) node.scrollIntoView({ block: 'center' });
            }}
          >
            <input type="radio" name="level" value={info.id} bind:group={level} disabled={!playable} />
            <span class="portrait" aria-hidden="true">
              <BotArt level={info.id} />
              <span class="num">{info.id}</span>
            </span>
            <span class="text">
              <span class="name">
                {c.levelName(info.id)}
                {#if recommended === info.id}<em class="tag">{c.t('setup.recommended')}</em>{/if}
              </span>
              <span class="desc">{c.t(`level.${info.id}.desc`)}</span>
              {#if !playable}
                <span class="slow">{c.t('setup.tooSlow')}</span>
              {/if}
              {#if record}
                <span class="record">
                  {c.t('setup.record', { wins: record.wins, losses: record.losses, draws: record.draws })}
                </span>
              {/if}
            </span>
          </label>
        {/each}
      </fieldset>
    </div>

    <footer class="footer">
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
      <button class="btn setting" onclick={() => c.openDialog('clock', 'w')}>
        <Icon name="clock" />
        <span class="label">{c.t('clock.label')}</span>
        <span class="value">{c.clockChoice?.id ?? c.t('clock.none')}</span>
        <span class="go"><Icon name="next" size={18} /></span>
      </button>
      <button class="btn primary center start" onclick={() => c.startBotGame(level, color)}>
        <span>{c.t('setup.start')}<small>{c.levelName(level)}</small></span>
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
    gap: 12px;
    inline-size: min(100%, 32rem);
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
    font-size: 1.4rem;
  }

  .onboarding {
    margin-block: auto;
    display: grid;
    gap: 16px;
  }

  .onboarding h2 {
    font-size: 1.5rem;
  }

  .ask {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .answers {
    display: grid;
    gap: 10px;
  }

  .scroll {
    flex: 1;
    min-block-size: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    touch-action: pan-y;
  }

  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-inline-size: 0;
  }

  .ladder {
    display: grid;
    gap: 8px;
  }

  .rung {
    display: grid;
    grid-template-columns: 3.25rem 1fr;
    align-items: center;
    gap: 12px;
    min-block-size: 64px;
    padding: 10px 14px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    cursor: pointer;
  }

  .rung.selected {
    border-color: var(--primary);
    box-shadow: inset 0 0 0 1px var(--primary);
    background: var(--primary-soft);
  }

  .rung:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  input[type='radio'] {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  /* The bot's portrait on a tile like the board's, its rung in a corner badge. */
  .portrait {
    --bot-art-radius: 11px;
    position: relative;
    block-size: 3.25rem;
    aspect-ratio: 1;
    border-radius: 12px;
    background: var(--frame);
    border: 1px solid var(--frame-line);
  }

  .num {
    position: absolute;
    inset: auto -6px -6px auto;
    display: grid;
    place-items: center;
    min-inline-size: 1.35rem;
    block-size: 1.35rem;
    padding-inline: 3px;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 700;
    background: var(--surface);
    border: 1px solid var(--line);
  }

  .rung.selected .num {
    background: var(--solid);
    border-color: var(--solid);
    color: var(--on-solid);
  }

  .text {
    display: grid;
    gap: 2px;
    min-inline-size: 0;
  }

  .name {
    font-weight: 700;
    font-size: 1.05rem;
  }

  .tag {
    font-style: normal;
    font-size: 0.75rem;
    font-weight: 700;
    padding: 2px 8px;
    margin-inline-start: 4px;
    border-radius: 999px;
    background: var(--solid);
    color: var(--on-solid);
    vertical-align: middle;
  }

  .desc {
    font-size: 0.9rem;
    line-height: 1.3;
    color: var(--muted);
  }

  .record {
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--primary);
  }

  /* A bot this device can't run fast enough stays on the ladder, greyed out. */
  .rung.unavailable {
    cursor: not-allowed;
    opacity: 0.55;
  }

  .slow {
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--muted);
  }

  .footer {
    display: grid;
    gap: 12px;
  }

  /* Clock and advantage side by side: two short choices of the same kind. */
  .colors legend {
    font-weight: 700;
    margin-block-end: 6px;
  }

  .segmented {
    display: grid;
    /* minmax(0, …): at a large text size the labels wrap instead of widening the screen. */
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }

  .segmented label {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-block-size: 48px;
    padding-inline: 4px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    font-weight: 700;
    text-align: center;
    overflow-wrap: anywhere;
    hyphens: auto;
    cursor: pointer;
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
</style>
