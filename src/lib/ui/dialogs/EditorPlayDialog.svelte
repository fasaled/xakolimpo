<script lang="ts">
  import { untrack } from 'svelte';
  import type { AppController } from '../../app/controller.svelte';
  import { MAX_LEVEL, MIN_LEVEL, type LevelId } from '../../core/levels';
  import { setupToFen } from '../../core/position';
  import type { Color } from '../../core/types';
  import BotArt from '../components/BotArt.svelte';
  import Icon from '../components/Icon.svelte';
  import MenuGlyph from '../components/MenuGlyph.svelte';
  import Modal from '../components/Modal.svelte';
  import SideChoice from '../components/SideChoice.svelte';

  /**
   * How to play the free board's position: moving both sides yourself, against the bot (choose
   * your side and a level), two players on this device, or with the friend connected.
   */
  let { controller: c }: { controller: AppController } = $props();

  const open = $derived(c.dialog === 'editorPlay');
  let step = $state<'choose' | 'bot'>('choose');
  let color = $state<Color>('w');
  let level = $state<LevelId>(untrack(() => c.playableLevel(c.progress.lastLevel)));
  // The hardest bot this device runs fast enough.
  const hardest = $derived(c.playableLevel(MAX_LEVEL));

  // Each time it opens: back to the first step, playing the side to move.
  $effect(() => {
    if (!open) return;
    untrack(() => {
      step = 'choose';
      color = c.editor.turn;
    });
  });

  const fen = $derived(setupToFen(c.editor));
  const friend = $derived(c.connectedFriend);

  function close() {
    c.dialog = null;
  }

  function step1(delta: number) {
    level = Math.min(hardest, Math.max(MIN_LEVEL, level + delta)) as LevelId;
  }
</script>

<Modal {open} labelledby="play-title" onclose={close}>
  <div class="sheet">
    {#if step === 'choose'}
      <h1 id="play-title">{c.t('editorPlay.title')}</h1>
      <button class="icon-button bare close" aria-label={c.t('game.close')} onclick={close}>
        <Icon name="close" />
      </button>
      <div class="actions">
        <!-- svelte-ignore a11y_autofocus -->
        <button
          class="btn primary"
          autofocus
          onclick={() => c.startPractice(fen, c.editorFlipped ? 'b' : 'w')}
        >
          <MenuGlyph kind="editor" />
          <span>{c.t('editorPlay.practice')}<small>{c.t('editorPlay.practiceHint')}</small></span>
        </button>
        <button class="btn" onclick={() => (step = 'bot')}>
          <MenuGlyph kind="bot" />
          <span>{c.t('editorPlay.bot')}<small>{c.levelName(level)}</small></span>
        </button>
        <button class="btn" onclick={() => c.startLocalGame(fen)}>
          <MenuGlyph kind="two" />
          <span>{c.t('two.here')}<small>{c.t('two.hereHint')}</small></span>
        </button>
        {#if friend}
          <button class="btn" disabled={!c.peerTakesPositions} onclick={() => c.openRoomWith(fen)}>
            <Icon name="play" />
            <span>{c.t('two.room', { name: c.friendName(friend) })}<small>{c.t('two.roomHint')}</small></span>
          </button>
          {#if !c.peerTakesPositions}
            <p class="note">{c.t('editor.oldFriend', { name: c.friendName(friend) })}</p>
          {/if}
        {/if}
      </div>
    {:else}
      <header class="head">
        <button class="icon-button bare" aria-label={c.t('setup.back')} onclick={() => (step = 'choose')}>
          <Icon name="back" />
        </button>
        <h1 id="play-title">{c.t('editorPlay.bot')}</h1>
      </header>
      <SideChoice
        legend={c.t('editorPlay.yourColor')}
        name="play-color"
        options={[
          { value: 'w', label: c.t('color.w'), king: 'w' },
          { value: 'b', label: c.t('color.b'), king: 'b' },
        ]}
        value={color}
        onchange={(v) => (color = v as Color)}
      />
      <div class="field">
        <span class="legend" id="play-level">{c.t('editorPlay.level')}</span>
        <div class="level" role="group" aria-labelledby="play-level">
          <span class="portrait" aria-hidden="true"><BotArt {level} /></span>
          <span class="text" aria-live="polite">
            <b>{c.levelName(level)}</b><small>{c.t('level.number', { n: level })}</small>
          </span>
          <button
            class="icon-button"
            aria-label={c.t('editorPlay.easier')}
            disabled={level <= MIN_LEVEL}
            onclick={() => step1(-1)}
          >
            <Icon name="prev" />
          </button>
          <button
            class="icon-button"
            aria-label={c.t('editorPlay.harder')}
            disabled={level >= hardest}
            onclick={() => step1(1)}
          >
            <Icon name="next" />
          </button>
        </div>
      </div>
      <div class="actions">
        <!-- svelte-ignore a11y_autofocus -->
        <button class="btn primary center" autofocus onclick={() => c.startBotGame(level, color, fen)}>
          <span>{c.t('setup.start')}<small>{c.levelName(level)}</small></span>
        </button>
      </div>
    {/if}
  </div>
</Modal>

<style>
  .sheet :global(.btn > .icon) {
    box-sizing: content-box;
    padding: 8px;
  }

  .head {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-inline-start: -8px;
  }

  .note {
    margin: 0;
    font-size: 0.9rem;
    color: var(--muted);
  }

  .field {
    display: grid;
    gap: 6px;
    margin-block-start: 6px;
  }

  .legend {
    font-weight: 700;
  }

  /* One rung of the ladder, with steps to an easier or harder level. */
  .level {
    display: grid;
    grid-template-columns: 3rem 1fr auto auto;
    align-items: center;
    gap: 10px;
    min-block-size: 64px;
    padding: 8px 10px 8px 14px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }

  /* The bot's portrait, on the same tile as on the ladder. */
  .portrait {
    --bot-art-radius: 11px;
    block-size: 3rem;
    aspect-ratio: 1;
    border-radius: 12px;
    background: var(--frame);
    border: 1px solid var(--frame-line);
  }

  .text {
    display: grid;
    gap: 2px;
    min-inline-size: 0;
  }

  .text b {
    font-size: 1.05rem;
  }

  .text small {
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }

  .icon-button:disabled {
    opacity: 0.4;
  }
</style>
