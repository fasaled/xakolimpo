import { createAppleSplashScreens, defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Generates the PWA icons in public/ from the original pixel-art source (npm run icons).
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    png: { compressionLevel: 9, quality: 90 },
    maskable: { ...minimal2023Preset.maskable, padding: 0.15, resizeOptions: { background: '#3BA7F0' } },
    apple: { ...minimal2023Preset.apple, padding: 0.1, resizeOptions: { background: '#3BA7F0' } },
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    // iOS standalone launch screens (portrait game; iOS needs one image per screen size).
    appleSplashScreens: createAppleSplashScreens(
      {
        padding: 0.35,
        resizeOptions: { background: '#3BA7F0', fit: 'contain' },
        linkMediaOptions: { log: true, addMediaScreen: true, basePath: './', xhtml: false },
        png: { compressionLevel: 9, quality: 80 },
      },
      [
        'iPhone 17 Pro Max',
        'iPhone 17 Pro',
        'iPhone Air',
        'iPhone 17',
        'iPhone 16 Pro Max',
        'iPhone 16 Pro',
        'iPhone 16 Plus',
        'iPhone 16',
        'iPhone 14',
        'iPhone 13 mini',
        'iPhone SE 4.7"',
        'iPad Air 11"',
      ],
    ),
  },
  images: ['assets/icon.svg'],
});
