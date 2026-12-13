<script lang="ts">
  type T = string | boolean;
  let {
    legend,
    name,
    options,
    value,
    onchange,
  }: {
    legend: string;
    name: string;
    options: { value: T; label: string }[];
    value: T;
    onchange: (value: T) => void;
  } = $props();
</script>

<fieldset>
  <legend>{legend}</legend>
  <div class="segmented" style:--count={options.length}>
    {#each options as option (String(option.value))}
      <label class:selected={value === option.value}>
        <input type="radio" {name} checked={value === option.value} onchange={() => onchange(option.value)} />
        {option.label}
      </label>
    {/each}
  </div>
</fieldset>

<style>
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

  .segmented {
    display: grid;
    grid-template-columns: repeat(var(--count), 1fr);
    padding: 3px;
    gap: 3px;
    border-radius: var(--radius);
    background: var(--surface-2);
    border: 1px solid var(--line);
  }

  label {
    display: grid;
    place-items: center;
    min-block-size: var(--target-size);
    padding: 4px 6px;
    border-radius: 9px;
    font-weight: 700;
    text-align: center;
    cursor: pointer;
  }

  label.selected {
    background: var(--surface);
    color: var(--primary);
    box-shadow:
      0 0 0 1px var(--line),
      var(--lift);
  }

  label:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }
</style>
