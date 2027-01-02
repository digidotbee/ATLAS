import type { Plugin } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { withFileRules } from './src/buildHeaders';
import { LEGAL_TITLES, legalHtml, type LegalName } from './src/domain/legalHtml';

/** The website's version, shown as the masthead's **Vol.**: the PRD's own, which every shipped change moves on. */
const version = /\*\*Version (\d+\.\d+)/.exec(readFileSync(new URL('./docs/prd.md', import.meta.url), 'utf8'))?.[1];
if (!version) throw new Error('docs/prd.md names no version');

/**
 * Whether the privacy policy and terms are finished (D14). Until every [[bracket]] in both is filled in, the app has
 * no page for them and no link to them. ORIVOIR_LEGAL_DRAFTS=1 shows the drafts in a build for review, never a deploy.
 */
const legalText = (name: LegalName) => readFileSync(new URL(`./docs/legal/${name}.md`, import.meta.url), 'utf8');
const legalReady = () => !(legalText('privacy') + legalText('terms')).includes('[[') || process.env.ORIVOIR_LEGAL_DRAFTS === '1';

declare const process: { env: Record<string, string | undefined> };

// Names each built file in Cloudflare's `_headers`, so browsers keep it for a year.
const cacheRules: Plugin = {
  name: 'orivoir-cache-rules',
  apply: 'build',
  generateBundle(_options, bundle) {
    this.emitFile({ type: 'asset', fileName: '_headers', source: withFileRules(new TextDecoder().decode(readFileSync('public/_headers')), Object.keys(bundle)) });
  },
};

/**
 * What a visitor without scripts gets, such as a checker reading the site (D14): the home page's name, purpose and
 * links, and the policy and terms in full, as their own files. The app replaces both when it starts.
 */
const servedText: Plugin = {
  name: 'ifcancan-served-text',
  enforce: 'post',
  transformIndexHtml(html, { server }) {
    const base = process.env.ORIVOIR_BASE || '/';
    const links = legalReady() && !server ? `\n        <p><a href="${base}privacy">Privacy Policy</a> · <a href="${base}terms">Terms</a></p>` : '';
    return html.replace('<!-- legal links -->', () => links.trim());
  },
  generateBundle(_options, bundle) {
    const shell = bundle['index.html'];
    if (!legalReady() || shell?.type !== 'asset') return;
    for (const name of Object.keys(LEGAL_TITLES) as LegalName[]) {
      const source = String(shell.source)
        .replace(/<title>[^<]*/, `<title>${LEGAL_TITLES[name]} · ifcancan`)
        .replace('<div id="root"></div>', () => `<div id="root"><main class="page narrow legal-page">${legalHtml(legalText(name), process.env.ORIVOIR_BASE || '/')}</main></div>`)
        .replace(/\s*<noscript>[\s\S]*?<\/noscript>/, '');
      this.emitFile({ type: 'asset', fileName: `${name}.html`, source });
    }
  },
};

// M1 part 4 (D1): path routes need an absolute base. Cloudflare serves the app at `/`; the GitHub
// Pages build, kept until the move, sets ORIVOIR_BASE=/ATLAS/ (the router matches it without case).
export default defineConfig({
  base: process.env.ORIVOIR_BASE || '/',
  define: { __APP_VERSION__: JSON.stringify(version), __LEGAL_READY__: JSON.stringify(legalReady()) },
  plugins: [react(), cacheRules, servedText],
  test: {
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, 'e2e/**', 'e2e-cloud/**'],
    // Unit tests never reach a Supabase project, whatever a developer's .env files say;
    // cloud behavior is tested with src/cloud/fakeRepo.ts and the e2e-cloud flows.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
  },
});
