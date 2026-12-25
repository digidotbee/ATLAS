import type { Plugin } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { withFileRules } from './src/buildHeaders';

/** The website's version, shown as the masthead's **Vol.**: the PRD's own, which every shipped change moves on. */
const version = /\*\*Version (\d+\.\d+)/.exec(readFileSync(new URL('./docs/prd.md', import.meta.url), 'utf8'))?.[1];
if (!version) throw new Error('docs/prd.md names no version');

declare const process: { env: Record<string, string | undefined> };

// Names each built file in Cloudflare's `_headers`, so browsers keep it for a year.
const cacheRules: Plugin = {
  name: 'orivoir-cache-rules',
  apply: 'build',
  generateBundle(_options, bundle) {
    this.emitFile({ type: 'asset', fileName: '_headers', source: withFileRules(new TextDecoder().decode(readFileSync('public/_headers')), Object.keys(bundle)) });
  },
};

// M1 part 4 (D1): path routes need an absolute base. Cloudflare serves the app at `/`; the GitHub
// Pages build, kept until the move, sets ORIVOIR_BASE=/ATLAS/ (the router matches it without case).
export default defineConfig({
  base: process.env.ORIVOIR_BASE || '/',
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [react(), cacheRules],
  test: {
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, 'e2e/**', 'e2e-cloud/**'],
    // Unit tests never reach a Supabase project, whatever a developer's .env files say;
    // cloud behavior is tested with src/cloud/fakeRepo.ts and the e2e-cloud flows.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
  },
});
