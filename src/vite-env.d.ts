/// <reference types="vite/client" />

/** The website's version, from docs/prd.md (vite.config.ts). */
declare const __APP_VERSION__: string;
/** Whether the privacy policy and terms are finished (vite.config.ts, D14). */
declare const __LEGAL_READY__: boolean;

// M1 part 2: the only values the browser gets from the build (see src/cloud/config.ts).
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}
