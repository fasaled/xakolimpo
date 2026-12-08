<script lang="ts">
  import type { AppController } from '../../app/controller.svelte';
  import { AUTHOR_SITE, AUTHOR_URL, SOURCE_URL } from '../links';

  // "Source code · Made by fasl.dev": opened in the browser, outside the app.
  let { controller: c }: { controller: AppController } = $props();
</script>

<p class="credits">
  <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">{c.t('about.source')}</a>
  <span aria-hidden="true">·</span>
  <span>
    {c.t('about.madeBy')} <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">{AUTHOR_SITE}</a>
  </span>
</p>

<style>
  .credits {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px 8px;
    margin: 0;
    color: var(--muted);
    font-size: 0.9rem;
  }

  a {
    display: inline-flex;
    align-items: center;
    min-block-size: var(--target-size);
    color: var(--primary);
    font-weight: 700;
    text-underline-offset: 3px;
  }
</style>
