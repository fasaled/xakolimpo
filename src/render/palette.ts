/** Art direction A, colourful version (PLAN.md §4 bis). sRGB hex values. */
export const PALETTE = {
  aegean: 0x0fa3b8,
  aegeanDark: 0x0b6e7f,
  sky: 0x3ba7f0,
  skyLight: 0xbfe6ff,
  marble: 0xf5f7ff,
  marbleShade: 0xdde3f0,
  gold: 0xffc233,
  goldDeep: 0xd99a12,
  obsidian: 0x3a2a6b,
  obsidianDeep: 0x2a1d52,
  styx: 0x2ee6c5,
  olive: 0x6bcb3b,
  ember: 0xff4136,
  // Board
  squareLight: 0xe9d6a6,
  squareDark: 0x4a9b8f,
  frame: 0xf1ead8,
  plinth: 0xd9dde8,
  cloud: 0xffffff,
} as const;

export interface SidePalette {
  body: number;
  shade: number;
  trim: number;
  accent: number;
}

export const SIDES: Record<'w' | 'b', SidePalette> = {
  w: { body: PALETTE.marble, shade: PALETTE.marbleShade, trim: PALETTE.gold, accent: PALETTE.goldDeep },
  b: { body: PALETTE.obsidian, shade: PALETTE.obsidianDeep, trim: PALETTE.styx, accent: 0x7b5cff },
};
