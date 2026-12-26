import { describe, expect, it } from 'vitest';

/**
 * Everything that expands opens the same way (Dot, December 26, 2026; design system §10). This
 * fails when a component opens something without `Reveal`, so a new one can't miss it by accident.
 */
const files = Object.entries(import.meta.glob<string>('./**/*.tsx', { query: '?raw', import: 'default', eager: true }))
  .map(([path, source]) => ({ name: path.slice(2), source }))
  .filter(({ name }) => !name.endsWith('.test.tsx') && name !== 'Reveal.tsx');

/** The ⋯ menu floats over the page: it only fades and rises (design system §10). */
const floats = ['TripList.tsx'];

/** What opens without motion in `source`: a bare `<details>`, or a part its own toggle shows or hides at once. */
function withoutReveal(source: string): string[] {
  const found = /<details\b/.test(source) ? ['<details>'] : [];
  // A toggle's own words and icon change at once.
  const parts = source.replace(/<button\b[\s\S]*?<\/button>/g, '');
  for (const [, expression] of source.matchAll(/aria-expanded=\{([^}]*)\}/g)) {
    for (const [name] of expression.matchAll(/\b(?!undefined|true|false|null)[a-z]\w*/gi)) {
      if (new RegExp(`\\{\\s*${name}\\s*(?:&&|\\?)\\s*\\(?\\s*<(?!Reveal)|hidden=\\{!${name}\\}`).test(parts)) found.push(name);
    }
  }
  return found;
}

describe('one expanding motion (design system §10)', () => {
  it('reads the components', () => expect(files.length).toBeGreaterThan(20));

  it.each(files.filter((file) => !floats.includes(file.name)))('$name opens parts with Reveal', ({ source }) => {
    expect(withoutReveal(source)).toEqual([]);
  });

  it('catches the ways a part used to open at once', () => {
    const toggle = '<button aria-expanded={open} />';
    expect(withoutReveal(`${toggle}{open && <p />}`)).toEqual(['open']);
    expect(withoutReveal(`${toggle}{open && (\n  <p />)}`)).toEqual(['open']);
    expect(withoutReveal(`${toggle}{open ? <p /> : null}`)).toEqual(['open']);
    expect(withoutReveal(`${toggle}<div hidden={!open} />`)).toEqual(['open']);
    expect(withoutReveal('<details><summary /></details>')).toEqual(['<details>']);
    expect(withoutReveal(`${toggle}<Reveal open={open}><p /></Reveal>`)).toEqual([]);
  });
});
