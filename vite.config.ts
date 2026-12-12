import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

declare const process: { env: Record<string, string | undefined> };

// M1 part 4 (D1): path routes need an absolute base. Cloudflare serves the app at `/`; the GitHub
// Pages build, kept until the move, sets ORIVOIR_BASE=/ATLAS/ (the router matches it without case).
export default defineConfig({
  base: process.env.ORIVOIR_BASE || '/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, 'e2e/**', 'e2e-cloud/**'],
    // Unit tests never reach a Supabase project, whatever a developer's .env files say;
    // cloud behavior is tested with src/cloud/fakeRepo.ts and the e2e-cloud flows.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
  },
});
