import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Landscape } from './Landscape';

afterEach(cleanup);

it('LAUNCH-01: keeps decorative landscape instances isolated and hidden from assistive technology', () => {
  const { container } = render(<><Landscape /><Landscape /></>);
  const artworks = Array.from(container.querySelectorAll('svg.hero-landscape'));
  expect(artworks).toHaveLength(2);
  const ids = artworks.flatMap(art => Array.from(art.querySelectorAll('[id]'), el => el.id));
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).toHaveLength(20);
  for (const art of artworks) {
    expect(art.getAttribute('aria-hidden')).toBe('true');
    expect(art.getAttribute('focusable')).toBe('false');
    expect(art.getAttribute('viewBox')).toBe('0 0 800 180');
    expect(art.querySelectorAll('path')).toHaveLength(5);
    const localIds = new Set(Array.from(art.querySelectorAll('[id]'), el => el.id));
    for (const node of art.querySelectorAll('[fill], [mask], [filter]')) {
      for (const attr of ['fill', 'mask', 'filter']) {
        const reference = node.getAttribute(attr)?.match(/^url\(#(.+)\)$/);
        if (reference) expect(localIds.has(reference[1])).toBe(true);
      }
    }
  }
});
