<script lang="ts">
  import { cleanName, MAX_NAME } from '../../core/friends';
  import type { AppController } from '../../app/controller.svelte';
  import { PIECE_STYLES, type AnimSpeed, type LanguagePref, type ThemePref } from '../../core/settings';
  import Credits from '../components/Credits.svelte';
  import Icon from '../components/Icon.svelte';
  import Modal from '../components/Modal.svelte';
  import Piece from '../components/Piece.svelte';
  import Segmented from '../components/Segmented.svelte';
  import SwitchRow from '../components/SwitchRow.svelte';

  let { controller: c }: { controller: AppController } = $props();
  const s = $derived(c.settings);
</script>

<Modal
  open={c.dialog === 'settings'}
  labelledby="settings-title"
  facingTop={c.dialogFlipped}
  onclose={() => (c.dialog = null)}
>
  <div class="sheet settings">
    <h1 id="settings-title">{c.t('settings.title')}</h1>
    <button
      class="icon-button bare close"
      aria-label={c.t('settings.close')}
      onclick={() => (c.dialog = null)}
    >
      <Icon name="close" />
    </button>
    <div class="fields">
      <fieldset>
        <legend>{c.t('settings.pieceStyle')}</legend>
        <div class="styles">
          {#each PIECE_STYLES as style (style)}
            <label class="style" class:selected={s.pieceStyle === style} data-style={style}>
              <input
                type="radio"
                name="pieceStyle"
                checked={s.pieceStyle === style}
                onchange={() => c.updateSettings({ pieceStyle: style })}
              />
              <span class="preview" aria-hidden="true">
                <span class="sq"><Piece type="n" color="w" /></span>
                <span class="sq dark"><Piece type="n" color="b" /></span>
              </span>
              {c.t(`settings.pieceStyle.${style}`)}
            </label>
          {/each}
        </div>
      </fieldset>
      <div class="switches">
        <SwitchRow
          label={c.t('settings.sound')}
          checked={s.sound}
          onchange={(v) => c.updateSettings({ sound: v })}
        />
        <SwitchRow
          label={c.t('settings.haptics')}
          checked={s.haptics}
          onchange={(v) => c.updateSettings({ haptics: v })}
        />
        <SwitchRow
          label={c.t('settings.showLegal')}
          checked={s.showLegal}
          onchange={(v) => c.updateSettings({ showLegal: v })}
        />
        <SwitchRow
          label={c.t('settings.owl')}
          checked={s.owl}
          onchange={(v) => c.updateSettings({ owl: v })}
        />
      </div>
      <label class="name-field">
        <span>{c.t('settings.name')}<small>{c.t('settings.nameHint')}</small></span>
        <input
          type="text"
          value={s.name}
          maxlength={MAX_NAME}
          autocomplete="nickname"
          onchange={(e) => c.updateSettings({ name: cleanName(e.currentTarget.value) })}
        />
      </label>
      <Segmented
        legend={c.t('settings.theme')}
        name="theme"
        options={[
          { value: 'auto', label: c.t('settings.theme.auto') },
          { value: 'light', label: c.t('settings.theme.light') },
          { value: 'dark', label: c.t('settings.theme.dark') },
        ]}
        value={s.theme}
        onchange={(v) => c.updateSettings({ theme: v as ThemePref })}
      />
      <Segmented
        legend={c.t('settings.view')}
        name="view"
        options={[
          { value: 'perspective', label: c.t('view.perspective') },
          { value: 'flat', label: c.t('view.flat') },
        ]}
        value={s.view}
        onchange={(v) => c.updateSettings({ view: v === 'flat' ? 'flat' : 'perspective' })}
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
    <Credits controller={c} />
  </div>
</Modal>

<style>
  .switches {
    display: grid;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--lift);
  }

  .settings {
    max-block-size: calc(100dvh - var(--safe-top) - 2rem);
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .fields {
    display: grid;
    gap: 16px;
    margin-block-start: 4px;
  }

  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-inline-size: 0;
  }

  legend {
    margin-block-end: 6px;
    color: var(--muted);
    font-size: 0.9rem;
    font-weight: 700;
  }

  .styles {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }

  .style {
    display: grid;
    justify-items: center;
    gap: 6px;
    padding: 8px 6px 10px;
    border-radius: var(--radius);
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    font-weight: 700;
    font-size: 0.9rem;
    cursor: pointer;
  }

  .style.selected {
    border-color: var(--primary);
    box-shadow: inset 0 0 0 1px var(--primary);
  }

  .style:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .style input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .preview {
    display: grid;
    grid-template-columns: 1fr 1fr;
    inline-size: 100%;
    border-radius: 4px;
    overflow: hidden;
    border: 1px solid var(--frame-line);
  }

  .sq {
    aspect-ratio: 1;
    padding: 3px 5px;
    background: var(--sq-light);
  }

  .sq.dark {
    background: var(--sq-dark);
  }

  .about {
    margin-block-start: 16px;
    font-size: 0.85rem;
    color: var(--muted);
  }

  .name-field {
    display: grid;
    gap: 6px;
    font-weight: 700;
  }

  .name-field small {
    display: block;
    font-weight: 400;
    font-size: 0.85rem;
    color: var(--muted);
  }

  .name-field input {
    min-block-size: 48px;
    padding-inline: 12px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
  }
</style>
