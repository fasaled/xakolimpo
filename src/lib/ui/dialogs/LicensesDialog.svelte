<script lang="ts">
  // Settings › Licences: the third-party components and the full text of their licences, read
  // from licenses.txt (shipped in the build and cached for offline use). Back returns to Settings.
  import type { AppController } from '../../app/controller.svelte';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';
  import { paragraphs, parseLicenses, type LicenseEntry } from '../licenses';

  let { controller: c }: { controller: AppController } = $props();
  let entries = $state<LicenseEntry[] | null>(null);
  let failed = $state(false);

  const open = $derived(c.dialog === 'licenses');
  const back = () => c.openDialog('settings');

  $effect(() => {
    if (!open || entries) return;
    failed = false;
    fetch('./licenses.txt')
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((text) => {
        entries = parseLicenses(text);
        failed = entries.length === 0;
      })
      .catch(() => (failed = true));
  });
</script>

<Modal {open} labelledby="licenses-title" facingTop={c.dialogFlipped} onclose={back}>
  <div class="sheet licenses">
    <header>
      <button class="icon-button bare" aria-label={c.t('licenses.back')} onclick={back}>
        <Icon name="back" />
      </button>
      <h1 id="licenses-title">{c.t('licenses.title')}</h1>
    </header>
    <p class="lead">{c.t('licenses.lead')}</p>
    {#if failed}
      <p role="alert">{c.t('licenses.error')}</p>
    {:else if entries}
      <ul>
        {#each entries as entry (entry.name)}
          <li>
            <details>
              <summary>
                <span class="name">{entry.name}<small>{entry.version}</small></span>
                <span class="kind">{entry.license}</span>
              </summary>
              <div class="text">
                {#each paragraphs(entry.text) as paragraph, i (i)}
                  <p>{paragraph}</p>
                {/each}
              </div>
            </details>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</Modal>

<style>
  .licenses {
    max-block-size: calc(100dvh - var(--safe-top) - 2rem);
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  header {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-inline-start: -8px;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--lift);
  }

  li + li {
    border-block-start: 1px solid var(--line);
  }

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-block-size: var(--target-size);
    padding: 8px 14px;
    cursor: pointer;
    list-style: none;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
    border-radius: var(--radius);
  }

  .name {
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  .name small {
    margin-inline-start: 6px;
    color: var(--muted);
    font-weight: 400;
  }

  .kind {
    flex: none;
    color: var(--muted);
    font-size: 0.85rem;
  }

  .text {
    display: grid;
    gap: 0.6em;
    padding: 0 14px 14px;
    color: var(--muted);
    font-size: 0.85rem;
    line-height: 1.45;
  }

  .text p {
    margin: 0;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
</style>
