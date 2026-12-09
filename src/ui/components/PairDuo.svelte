<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';

  /**
   * Two phones side by side: which one shows its code and which one scans it, so each step reads
   * at a glance. `mine` is what this device does now.
   */
  let {
    controller: c,
    mine,
    them,
  }: { controller: AppController; mine: 'shows' | 'scans'; them: string } = $props();
  const theirs = $derived(mine === 'shows' ? 'scans' : 'shows');
</script>

<div class="duo" aria-hidden="true">
  {@render phone(c.t('pair.you'), mine, true)}
  <svg class="arrow" class:back={mine === 'scans'} viewBox="0 0 48 16">
    <path class="shaft" d="M2 8h38" />
    <path d="M35 2l7 6-7 6" />
  </svg>
  {@render phone(them, theirs, false)}
</div>

{#snippet phone(who: string, does: 'shows' | 'scans', me: boolean)}
  <div class="side" class:me>
    <svg class="phone" viewBox="0 0 40 64">
      <rect class="case" x="2" y="2" width="36" height="60" rx="7" />
      {#if does === 'shows'}
        <g class="qr">
          <path d="M10 14h8v8h-8zM22 14h8v8h-8zM10 34h8v8h-8z" />
          <path class="bits" d="M22 26h3v3h-3zM27 30h3v3h-3zM22 34h3v3h-3zM26 38h4v4h-4zM14 27h4v3h-4z" />
        </g>
      {:else}
        <g class="aim">
          <path d="M10 18v-5h5M25 13h5v5M30 36v5h-5M15 41h-5v-5" />
          <circle cx="20" cy="27" r="4" />
        </g>
      {/if}
      <rect class="notch" x="15" y="6" width="10" height="2" rx="1" />
    </svg>
    <span class="who">{who}</span>
    <span class="does">{c.t(does === 'shows' ? 'pair.shows' : 'pair.scans')}</span>
  </div>
{/snippet}

<style>
  .duo {
    display: flex;
    align-items: flex-start;
    justify-content: center;
    gap: 10px;
  }

  .side {
    display: grid;
    justify-items: center;
    gap: 1px;
    inline-size: 7.5rem;
  }

  .phone {
    inline-size: 40px;
    block-size: 64px;
    margin-block-end: 6px;
    overflow: visible;
  }

  .case {
    fill: var(--surface);
    stroke: var(--line);
    stroke-width: 2;
  }

  .me .case {
    stroke: var(--primary);
    stroke-width: 2.5;
    filter: drop-shadow(0 2px 4px color-mix(in srgb, var(--primary) 30%, transparent));
  }

  .notch {
    fill: var(--line);
  }

  .qr path {
    fill: var(--ink);
  }

  .qr .bits {
    opacity: 0.75;
  }

  .aim path,
  .aim circle {
    fill: none;
    stroke: var(--ink);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .who {
    font-weight: 800;
    max-inline-size: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .me .who {
    color: var(--primary);
  }

  .does {
    font-size: 0.85rem;
    color: var(--muted);
  }

  .arrow {
    inline-size: 48px;
    block-size: 16px;
    margin-block-start: 24px;
    flex: none;
  }

  .arrow path {
    fill: none;
    stroke: var(--primary);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .shaft {
    stroke-dasharray: 5 4;
  }

  .arrow.back {
    scale: -1 1;
  }

  .arrow .shaft {
    animation: flow 1.2s linear infinite;
  }

  @keyframes flow {
    to {
      stroke-dashoffset: -18;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .arrow .shaft {
      animation: none;
    }
  }
</style>
