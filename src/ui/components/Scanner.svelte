<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { AppController } from '../../app/controller.svelte';
  import { startScanner, type ScanFailure } from '../scan';

  /**
   * The camera, reading a pairing code, with pasting the code as the way round it (no camera,
   * no permission, or a code sent as text). `oncode` says whether the code was taken: a refused
   * code is not tried again until the camera sees another one.
   */
  let {
    controller: c,
    oncode,
  }: { controller: AppController; oncode: (text: string) => boolean | Promise<boolean> } = $props();

  let video: HTMLVideoElement | undefined = $state();
  let failure = $state<ScanFailure | null>(null);
  let pasted = $state('');
  let scanner: { stop: () => void } | null = null;
  let last = '';
  let done = false;

  async function take(text: string): Promise<void> {
    if (done || text === last) return;
    last = text;
    if (await oncode(text)) {
      done = true;
      scanner?.stop();
    }
  }

  onMount(() => {
    let cancelled = false;
    void (async () => {
      if (!video) return;
      const result = await startScanner(video, (text) => void take(text));
      if (cancelled) {
        if (typeof result !== 'string') result.stop();
        return;
      }
      if (typeof result === 'string') failure = result;
      else scanner = result;
    })();
    return () => {
      cancelled = true;
    };
  });

  onDestroy(() => scanner?.stop());
</script>

<div class="scanner">
  {#if failure}
    <p class="failure" role="status">
      {c.t(failure === 'denied' ? 'pair.cameraDenied' : 'pair.cameraNone')}
    </p>
  {:else}
    <div class="view">
      <!-- The camera picture only helps aim: the code is read automatically. -->
      <video bind:this={video} muted playsinline aria-hidden="true"></video>
      <span class="frame" aria-hidden="true"></span>
    </div>
    <p class="lead">{c.t('pair.scanLead')}</p>
  {/if}
  <details class="paste" open={failure !== null}>
    <summary>{c.t('pair.paste')}</summary>
    <form
      onsubmit={(e) => {
        e.preventDefault();
        last = '';
        void take(pasted.trim());
      }}
    >
      <label>
        <span class="visually-hidden">{c.t('pair.pasteLabel')}</span>
        <textarea
          bind:value={pasted}
          rows="3"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder={c.t('pair.pasteLabel')}></textarea>
      </label>
      <button class="btn center" type="submit" disabled={!pasted.trim()}>{c.t('pair.pasteGo')}</button>
    </form>
  </details>
</div>

<style>
  .scanner {
    display: grid;
    gap: 12px;
  }

  .view {
    position: relative;
    inline-size: min(100%, 300px);
    aspect-ratio: 1;
    margin-inline: auto;
    overflow: hidden;
    border-radius: 16px;
    background: #111;
  }

  video {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  /* Where to put the code. */
  .frame {
    position: absolute;
    inset: 14%;
    border: 3px solid rgb(255 255 255 / 0.85);
    border-radius: 14px;
    box-shadow: 0 0 0 999px rgb(0 0 0 / 0.25);
  }

  .lead,
  .failure {
    margin: 0;
    text-align: center;
    color: var(--muted);
  }

  .failure {
    padding: 16px;
    border-radius: var(--radius);
    background: var(--surface);
    border: 1px solid var(--line);
    color: var(--ink);
  }

  .paste summary {
    cursor: pointer;
    font-weight: 700;
    color: var(--primary);
    text-align: center;
    padding: 8px;
  }

  .paste form {
    display: grid;
    gap: 8px;
  }

  textarea {
    inline-size: 100%;
    box-sizing: border-box;
    padding: 10px 12px;
    border-radius: var(--radius);
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    font:
      0.85rem/1.4 ui-monospace,
      monospace;
    resize: vertical;
  }
</style>
