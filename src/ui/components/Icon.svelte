<script lang="ts" module>
  /** Line icons drawn for Xakolimpo, 24×24, stroked with the current colour. */
  const ICONS = {
    bot: 'M7 8h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3zM12 8V4M9 13h.01M15 13h.01M9 17h6',
    two: 'M5 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M13 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5',
    play: 'M7 4l12 8l-12 8z',
    settings:
      'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
    undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
    list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
    menu: 'M4 6h16M4 12h16M4 18h16',
    close: 'M6 6l12 12M18 6L6 18',
    back: 'M15 5l-7 7l7 7',
    info: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v6M12 7.5h.01',
    flag: 'M5 21V4M5 4h11l-2 4l2 4H5',
    restart: 'M4 4v6h6M5.5 15a7 7 0 1 0 1.6-7.3L4 10',
    exit: 'M14 4h5v16h-5M10 8l-4 4l4 4M6 12h10',
    hint: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.6.6.8 1.4.8 2.4h6c0-1 .2-1.8.8-2.4A6 6 0 0 0 12 3z',
    install: 'M12 3v12M7 10l5 5l5-5M5 21h14',
    share: 'M12 3v12M8 7l4-4l4 4M7 11H5v10h14V11h-2',
    view: 'M7 6h10l4 13H3zM5 13h14M9 6l-2 13M15 6l2 13',
    clock: 'M3 13a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 9v4l2.5 2M10 2h4M12 2v2',
    games: 'M3 12a9 9 0 1 0 2.6-6.4M3 4v5h5M12 7v5l3 2',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    first: 'M18 5l-7 7l7 7M7 5v14',
    prev: 'M15 5l-7 7l7 7',
    next: 'M9 5l7 7l-7 7',
    last: 'M6 5l7 7l-7 7M17 5v14',
    shuffle: 'M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3l-3 3M18 14l3 3l-3 3',
    scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 12h8',
    draw: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 10h8M8 14h8',
    edit: 'M4 20h4L19 9l-4-4L4 16v4M13 7l4 4',
    friends:
      'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c1.8.8 3 2.6 3 4.7V20',
    code: 'M8 7l-5 5l5 5M16 7l5 5l-5 5M13.5 5l-3 14',
    scroll: 'M7 3h10v14a3 3 0 0 0 3 3H8a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2M9 8h5M9 12h5',
    person: 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7',
    external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    /** The free board's tools: an arrow pointer to move pieces, an eraser to take them off. */
    pointer: 'M6 3l13 7l-5.5 1.8l3.2 5.6l-2.6 1.5l-3.2-5.6L7 17.5z',
    eraser:
      'M9 20h11M4.7 15.3l9.6-9.6a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 19H8.4l-3.7-3.7zM9.5 10.5l5 5',
    flip: 'M20 11a8 8 0 0 0-14.3-4.9M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9M20 20v-4h-4',
    clipboard:
      'M9 3h6v3H9zM9 4.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5.5a1 1 0 0 0-1-1h-3M9 11h6M9 15h4',
    /** FEN: copy it out, paste one in, load what the box holds onto the board. */
    copy: 'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM16 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3',
    paste:
      'M9 3h6v3H9zM9 4.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5.5a1 1 0 0 0-1-1h-3M12 10v7M9 14l3 3l3-3',
    load: 'M3 12h11M10 8l4 4l-4 4M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5',
    odds: 'M12 4v16M7 20h10M5 7h14M5 7l-2.5 6a2.5 2 0 0 0 5 0zM19 7l-2.5 6a2.5 2 0 0 0 5 0zM12 4h.01',
  } as const;
  export type IconName = keyof typeof ICONS;
</script>

<script lang="ts">
  let { name, size = 24 }: { name: IconName; size?: number } = $props();
</script>

<svg class="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
  <path d={ICONS[name]} />
</svg>

<style>
  .icon {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
