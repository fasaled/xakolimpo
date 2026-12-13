<!--
  An address the app does not have. The app's screens live in the (app) group, under a layout this
  page sits outside of, so it hands the address over to the menu, which takes it from there.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';

  onMount(() => {
    void goto(resolve('/(app)'), { replace: true });
  });
</script>
