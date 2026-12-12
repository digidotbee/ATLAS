import { defineConfig } from '@playwright/test';

/**
 * M1 part 2: browser flows against a local Supabase with auth (`supabase start`), run by
 * scripts/e2e-cloud.sh. The app is built into dist-cloud/ with that stack's URL and publishable
 * key, and the sign-in codes are read from the stack's Mailpit.
 */
const baseURL = 'http://127.0.0.1:4174/ATLAS/';

export default defineConfig({
  testDir: './e2e-cloud',
  // One stack, one mailbox: run the flows one after another.
  workers: 1,
  use: { baseURL, browserName: 'chromium', locale: 'en-US' },
  webServer: {
    command: 'npx vite preview --outDir dist-cloud --host 127.0.0.1 --port 4174 --strictPort --base /ATLAS/',
    url: baseURL,
  },
});
