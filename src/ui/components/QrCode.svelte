<script lang="ts">
  import { encode } from 'uqr';

  /**
   * A QR code as one SVG path: dark modules on a white card with the standard quiet zone, so any
   * camera reads it in light and dark themes alike.
   */
  let { text, label }: { text: string; label: string } = $props();

  const QUIET = 4;
  const qr = $derived(encode(text, { ecc: 'M', border: 0 }));
  const size = $derived(qr.size + QUIET * 2);
  const path = $derived.by(() => {
    let d = '';
    qr.data.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        if (!row[x]) {
          x++;
          continue;
        }
        const start = x;
        while (x < row.length && row[x]) x++;
        d += `M${start + QUIET} ${y + QUIET}h${x - start}v1h${start - x}z`;
      }
    });
    return d;
  });
</script>

<svg class="qr" viewBox="0 0 {size} {size}" role="img" aria-label={label} shape-rendering="crispEdges">
  <rect width={size} height={size} fill="#fff" />
  <path d={path} fill="#111" />
</svg>

<style>
  .qr {
    display: block;
    inline-size: min(100%, 300px);
    aspect-ratio: 1;
    margin-inline: auto;
    border-radius: 12px;
    box-shadow: var(--lift);
  }
</style>
