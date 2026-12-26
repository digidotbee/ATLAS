import { describe, expect, it } from 'vitest';
import headersFile from '../public/_headers?raw';
import { withFileRules } from './buildHeaders';

describe('cache rules for built files', () => {
  it('names each built file, so a missing one is never kept', () => {
    const out = withFileRules(headersFile, ['index.html', 'assets/index-abc.js', 'assets/a-1.css']);
    expect(out).toContain('\n/assets/index-abc.js\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable\n');
    expect(out).toContain('\n/assets/a-1.css\n');
    expect(out).not.toMatch(/^\/assets\/\*/m);
    expect(out).not.toMatch(/^\/index\.html/m);
    expect(out.startsWith(headersFile.trimEnd())).toBe(true);
  });

  it('stops the build past the number of rules Cloudflare reads', () => {
    expect(() => withFileRules(headersFile, Array.from({ length: 100 }, (_, i) => `assets/f-${i}.js`))).toThrow('101 rules');
  });
});
