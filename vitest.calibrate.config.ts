import { defineConfig } from 'vitest/config';

// `npm run calibrate`: slow, so kept out of `npm test`. See tests/calibration/match.ts.
export default defineConfig({
  test: {
    include: ['tests/calibration/*.calib.ts'],
    environment: 'node',
    testTimeout: 0,
  },
});
