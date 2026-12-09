import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Generates the PWA icons from the original SVG source (npm run icons); scripts/launch-assets.mjs
// then moves them to public/ and makes the launch screens and the rounded icons.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    png: { compressionLevel: 9, quality: 90 },
    // The icon is full-bleed art whose key shapes (the knight and its base) sit inside the maskable safe zone.
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: { background: '#0e5e6f' } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#0e5e6f' } },
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    // Launch screens and the rounded "any" icons come from scripts/launch-assets.mjs.
  },
  images: ['assets/icon.svg'],
});
