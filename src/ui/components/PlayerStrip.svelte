<script lang="ts">
  import type { Color, PieceType } from '../../core/types';
  import type { LevelId } from '../../core/levels';
  import { LEVEL_PIXELS, pixelPath } from '../pixels';
  import PieceIcon from './PieceIcon.svelte';

  let {
    color,
    name,
    detail,
    status,
    active,
    check,
    captured,
    capturedLabel,
    position,
    level,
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
    position: 'top' | 'bottom';
    /** For the bot: its level's sigil instead of a king. */
    level?: LevelId;
  } = $props();

  const capturedColor = $derived<Color>(color === 'w' ? 'b' : 'w');
</script>

<section class="strip {position}" class:active class:check data-color={color} aria-label={name}>
  <span class="sigil">
    {#if level}
      <svg width="28" height="28" viewBox="0 0 12 12" aria-hidden="true" shape-rendering="crispEdges">
        <path d={pixelPath(LEVEL_PIXELS[level])} fill={color === 'w' ? 'var(--marble)' : 'var(--styx)'} />
      </svg>
    {:else}
      <PieceIcon type="k" {color} size={30} />
    {/if}
  </span>
  <span class="who">
    <span class="name">
      {name}{#if detail}<span class="detail">{detail}</span>{/if}
    </span>
    <span class="captured" role="img" aria-label="{capturedLabel}: {captured.length}">
      {#each captured as type, i (i)}
        <PieceIcon {type} color={capturedColor} size={16} />
      {/each}
    </span>
  </span>
  <span class="status" aria-live="polite">{status}</span>
</section>

<style>
  .strip {
    position: relative;
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 0.6rem;
    block-size: 60px;
    padding: 0.4rem 0.8rem;
    background: rgb(245 247 255 / 0.78);
    border: 3px solid rgb(58 42 107 / 0.35);
    clip-path: var(--pixel-corners);
    transition:
      background-color 0.25s,
      border-color 0.25s;
  }

  .strip.active {
    background: var(--marble);
    border-color: var(--obsidian);
  }

  /* The meander band shows whose turn it is: gold for white, Styx for black. */
  .strip.active::before {
    content: '';
    position: absolute;
    inset: 0 0 auto 0;
    block-size: 6px;
    background: repeating-linear-gradient(
      90deg,
      var(--band) 0 6px,
      transparent 6px 9px,
      var(--band) 9px 12px,
      transparent 12px 18px
    );
    background-color: rgb(58 42 107 / 0.25);
  }

  .strip[data-color='w'] {
    --band: var(--gold-deep);
  }

  .strip[data-color='b'] {
    --band: #18b89c;
  }

  .sigil {
    display: grid;
    place-items: center;
    inline-size: 40px;
    block-size: 40px;
    background: var(--aegean);
    border: 3px solid var(--obsidian);
  }

  .strip[data-color='b'] .sigil {
    background: var(--obsidian-deep);
  }

  .who {
    display: grid;
    min-inline-size: 0;
  }

  .name {
    font-family: var(--font-display);
    font-size: 1.1rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .detail {
    font-family: var(--font-text);
    font-size: 0.85rem;
    font-weight: 700;
    margin-inline-start: 0.4rem;
    color: var(--aegean-dark);
  }

  .captured {
    display: flex;
    flex-wrap: nowrap;
    block-size: 18px;
    overflow: hidden;
  }

  .captured :global(svg) {
    margin-inline-end: -4px;
  }

  .status {
    font-weight: 700;
    font-size: 0.95rem;
    padding: 0.25rem 0.55rem;
    white-space: nowrap;
  }

  .strip.active .status {
    background: var(--gold);
    border: 2px solid var(--obsidian);
  }

  .strip.active[data-color='b'] .status {
    background: var(--styx);
  }

  .strip.check .status {
    background: var(--ember);
    color: #fff;
  }

  @media (prefers-reduced-motion: no-preference) {
    .strip.check .status {
      animation: pulse 0.5s ease-in-out 3;
    }
  }

  @keyframes pulse {
    50% {
      transform: scale(1.12);
    }
  }
</style>
