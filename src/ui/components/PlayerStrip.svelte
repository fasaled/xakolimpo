<script lang="ts">
  import { formatClock } from '../../core/clock';
  import type { BotReaction } from '../../app/reaction';
  import type { LevelId } from '../../core/levels';
  import type { Color, PieceType } from '../../core/types';
  import BotArt from './BotArt.svelte';
  import Icon from './Icon.svelte';
  import Piece from './Piece.svelte';

  let {
    color,
    name,
    detail,
    status,
    active,
    check,
    captured,
    capturedLabel,
    menuLabel,
    onmenu,
    clock = null,
    clockLabel = '',
    bot,
    mood = null,
  }: {
    color: Color;
    name: string;
    detail?: string;
    status: string;
    active: boolean;
    check: boolean;
    /** Pieces this side has captured (they belong to the other colour). */
    captured: PieceType[];
    capturedLabel: string;
    /** Table mode: this side's own menu button. */
    menuLabel?: string;
    onmenu?: () => void;
    /** This side's clock in a timed game. */
    clock?: { ms: number; running: boolean; low: boolean } | null;
    /** Accessible text for the clock ("4:59 left"). */
    clockLabel?: string;
    /** The bot's rung, when this side is the bot: its portrait instead of the king, drawn as on
     * the levels ladder whatever side it plays (a dark figure would vanish on the dark theme). */
    bot?: LevelId;
    /** The bot's reaction to the player's move, shown by its portrait (when its figure across the
     * table has no room). */
    mood?: { kind: BotReaction; id: number } | null;
  } = $props();

  const capturedColor = $derived<Color>(color === 'w' ? 'b' : 'w');
</script>

<section class="strip" class:active class:check aria-label={name}>
  {#key mood?.id ?? 0}
    <span class="avatar bot-react {mood?.kind ?? ''}" class:portrait={bot}>
      {#if bot}<BotArt level={bot} />{:else}<Piece type="k" {color} />{/if}
    </span>
  {/key}
  <span class="who">
    <b>{name}</b>
    {#if captured.length > 0}
      <span class="captured" role="img" aria-label="{capturedLabel}: {captured.length}">
        {#each captured as type, i (i)}
          <span class="taken"><Piece {type} color={capturedColor} /></span>
        {/each}
      </span>
    {:else if detail}
      <span class="detail">{detail}</span>
    {/if}
  </span>
  <span class="status" aria-live="polite">{status}</span>
  {#if clock}
    <!-- The time is read out on demand (role="timer" is not announced every tick). -->
    <span
      class="clock"
      class:running={clock.running}
      class:low={clock.low}
      role="timer"
      aria-label={clockLabel}
    >
      {formatClock(clock.ms)}
    </span>
  {/if}
  {#if onmenu}
    <button class="icon-button" aria-label={menuLabel} onclick={onmenu}>
      <Icon name="menu" size={22} />
    </button>
  {/if}
</section>

<style>
  .strip {
    display: flex;
    align-items: center;
    gap: 12px;
    min-block-size: 64px;
    padding: 10px 16px;
    background: var(--surface);
  }

  .avatar {
    flex: none;
    display: grid;
    place-items: center;
    inline-size: 40px;
    block-size: 40px;
    padding: 3px 6px;
    border-radius: var(--radius);
    background: var(--surface-2);
    border: 1px solid var(--line);
  }

  /* A bot's portrait fills the tile, framed like the ladder's. */
  .avatar.portrait {
    --bot-art-radius: calc(var(--radius) - 1px);
    padding: 0;
    background: var(--frame);
    border-color: var(--frame-line);
  }

  .who {
    flex: 1;
    display: grid;
    min-inline-size: 0;
  }

  b {
    font-size: 1.05rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .detail {
    color: var(--muted);
    font-size: 0.9rem;
  }

  .captured {
    display: flex;
    block-size: 20px;
    overflow: hidden;
  }

  .taken {
    inline-size: 15px;
    block-size: 20px;
    margin-inline-end: -2px;
  }

  .status {
    padding: 6px 10px;
    border-radius: 999px;
    font-size: 0.9rem;
    font-weight: 700;
    white-space: nowrap;
  }

  .status:empty {
    display: none;
  }

  .active .status {
    background: var(--primary-soft);
    color: var(--primary);
  }

  .check .status {
    background: var(--danger);
    color: var(--surface);
  }

  .clock {
    flex: none;
    min-inline-size: 4.6ch;
    padding: 6px 10px;
    border-radius: var(--radius);
    border: 1px solid var(--line);
    background: var(--surface-2);
    color: var(--muted);
    font-size: 1.15rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }

  .clock.running {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--surface);
  }

  .clock.low {
    color: var(--danger);
    border-color: var(--danger);
  }

  .clock.running.low {
    background: var(--danger);
    border-color: var(--danger);
    color: var(--surface);
  }

  @media (prefers-reduced-motion: no-preference) {
    .check .status {
      animation: pulse 0.5s ease-in-out 3;
    }
  }

  @keyframes pulse {
    50% {
      scale: 1.1;
    }
  }
</style>
