<script lang="ts">
  import { ICON_PIXELS, pixelPath, type IconName } from '../pixels';

  let { name, size = 24 }: { name: IconName; size?: number } = $props();
  const d = $derived(pixelPath(ICON_PIXELS[name]));
</script>

<svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" shape-rendering="crispEdges">
  <path {d} fill="currentColor" />
</svg>
