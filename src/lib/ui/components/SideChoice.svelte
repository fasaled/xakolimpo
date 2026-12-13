<script lang="ts" generics="T extends string">
  import Icon from './Icon.svelte';
  import Piece from './Piece.svelte';

  /**
   * A choice of side, each with its king (or the shuffle icon for random): the look of the colour
   * picker on the bot's ladder, filled when chosen.
   */
  let {
    legend,
    name,
    options,
    value,
    onchange,
  }: {
    legend: string;
    name: string;
    options: { value: T; label: string; king?: 'w' | 'b' }[];
    value: T;
    onchange: (value: T) => void;
  } = $props();
</script>

<fieldset>
  <legend>{legend}</legend>
  <div class="segmented" style:--count={options.length}>
    {#each options as option (option.value)}
      <label class:selected={value === option.value}>
        <input type="radio" {name} checked={value === option.value} onchange={() => onchange(option.value)} />
        {#if option.king}
          <span class="king"><Piece type="k" color={option.king} /></span>
        {:else}
          <Icon name="shuffle" size={20} />
        {/if}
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
    margin-block-end: 6px;
  }

  .segmented {
    display: grid;
    grid-template-columns: repeat(var(--count), 1fr);
    gap: 6px;
  }

  label {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-block-size: 48px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    font-weight: 700;
    cursor: pointer;
  }

  label.selected {
    background: var(--solid);
    border-color: var(--solid);
    color: var(--on-solid);
  }

  label:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .king {
    inline-size: 20px;
    block-size: 24px;
  }
</style>
