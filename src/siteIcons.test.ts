import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A relative icon link resolves under /invite/<token>/ on a group link's page, where no file
// exists, so link previews showed no icon beside orivoir.com.
describe('site icons', () => {
  const html = new TextDecoder().decode(readFileSync('index.html'));
  const links = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)].map((m) => m[1]);

  it('CREW-07 every icon link starts at the site root and its file exists, so previews can show it from any page', () => {
    expect(links).toEqual(['/favicon.svg', '/icon-192.png', '/apple-touch-icon.png']);
    for (const href of [...links, '/favicon.ico']) expect(readFileSync(`public${href}`).length).toBeGreaterThan(0);
  });
});
