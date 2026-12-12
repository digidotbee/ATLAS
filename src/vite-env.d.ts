/// <reference types="vite/client" />

// M1 part 2: the only values the browser gets from the build (see src/cloud/config.ts).
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}
