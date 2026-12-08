<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import { levelInfo, type LevelId } from '../../core/levels';
  import type { Color } from '../../core/types';
  import Icon from '../components/Icon.svelte';
  import PlayerStrip from '../components/PlayerStrip.svelte';

  let { controller: c }: { controller: AppController } = $props();

  const bottom = $derived<Color>(
    c.mode === 'bot' ? c.humanColor : c.settings.hotseatRotate ? c.view.turn : 'w',
  );
  const top = $derived<Color>(bottom === 'w' ? 'b' : 'w');

  function nameOf(color: Color): { name: string; detail?: string; level?: LevelId } {
    if (c.mode === 'local') return { name: c.sideName(color) };
    if (color === c.humanColor) return { name: c.t('game.you') };
    return { name: c.levelName(c.level), detail: levelInfo(c.level).eloLabel, level: c.level };
  }

  function statusOf(color: Color): string {
    if (c.view.outcome || c.view.turn !== color) return '';
    if (c.view.inCheck) return c.t('game.check');
    // The strip already names the side, so in two-player mode "Your move" is enough.
    if (c.mode === 'bot' && color !== c.humanColor) return c.t('game.thinking');
    return c.t('game.yourTurn');
  }
</script>

<div class="hud-top">
  <PlayerStrip
    position="top"
    color={top}
    {...nameOf(top)}
    status={statusOf(top)}
    active={!c.view.outcome && c.view.turn === top}
    check={!c.view.outcome && c.view.inCheck && c.view.turn === top}
    captured={c.view.captured[top]}
    capturedLabel={c.t('game.captured')}
  />
</div>

<div class="hud-bottom">
  <PlayerStrip
    position="bottom"
    color={bottom}
    {...nameOf(bottom)}
    status={statusOf(bottom)}
    active={!c.view.outcome && c.view.turn === bottom}
    check={!c.view.outcome && c.view.inCheck && c.view.turn === bottom}
    captured={c.view.captured[bottom]}
    capturedLabel={c.t('game.captured')}
  />
  <nav class="actions" aria-label={c.t('game.menu')}>
    <button class="block" disabled={!c.canUndo} onclick={() => c.undo()}>
      <Icon name="undo" />
      <span>{c.t('game.undo')}</span>
    </button>
    <button class="block" onclick={() => (c.dialog = 'history')}>
      <Icon name="list" />
      <span>{c.t('game.moves')}</span>
    </button>
    <button class="block" onclick={() => (c.dialog = 'gameMenu')}>
      <Icon name="menu" />
      <span>{c.t('game.menu')}</span>
    </button>
  </nav>
</div>

<style>
  .hud-top,
  .hud-bottom {
    position: fixed;
    inset-inline: 0;
    padding-inline: calc(var(--safe-left) + 0.5rem) calc(var(--safe-right) + 0.5rem);
  }

  .hud-top {
    top: 0;
    padding-block-start: calc(var(--safe-top) + 2px);
  }

  .hud-bottom {
    bottom: 0;
    display: grid;
    gap: 6px;
    padding-block-end: calc(var(--safe-bottom) + 6px);
  }

  .actions {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
  }

  .actions .block {
    flex-direction: column;
    gap: 0.1rem;
    min-block-size: 62px;
    padding: 0.35rem 0.4rem 0.5rem;
    font-size: 0.95rem;
  }

  .actions .block:active:not(:disabled) {
    padding-block-end: calc(0.5rem + 3px);
  }
</style>
