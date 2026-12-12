import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Relative base: works at https://digidotbee.github.io/ATLAS/ regardless of path casing (hash routing).
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, 'e2e/**', 'e2e-cloud/**'],
    // Unit tests never reach a Supabase project, whatever a developer's .env files say;
    // cloud behavior is tested with src/cloud/fakeRepo.ts and the e2e-cloud flows.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
  },
});
