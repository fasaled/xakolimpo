<script lang="ts">
  import { cleanName, MAX_NAME } from '../../core/friends';
  import type { AppController } from '../../app/controller.svelte';
  import {
    PIECE_STYLES,
    type AnimSpeed,
    type Backdrop,
    type LanguagePref,
    type ThemePref,
  } from '../../core/settings';
  import Icon from '../components/Icon.svelte';
  import { AUTHOR_SITE, AUTHOR_URL, SOURCE_PUBLIC, SOURCE_URL } from '../links';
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
      <Segmented
        legend={c.t('settings.backdrop')}
        name="backdrop"
        options={[
          { value: 'plain', label: c.t('settings.backdrop.plain') },
          { value: 'olympus', label: c.t('settings.backdrop.olympus') },
        ]}
        value={s.backdrop}
        onchange={(v) => c.updateSettings({ backdrop: v as Backdrop })}
      />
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
        <SwitchRow
          label={c.t('settings.liveScenery')}
          checked={s.liveScenery}
          onchange={(v) => c.updateSettings({ liveScenery: v })}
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
          { value: 'time', label: c.t('settings.theme.time') },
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
    {#if c.installMode}
      <section class="about" aria-labelledby="app-title">
        <h2 id="app-title">{c.t('settings.appTitle')}</h2>
        <div class="rows">
          <button class="row" onclick={() => void c.install()}>
            <Icon name="install" />
            <span class="text">{c.t('settings.install')}<small>{c.t('settings.installHint')}</small></span>
          </button>
        </div>
      </section>
    {/if}
    <section class="about" aria-labelledby="records-title">
      <h2 id="records-title">{c.t('settings.recordsTitle')}</h2>
      <div class="rows">
        <button class="row" disabled={!c.hasRecords} onclick={() => c.openDialog('confirmResetRecords')}>
          <Icon name="restart" />
          <span class="text">
            {c.t('settings.resetRecords')}
            <small>{c.t(c.hasRecords ? 'settings.resetRecordsHint' : 'settings.noRecords')}</small>
          </span>
        </button>
      </div>
    </section>
    <section class="about" aria-labelledby="privacy-title">
      <h2 id="privacy-title">{c.t('settings.privacyTitle')}</h2>
      <div class="switches">
        <SwitchRow
          label={c.t('settings.analytics')}
          hint={c.t('settings.analyticsHint')}
          checked={s.analytics}
          onchange={(v) => c.updateSettings({ analytics: v })}
        />
      </div>
    </section>
    <section class="about" aria-labelledby="about-title">
      <h2 id="about-title">{c.t('settings.aboutTitle')}</h2>
      <div class="rows">
        <div class="row app">
          <span class="text">
            <b>Xakolimpo</b>
            <small>{c.t(SOURCE_PUBLIC ? 'settings.about' : 'settings.engine')}</small>
          </span>
          <span class="version">{c.t('settings.version', { version: __APP_VERSION__ })}</span>
        </div>
        <!-- Links leave the app for the browser (↗); Licences stays in it (›). -->
        {#if SOURCE_PUBLIC}
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another site, not a route -->
          <a class="row" href={SOURCE_URL} target="_blank" rel="noopener noreferrer">
            <Icon name="code" />
            <span class="text">{c.t('about.source')}</span>
            <span class="go"><Icon name="external" size={18} /></span>
          </a>
        {/if}
        <button class="row" onclick={() => c.openDialog('licenses')}>
          <Icon name="scroll" />
          <span class="text">{c.t('about.licenses')}</span>
          <span class="go"><Icon name="next" size={18} /></span>
        </button>
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another site, not a route -->
        <a class="row" href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">
          <Icon name="person" />
          <span class="text">{c.t('about.madeBy')} {AUTHOR_SITE}</span>
          <span class="go"><Icon name="external" size={18} /></span>
        </a>
      </div>
    </section>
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
    /* minmax(0, …): Safari would otherwise widen each square to the piece drawing's own size. */
    grid-template-columns: repeat(2, minmax(0, 1fr));
    inline-size: 100%;
    border-radius: 4px;
    border: 1px solid var(--frame-line);
  }

  /*
   * The squares round their own outer corners instead of the preview clipping them, and the
   * pieces drop their shadow: Safari could leave a filtered drawing inside a rounded clip
   * unpainted after it scrolled out of this sheet and back.
   */
  .sq {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    min-inline-size: 0;
    padding: 3px;
    background: var(--sq-light);
    border-radius: 3px 0 0 3px;
  }

  .sq.dark {
    background: var(--sq-dark);
    border-radius: 0 3px 3px 0;
  }

  /* Sized from the square's width: Safari does not resolve a height of 100% in an aspect-ratio box. */
  .sq :global(.piece-art) {
    inline-size: 80%;
    block-size: auto;
    aspect-ratio: 100 / 120;
    filter: none;
  }

  .about {
    display: grid;
    gap: 6px;
    margin-block-start: 20px;
  }

  .about h2 {
    margin: 0;
    color: var(--muted);
    font-size: 0.9rem;
    font-weight: 700;
  }

  .rows {
    display: grid;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--lift);
    overflow: hidden;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    min-block-size: 52px;
    padding: 10px 14px;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-weight: 700;
    text-align: start;
    text-decoration: none;
  }

  .row + .row {
    border-block-start: 1px solid var(--line);
  }

  a.row,
  button.row {
    cursor: pointer;
  }

  button.row:disabled {
    cursor: default;
    opacity: 0.55;
  }

  a.row:focus-visible,
  button.row:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
    border-radius: var(--radius);
  }

  .row :global(.icon) {
    color: var(--primary);
  }

  .text {
    flex: 1;
    display: grid;
    gap: 2px;
    min-inline-size: 0;
  }

  .text small {
    color: var(--muted);
    font-size: 0.85rem;
    font-weight: 400;
  }

  .version {
    flex: none;
    color: var(--muted);
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }

  .go {
    display: flex;
    color: var(--muted);
  }

  .go :global(.icon) {
    color: inherit;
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
