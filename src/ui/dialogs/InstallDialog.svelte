<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import type { MessageKey } from '../../core/i18n';
  import { iosInstallFlow, isIosSafari } from '../../core/platform';
  import Modal from '../components/Modal.svelte';

  /**
   * iOS has no install prompt: these are the "Add to Home Screen" steps. Each one shows what to
   * look for on screen, drawn like it: Safari's page menu (lines in the address bar on Safari 27,
   * ··· on 26) or the share mark, the add-to-home-screen square and the "Add" button.
   */
  let { controller: c }: { controller: AppController } = $props();

  const SHARE =
    'M12 3v11M8.5 6.5L12 3l3.5 3.5M8.5 10H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1.5';
  const ADD = 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM12 8v8M8 12h8';
  const MORE = 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 12h.01M12 12h.01M16 12h.01';
  const PAGE_MENU = 'M5 7h9M5 12h14M5 17h11';
  const flow = iosInstallFlow(navigator.userAgent);
  /** Outside Safari (another browser, or one inside an app) the steps do not apply. */
  const inSafari = isIosSafari(navigator.userAgent);
  const COMPASS = 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M15.5 8.5l-2.2 4.8l-4.8 2.2l2.2-4.8z';
  let copied = $state(false);

  async function copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      copied = true;
    } catch {
      copied = false;
    }
  }
  // One step per thing to tap, in the order they appear, each with its icon.
  const steps: { glyph: string | null; text: MessageKey }[] =
    flow === 'toolbar'
      ? [
          { glyph: SHARE, text: 'install.share' },
          { glyph: ADD, text: 'install.add' },
          { glyph: null, text: 'install.confirm' },
        ]
      : [
          flow === 'pageMenu'
            ? { glyph: PAGE_MENU, text: 'install.menu' }
            : { glyph: MORE, text: 'install.more' },
          { glyph: SHARE, text: 'install.shareTap' },
          { glyph: ADD, text: 'install.add' },
          { glyph: null, text: 'install.confirm' },
        ];
</script>

<Modal open={c.dialog === 'installIos'} labelledby="install-title" onclose={() => (c.dialog = null)}>
  <div class="sheet">
    <h1 id="install-title">{c.t('install.title')}</h1>
    {#if !inSafari}
      <p class="safari">
        <span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d={COMPASS} /></svg></span>
        <span>{c.t('install.safari')}</span>
      </p>
      <div class="actions">
        <!-- svelte-ignore a11y_autofocus -->
        <button class="btn primary center" autofocus onclick={() => void copyLink()}>
          {c.t(copied ? 'install.copied' : 'install.copy')}
        </button>
        <button class="btn center" onclick={() => (c.dialog = null)}>{c.t('install.ok')}</button>
      </div>
    {:else}
      <ol class="steps">
        {#each steps as step, i (step.text)}
          <li>
            <span class="num" aria-hidden="true">{i + 1}</span>
            <span class="icon" class:pill={!step.glyph} aria-hidden="true">
              {#if step.glyph}
                <svg viewBox="0 0 24 24"><path d={step.glyph} /></svg>
              {:else}
                <span class="add">{c.t('install.addButton')}</span>
              {/if}
            </span>
            <span>{c.t(step.text)}</span>
          </li>
        {/each}
      </ol>
      <div class="actions">
        <!-- svelte-ignore a11y_autofocus -->
        <button class="btn primary center" autofocus onclick={() => (c.dialog = null)}>
          {c.t('install.ok')}
        </button>
      </div>
    {/if}
  </div>
</Modal>

<style>
  .steps {
    display: grid;
    gap: 12px;
    margin: 8px 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: auto 76px 1fr;
    align-items: center;
    gap: 10px;
  }

  .num {
    display: grid;
    place-items: center;
    inline-size: 28px;
    block-size: 28px;
    border-radius: 50%;
    background: var(--primary-soft);
    color: var(--primary);
    font-weight: 700;
  }

  .icon svg {
    inline-size: 24px;
    block-size: 24px;
    fill: none;
    stroke: var(--primary);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  /* The last step is drawn like iOS's own "Add" button: a filled blue pill. */
  .icon.pill {
    block-size: 34px;
    padding-inline: 12px;
    border: 0;
    border-radius: 999px;
    background: #0a7cff;
  }

  .add {
    font-size: 0.8rem;
    font-weight: 800;
    color: #fff;
  }

  .safari {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 12px;
    margin: 8px 0 4px;
  }

  .icon {
    justify-self: center;
    display: grid;
    place-items: center;
    min-inline-size: 40px;
    padding-inline: 4px;
    block-size: 40px;
    border-radius: var(--radius);
    border: 1px solid var(--line);
    background: var(--surface);
  }
</style>
