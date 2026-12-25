/// <reference types="vite/client" />

/** The website's version, from docs/prd.md (vite.config.ts). */
declare const __APP_VERSION__: string;

// M1 part 2: the only values the browser gets from the build (see src/cloud/config.ts).
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}
