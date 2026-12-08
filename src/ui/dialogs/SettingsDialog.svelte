<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import type { AnimSpeed, LanguagePref, Quality, ThemePref } from '../../core/settings';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';
  import Segmented from '../components/Segmented.svelte';

  let { controller: c }: { controller: AppController } = $props();
  const s = $derived(c.settings);
  const onOff = $derived([
    { value: true, label: c.t('settings.on') },
    { value: false, label: c.t('settings.off') },
  ]);
</script>

<Modal open={c.dialog === 'settings'} labelledby="settings-title" onclose={() => (c.dialog = null)}>
  <div class="panel settings">
    <div class="greca"></div>
    <h1 id="settings-title">{c.t('settings.title')}</h1>
    <button class="icon-button close" aria-label={c.t('settings.close')} onclick={() => (c.dialog = null)}>
      <Icon name="close" />
    </button>
    <div class="fields">
      <Segmented
        legend={c.t('settings.sound')}
        name="sound"
        options={onOff}
        value={s.sound}
        onchange={(v) => c.updateSettings({ sound: v === true })}
      />
      <Segmented
        legend={c.t('settings.haptics')}
        name="haptics"
        options={onOff}
        value={s.haptics}
        onchange={(v) => c.updateSettings({ haptics: v === true })}
      />
      <Segmented
        legend={c.t('settings.showLegal')}
        name="showLegal"
        options={onOff}
        value={s.showLegal}
        onchange={(v) => c.updateSettings({ showLegal: v === true })}
      />
      <Segmented
        legend={c.t('settings.theme')}
        name="theme"
        options={[
          { value: 'auto', label: c.t('settings.theme.auto') },
          { value: 'day', label: c.t('settings.theme.day') },
          { value: 'night', label: c.t('settings.theme.night') },
        ]}
        value={s.theme}
        onchange={(v) => c.updateSettings({ theme: v as ThemePref })}
      />
      <Segmented
        legend={c.t('settings.quality')}
        name="quality"
        options={[
          { value: 'low', label: c.t('settings.quality.low') },
          { value: 'medium', label: c.t('settings.quality.medium') },
          { value: 'high', label: c.t('settings.quality.high') },
        ]}
        value={s.quality}
        onchange={(v) => c.updateSettings({ quality: v as Quality })}
      />
      <Segmented
        legend={c.t('settings.animSpeed')}
        name="animSpeed"
        options={[
          { value: 'slow', label: c.t('settings.animSpeed.slow') },
          { value: 'normal', label: c.t('settings.animSpeed.normal') },
          { value: 'fast', label: c.t('settings.animSpeed.fast') },
        ]}
        value={s.animSpeed}
        onchange={(v) => c.updateSettings({ animSpeed: v as AnimSpeed })}
      />
      <Segmented
        legend={c.t('settings.hotseatCamera')}
        name="hotseat"
        options={onOff}
        value={s.hotseatRotate}
        onchange={(v) => c.updateSettings({ hotseatRotate: v === true })}
      />
      <Segmented
        legend={c.t('settings.language')}
        name="language"
        options={[
          { value: 'auto', label: c.t('settings.language.auto') },
          { value: 'es', label: 'Español' },
          { value: 'en', label: 'English' },
        ]}
        value={s.language}
        onchange={(v) => c.updateSettings({ language: v as LanguagePref })}
      />
    </div>
    <p class="about">
      {c.t('settings.about')}
      {c.t('settings.version', { version: __APP_VERSION__ })}
    </p>
  </div>
</Modal>

<style>
  .settings {
    inline-size: min(28rem, calc(100vw - 1.5rem));
    max-block-size: calc(100dvh - var(--safe-top) - var(--safe-bottom) - 2rem);
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .fields {
    display: grid;
    gap: 0.9rem;
    margin-block-start: 0.5rem;
  }

  .about {
    margin-block-start: 1rem;
    font-size: 0.85rem;
    color: var(--aegean-dark);
  }
</style>
