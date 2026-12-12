import { describe, expect, it } from 'vitest';
import { legacyHashRoute, parsePath, pathOf, safeNext, stripBase } from './router';

describe('Venture routes', () => {
  it.each(['', '/plan', '/explore', '/itinerary'])('opens the board from a Venture bookmark ending in %s', suffix => {
    expect(parsePath('/ventures/abc' + suffix)).toEqual({ page: 'trip', id: 'abc', tab: 'plan' });
    expect(legacyHashRoute('#/trip/abc' + suffix)).toEqual({ page: 'trip', id: 'abc', tab: 'plan' });
  });

  it('opens the Budget view and round-trips its link', () => {
    expect(parsePath('/ventures/abc/budget')).toEqual({ page: 'trip', id: 'abc', tab: 'budget' });
    expect(pathOf({ page: 'trip', id: 'abc', tab: 'budget' })).toBe('/ventures/abc/budget');
    expect(parsePath('/ventures/abc/nope')).toEqual({ page: 'notFound', path: '/ventures/abc/nope' });
  });

  it('M1 every route round-trips through its path', () => {
    const routes = [
      { page: 'trips' },
      { page: 'new' },
      { page: 'all' },
      { page: 'profile' },
      { page: 'settings' },
      { page: 'print', id: 'v1' },
      ...(['plan', 'dates', 'setup', 'budget'] as const).map((tab) => ({ page: 'trip' as const, id: 'v1', tab })),
    ] as const;
    for (const r of routes) expect(parsePath(pathOf(r))).toEqual(r);
    expect(parsePath('/ventures/v1')).toEqual({ page: 'trip', id: 'v1', tab: 'plan' });
  });

  it('M1 the log in screen returns only to an app page, never another site (PRD v0.40)', () => {
    expect(pathOf({ page: 'login', next: '/new' })).toBe('/login?next=%2Fnew');
    expect(pathOf({ page: 'login', next: '/' })).toBe('/login');
    expect(parsePath('/login')).toEqual({ page: 'login', next: '/' });
    expect(safeNext('/settings')).toBe('/settings');
    expect(safeNext('/ventures/v1/budget?x=1')).toBe('/ventures/v1/budget');
    for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', '/login', '/nope/at/all']) {
      expect(safeNext(bad)).toBe('/');
    }
  });

  it('M1 redirects every old hash link to its path route', () => {
    const cases: [string, string][] = [
      ['#/', '/'],
      ['#/new', '/new'],
      ['#/all', '/ventures'],
      ['#/profile', '/profile'],
      ['#/settings', '/settings'],
      ['#/trip/v1', '/ventures/v1/plan'],
      ['#/trip/v1/explore', '/ventures/v1/plan'],
      ['#/trip/v1/itinerary', '/ventures/v1/plan'],
      ['#/trip/v1/print', '/ventures/v1/print'],
      ...(['plan', 'dates', 'setup', 'budget'] as const).map((tab): [string, string] => [`#/trip/v1/${tab}`, `/ventures/v1/${tab}`]),
    ];
    for (const [hash, path] of cases) {
      const route = legacyHashRoute(hash);
      expect(route, hash).not.toBeNull();
      expect(pathOf(route!), hash).toBe(path);
    }
    expect(legacyHashRoute('#section')).toBeNull();
    expect(legacyHashRoute('')).toBeNull();
    expect(legacyHashRoute('#/trip/v1/nope')).toBeNull();
  });

  it('M1 reads paths under the build base, matching GitHub Pages paths without case', () => {
    expect(stripBase('/ventures/v1/plan', '/')).toBe('/ventures/v1/plan');
    expect(stripBase('/ATLAS/', '/ATLAS/')).toBe('/');
    expect(stripBase('/ATLAS', '/ATLAS/')).toBe('/');
    expect(stripBase('/atlas/ventures', '/ATLAS/')).toBe('/ventures');
    expect(stripBase('/elsewhere', '/ATLAS/')).toBeNull();
  });
});
