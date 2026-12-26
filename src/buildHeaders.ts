/**
 * Cache rules for the built files, added to `_headers` when the app is built (vite.config.ts). A
 * built file's name carries a hash of its contents, so a browser can keep it for a year. Each file
 * is named, never `/assets/*`: Cloudflare answers a missing file with index.html (the single-page
 * app setting) and gives it the rule its address matches, so after a deploy or a rollback a browser
 * could keep that page under a script's name for a year.
 */

/** Cloudflare reads at most this many rules (https://developers.cloudflare.com/workers/static-assets/headers/). */
const MOST_RULES = 100;

export function withFileRules(headers: string, files: string[]): string {
  const rules = files.filter((f) => f.startsWith('assets/')).sort()
    .map((f) => `/${f}\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable\n`);
  const all = `${headers.trimEnd()}\n\n${rules.join('')}`;
  const count = all.split('\n').filter((l) => l.startsWith('/')).length;
  if (count > MOST_RULES) throw new Error(`_headers has ${count} rules; Cloudflare reads ${MOST_RULES}.`);
  return all;
}
