<script lang="ts">
  import { untrack } from 'svelte';
  import type { AppController } from '../../app/controller.svelte';
  import { setupFromFen, setupToFen } from '../../core/position';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';

  /** The free board's position as FEN: copy it, or paste one (from a book or a website) and load it. */
  let { controller: c }: { controller: AppController } = $props();

  const open = $derived(c.dialog === 'fen');
  let text = $state('');
  /** The board's own FEN, as the sheet opened: Load waits until the box holds something else. */
  let current = $state('');
  let invalid = $state(false);
  let copied = $state(false);
  let noClipboard = $state(false);

  $effect(() => {
    if (!open) return;
    untrack(() => {
      text = current = setupToFen(c.editor);
      invalid = copied = noClipboard = false;
    });
  });

  const box = () => document.querySelector<HTMLTextAreaElement>('#fen-text');

  async function copy() {
    try {
      await navigator.clipboard.writeText(text.trim());
      copied = true;
    } catch {
      // No clipboard access: the text is selected, ready to copy by hand.
      box()?.select();
    }
  }

  /** Straight from the clipboard onto the board; a FEN that is not one stays in the box, flagged. */
  async function paste() {
    try {
      text = (await navigator.clipboard.readText()).trim();
    } catch {
      noClipboard = true;
      box()?.focus();
      return;
    }
    copied = noClipboard = false;
    load();
  }

  function load() {
    const setup = setupFromFen(text);
    if (!setup) {
      invalid = true;
      return;
    }
    c.setEditor(setup);
    c.dialog = null;
  }
</script>

<Modal {open} labelledby="fen-title" onclose={() => (c.dialog = null)}>
  <div class="sheet">
    <h1 id="fen-title">{c.t('fen.title')}</h1>
    <button class="icon-button bare close" aria-label={c.t('game.close')} onclick={() => (c.dialog = null)}>
      <Icon name="close" />
    </button>
    <p class="lead" id="fen-lead">{c.t('fen.lead')}</p>
    <textarea
      id="fen-text"
      rows="3"
      spellcheck="false"
      autocomplete="off"
      autocapitalize="off"
      aria-labelledby="fen-title"
      aria-describedby="fen-lead"
      aria-invalid={invalid}
      bind:value={text}
      oninput={() => {
        invalid = copied = noClipboard = false;
      }}></textarea>
    {#if invalid}<p class="error" role="alert">{c.t('fen.invalid')}</p>{/if}
    {#if noClipboard}<p class="note" role="status">{c.t('fen.noClipboard')}</p>{/if}
    <div class="actions">
      <button class="btn" onclick={() => void copy()}>
        <Icon name="copy" /><span>{c.t(copied ? 'fen.copied' : 'fen.copy')}</span>
      </button>
      <button class="btn" onclick={() => void paste()}>
        <Icon name="paste" /><span>{c.t('fen.paste')}</span>
      </button>
      <button class="btn" disabled={text.trim() === current} onclick={load}>
        <Icon name="load" /><span>{c.t('fen.load')}</span>
      </button>
    </div>
  </div>
</Modal>

<style>
  textarea {
    inline-size: 100%;
    padding: 12px 14px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    font:
      0.95rem / 1.4 ui-monospace,
      Menlo,
      Consolas,
      monospace;
    overflow-wrap: anywhere;
    resize: none;
  }

  textarea:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 1px;
  }

  textarea[aria-invalid='true'] {
    border-color: var(--danger);
  }

  .error {
    color: var(--danger);
    font-weight: 700;
  }

  .note {
    color: var(--muted);
  }

  /* Three equal actions, none above the others: the icon over its word, so they fit side by side. */
  .actions {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-block-start: 8px;
  }

  .actions .btn {
    flex-direction: column;
    justify-content: center;
    gap: 4px;
    padding: 10px 6px;
    font-size: 0.95rem;
    text-align: center;
  }
</style>
