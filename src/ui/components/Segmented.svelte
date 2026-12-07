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
    font-weight: 700;
    margin-block-end: 0.35rem;
  }

  .segmented {
    display: grid;
    grid-template-columns: repeat(var(--count), 1fr);
    gap: 0.35rem;
  }

  label {
    display: grid;
    place-items: center;
    min-block-size: var(--target-size);
    padding: 0.25rem 0.4rem;
    border: 3px solid var(--obsidian);
    background: #fff;
    font-weight: 700;
    text-align: center;
    clip-path: var(--pixel-corners);
    cursor: pointer;
  }

  label.selected {
    background: var(--aegean);
    color: #fff;
  }

  label:has(input:focus-visible) {
    outline: 3px solid var(--styx);
    outline-offset: -6px;
  }

  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }
</style>
