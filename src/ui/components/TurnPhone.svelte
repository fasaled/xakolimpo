<script lang="ts">
  // Over everything while a phone is held sideways: the app is laid out for an upright phone, and
  // a web app cannot lock the orientation on iOS. A modal <dialog> sits in the top layer, so it
  // also covers any other dialog and keeps the page behind it inert.
  import type { AppController } from '../../app/controller.svelte';

  let { controller: c }: { controller: AppController } = $props();
  let dialog: HTMLDialogElement;

  $effect(() => {
    void c.dialog; // a dialog opened meanwhile must not rise above this one
    if (!c.sideways) {
      if (dialog.open) dialog.close();
      return;
    }
    if (dialog.open) dialog.close();
    dialog.showModal();
  });
</script>

<dialog
  bind:this={dialog}
  class="turn"
  aria-labelledby="turn-title"
  {...{ closedby: 'none' }}
  oncancel={(e) => e.preventDefault()}
>
  <svg class="phone" viewBox="0 0 96 96" aria-hidden="true">
    <path class="arrow" d="M12 36A40 40 0 0 1 60 9M60 9l-9-3M60 9l-5 8" />
    <g class="device">
      <rect x="32" y="22" width="32" height="56" rx="6" />
      <path d="M44 27h8" />
    </g>
  </svg>
  <h1 id="turn-title">{c.t('turn.title')}</h1>
  <p>{c.t('turn.body')}</p>
</dialog>

<style>
  .turn {
    inset: 0;
    inline-size: 100vw;
    block-size: 100dvh;
    max-inline-size: none;
    max-block-size: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: var(--bg);
    color: var(--ink);
  }

  .turn[open] {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 6px;
    text-align: center;
  }

  .turn::backdrop {
    background: var(--bg);
  }

  .phone {
    inline-size: 96px;
    block-size: 96px;
    fill: none;
    stroke: var(--ink);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .device rect {
    fill: var(--surface);
  }

  .arrow {
    stroke: var(--primary);
  }

  /* The phone, lying on its side, stands up; then a pause, and again. */
  .device {
    transform-origin: 48px 50px;
    transform: rotate(0deg);
  }

  @media (prefers-reduced-motion: no-preference) {
    .device {
      animation: stand-up 2.4s ease-in-out infinite;
    }
  }

  @keyframes stand-up {
    0%,
    15% {
      transform: rotate(-90deg);
    }

    55%,
    100% {
      transform: rotate(0deg);
    }
  }

  h1 {
    margin: 8px 0 0;
    font-size: 1.4rem;
  }

  p {
    margin: 0;
    color: var(--muted);
  }
</style>
