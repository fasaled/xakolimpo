<script lang="ts">
  /** One on/off setting: its name on the left, a switch on the right; the whole row toggles it. */
  let {
    label,
    hint,
    checked,
    onchange,
  }: { label: string; hint?: string; checked: boolean; onchange: (value: boolean) => void } = $props();
</script>

<label class="row">
  <span class="label">
    {label}{#if hint}<small>{hint}</small>{/if}
  </span>
  <input type="checkbox" role="switch" {checked} onchange={(e) => onchange(e.currentTarget.checked)} />
</label>

<style>
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-block-size: 52px;
    padding: 6px 14px;
    font-weight: 700;
    cursor: pointer;
  }

  .label small {
    display: block;
    margin-block-start: 2px;
    color: var(--muted);
    font-size: 0.85rem;
    font-weight: 400;
  }

  .row + :global(.row) {
    border-block-start: 1px solid var(--line);
  }

  /* The switch: a track with a knob, drawn on the native checkbox so it keeps its semantics. */
  input {
    flex: none;
    appearance: none;
    position: relative;
    inline-size: 46px;
    block-size: 28px;
    margin: 0;
    border-radius: 999px;
    background: color-mix(in srgb, var(--muted) 38%, var(--surface));
    cursor: pointer;
    transition: background-color 0.18s;
  }

  input::after {
    content: '';
    position: absolute;
    inset: 3px auto 3px 3px;
    inline-size: 22px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.25);
    transition: translate 0.18s cubic-bezier(0.3, 0.7, 0.3, 1);
  }

  input:checked {
    background: var(--solid);
  }

  input:checked::after {
    translate: 18px 0;
  }

  input:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    input,
    input::after {
      transition: none;
    }
  }
</style>
