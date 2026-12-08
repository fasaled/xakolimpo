/** Art direction A, colourful version (PLAN.md §4 bis). sRGB hex values. */
export const PALETTE = {
  aegean: 0x0fa3b8,
  aegeanDark: 0x0b6e7f,
  sky: 0x3ba7f0,
  skyLight: 0xbfe6ff,
  marble: 0xf5f7ff,
  marbleShade: 0xc3cce3,
  gold: 0xffc233,
  goldDeep: 0xd99a12,
  obsidian: 0x3a2a6b,
  obsidianDeep: 0x2a1d52,
  styx: 0x2ee6c5,
  olive: 0x6bcb3b,
  ember: 0xff4136,
  bronze: 0xb8743a,
  laurel: 0x7fbf3f,
  // Board: light squares are a warm sandstone, darker than the marble pieces so white
  // pieces still stand out in greyscale; dark squares are serpentine green.
  squareLight: 0xdcc084,
  squareDark: 0x3f8f84,
  frame: 0xf1ead8,
  frameEdge: 0xe2d6b8,
  coordinates: 0x0b6e7f,
  plinth: 0xd9dde8,
  cloud: 0xffffff,
  rock: 0x8a7f99,
  rockDark: 0x645a78,
  grass: 0x6bcb3b,
  // Night sky (PLAN.md §4 bis, «Olimpo de noche»)
  nightTop: 0x0f0b2e,
  nightBottom: 0x3a2f7a,
} as const;

export interface SidePalette {
  body: number;
  shade: number;
  trim: number;
  accent: number;
  /** Small dark details (eyes, helmet slit) that must read against the body. */
  detail: number;
}

export const SIDES: Record<'w' | 'b', SidePalette> = {
  w: {
    body: PALETTE.marble,
    shade: PALETTE.marbleShade,
    trim: PALETTE.gold,
    accent: PALETTE.laurel,
    detail: 0x1e2a5a,
  },
  b: {
    body: PALETTE.obsidian,
    shade: PALETTE.obsidianDeep,
    trim: PALETTE.styx,
    accent: PALETTE.bronze,
    detail: PALETTE.styx,
  },
};
