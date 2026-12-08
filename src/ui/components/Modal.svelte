<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    open,
    labelledby,
    onclose,
    dismissible = true,
    facingTop = false,
    children,
  }: {
    open: boolean;
    labelledby: string;
    onclose: () => void;
    /** Allow closing with Esc, the back gesture and a tap outside. */
    dismissible?: boolean;
    /** Table mode: open at the top, turned to face the player across the table. */
    facingTop?: boolean;
    children: Snippet;
  } = $props();

  let dialog: HTMLDialogElement;

  $effect(() => {
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  });

  // Light dismiss: native `closedby="any"` where supported, this fallback elsewhere (Safari).
  const supportsClosedBy =
    typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
  let pressedOutside = false;
  const outside = (e: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
</script>

<dialog
  bind:this={dialog}
  class:facing-top={facingTop}
  aria-labelledby={labelledby}
  {...{ closedby: dismissible ? 'any' : 'none' }}
  oncancel={(e) => {
    if (!dismissible) e.preventDefault();
  }}
  onclose={() => {
    if (open) onclose();
  }}
  onpointerdown={(e) => {
    pressedOutside = dismissible && !supportsClosedBy && outside(e);
  }}
  onpointerup={(e) => {
    if (pressedOutside && outside(e)) dialog.close();
    pressedOutside = false;
  }}
>
  {@render children()}
</dialog>
