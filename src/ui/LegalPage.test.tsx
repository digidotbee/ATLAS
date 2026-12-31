import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import privacy from '../../docs/legal/privacy.md?raw';
import terms from '../../docs/legal/terms.md?raw';
import { LegalPage } from './LegalPage';
import { parsePath } from './router';

afterEach(() => { cleanup(); vi.resetModules(); vi.doUnmock('./legal'); });

describe('the privacy policy and terms (D14)', () => {
  it.each([['privacy', privacy, 'ifcancan Privacy Policy'], ['terms', terms, 'ifcancan Terms of Service']] as const)('draws all of %s, with no Markdown left over', (name, source, title) => {
    const { container } = render(<LegalPage name={name} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(title);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(source.match(/^## /gm)!.length);
    expect(screen.getAllByRole('listitem')).toHaveLength(source.match(/^ *- /gm)!.length);
    expect(container.textContent).not.toMatch(/\*\*|\]\(|<!--|\| ---|^#/m);
    // Every word of the reviewed text is on the page.
    const plain = (s: string) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/^ *- /gm, '').replace(/\]\([^)]+\)/g, '').replace(/[*#[\]\s]/g, '');
    expect(plain(container.textContent!)).toBe(plain(source));
    expect(parsePath(`/${name}`)).toEqual({ page: name });
  });

  it('links the policy from the terms, and the address to write to', () => {
    render(<LegalPage name="terms" />);
    expect(screen.getAllByRole('link', { name: 'Privacy Policy' })[0].getAttribute('href')).toBe('/privacy');
    expect(screen.getAllByRole('link', { name: 'privacy@ifcancan.app' })[0].getAttribute('href')).toBe('mailto:privacy@ifcancan.app');
  });

  it.each([true, false])('says what continuing agrees to only once both are finished (%s)', async (legalReady) => {
    vi.doMock('./legal', () => ({ legalReady }));
    const { AgreeNote } = await import('./AgreeNote');
    render(<AgreeNote doing="continuing" />);
    expect(screen.queryAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(legalReady ? ['/terms', '/privacy'] : []);
  });
});
