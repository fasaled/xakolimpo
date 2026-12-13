// Globals defined at build time (vite.config.ts).
declare global {
  const __APP_VERSION__: string;
  /** Whether this build includes Vercel Web Analytics: only builds made on Vercel do. */
  const __VERCEL_ANALYTICS__: boolean;
}

export {};
