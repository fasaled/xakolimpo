<script lang="ts">
  import type { Color, PieceType } from '../../core/types';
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
  } = $props();

  const capturedColor = $derived<Color>(color === 'w' ? 'b' : 'w');
</script>

<section class="strip" class:active class:check aria-label={name}>
  <span class="avatar"><Piece type="k" {color} /></span>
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
