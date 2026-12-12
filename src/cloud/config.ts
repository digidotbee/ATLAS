/**
 * Which Supabase project, if any, this build talks to (M1 part 2).
 *
 * The browser gets only the project URL and its publishable key (`sb_publishable_…`), from
 * `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` at build time. Secret keys never reach
 * the client, and the legacy anon key isn't accepted (Supabase deprecates it in early 2027).
 *
 * A build without both values runs in browser-only mode, as every build before M1 part 2 did.
 * `VITE_GOOGLE_SIGN_IN=on` adds **Continue with Google**, once the Supabase project's Google
 * provider is set up (PRD v0.40).
 */
export type CloudConfig =
  | { state: 'off' }
  | { state: 'on'; url: string; publishableKey: string; google: boolean }
  | { state: 'invalid'; message: string };

export function readCloudConfig(env: { VITE_SUPABASE_URL?: string; VITE_SUPABASE_PUBLISHABLE_KEY?: string; VITE_GOOGLE_SIGN_IN?: string }): CloudConfig {
  const url = env.VITE_SUPABASE_URL?.trim() ?? '';
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';
  if (!url && !key) return { state: 'off' };
  if (!url || !key) {
    return { state: 'invalid', message: 'This build has only one of VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY. Set both, or neither for browser-only mode.' };
  }
  if (!key.startsWith('sb_publishable_')) {
    return { state: 'invalid', message: 'VITE_SUPABASE_PUBLISHABLE_KEY must be the project’s publishable key (sb_publishable_…), not the legacy anon key or a secret key.' };
  }
  try {
    new URL(url);
  } catch {
    return { state: 'invalid', message: `VITE_SUPABASE_URL isn't a URL: "${url}".` };
  }
  // Continue with Google (PRD v0.40) shows only once the project's Google provider is set up.
  return { state: 'on', url, publishableKey: key, google: env.VITE_GOOGLE_SIGN_IN?.trim() === 'on' };
}

export const cloudConfig: CloudConfig = readCloudConfig(import.meta.env);
