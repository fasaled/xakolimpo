<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import type { MessageKey } from '../../core/i18n';
  import Icon, { type IconName } from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';

  // iOS has no install prompt: these are the "Add to Home Screen" steps.
  let { controller: c }: { controller: AppController } = $props();

  const steps: { icon: IconName; text: MessageKey }[] = [
    { icon: 'share', text: 'install.share' },
    { icon: 'install', text: 'install.add' },
    { icon: 'play', text: 'install.confirm' },
  ];
</script>

<Modal open={c.dialog === 'installIos'} labelledby="install-title" onclose={() => (c.dialog = null)}>
  <div class="sheet">
    <h1 id="install-title">{c.t('install.title')}</h1>
    <ol class="steps">
      {#each steps as step, i (step.text)}
        <li>
          <span class="num" aria-hidden="true">{i + 1}</span>
          <span class="icon"><Icon name={step.icon} /></span>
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
    grid-template-columns: auto auto 1fr;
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

  .icon {
    display: grid;
    place-items: center;
    inline-size: 40px;
    block-size: 40px;
    border-radius: var(--radius);
    border: 1px solid var(--line);
    background: var(--surface);
  }
</style>
