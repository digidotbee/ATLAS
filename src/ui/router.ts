import { useEffect, useState } from 'react';

/**
 * Path routes (M1 part 4, D1; implementation plan *Routes*). The app lives under the build's base
 * (`/` on Cloudflare, `/ATLAS/` on GitHub Pages until the move) and links are real paths such as
 * `/ventures/:id/budget`. Links saved before the move used hash routes (`#/trip/:id/budget`);
 * opening one replaces it with its path, so old bookmarks and shared links keep working.
 */
export type Route =
  | { page: 'trips' }
  | { page: 'new' }
  | { page: 'all' }
  | { page: 'profile' }
  | { page: 'settings' }
  | { page: 'trip'; id: string; tab: TripTab }
  | { page: 'print'; id: string }
  /** The log in or sign up screen (PRD v0.40). `next` is the app path to return to. */
  | { page: 'login'; next: string }
  /** The invitation the group link opens (M2 part 4, CREW-01). */
  | { page: 'invite'; token: string }
  /** The privacy policy and terms (D14), at the same address for everyone. */
  | { page: 'privacy' }
  | { page: 'terms' }
  | { page: 'notFound'; path: string };

export type TripTab = 'plan' | 'dates' | 'setup' | 'budget' | 'who';
const TABS: TripTab[] = ['plan', 'dates', 'setup', 'budget', 'who'];

type Page = Exclude<Route, { page: 'notFound' }>;

/** The build's base path, always with a leading and trailing slash. */
export const BASE: string = (() => {
  const raw = import.meta.env.BASE_URL || '/';
  const lead = raw.startsWith('/') ? raw : `/${raw.replace(/^\.\/?/, '')}`;
  return lead.endsWith('/') ? lead : `${lead}/`;
})();

/** The part of a pathname after the base. GitHub Pages paths are matched without case. */
export function stripBase(pathname: string, base: string = BASE): string | null {
  if (base === '/') return pathname;
  const bare = base.slice(0, -1);
  const lower = pathname.toLowerCase();
  if (lower === bare.toLowerCase()) return '/';
  if (lower.startsWith(base.toLowerCase())) return pathname.slice(base.length - 1);
  return null;
}

/** A route's path, relative to the base: `/`, `/new`, `/ventures`, `/ventures/:id/:tab`. */
export function pathOf(r: Page): string {
  switch (r.page) {
    case 'trips':
      return '/';
    case 'all':
      return '/ventures';
    case 'trip':
      return `/ventures/${encodeURIComponent(r.id)}/${r.tab}`;
    case 'print':
      return `/ventures/${encodeURIComponent(r.id)}/print`;
    case 'invite':
      return `/invite/${encodeURIComponent(r.token)}`;
    case 'login':
      return r.next === '/' ? '/login' : `/login?next=${encodeURIComponent(r.next)}`;
    default:
      return `/${r.page}`;
  }
}

export function parsePath(path: string): Route {
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) return { page: 'trips' };
  const [a, b, c, ...rest] = parts;
  if (rest.length === 0) {
    if (a === 'new' && !b) return { page: 'new' };
    if (a === 'profile' && !b) return { page: 'profile' };
    if (a === 'settings' && !b) return { page: 'settings' };
    if ((a === 'privacy' || a === 'terms') && !b) return { page: a };
    if (a === 'login' && !b) return { page: 'login', next: '/' };
    if (a === 'invite' && b && !c) return { page: 'invite', token: decodeURIComponent(b) };
    if (a === 'ventures') {
      if (!b) return { page: 'all' };
      const id = decodeURIComponent(b);
      if (!c || c === 'explore' || c === 'itinerary') return { page: 'trip', id, tab: 'plan' };
      if (c === 'print') return { page: 'print', id };
      if ((TABS as string[]).includes(c)) return { page: 'trip', id, tab: c as TripTab };
    }
  }
  return { page: 'notFound', path };
}

/**
 * The route an old hash link meant, or null when the hash isn't one (`#section` anchors stay).
 * `#/all` was the Ventures list and `#/trip/...` a Venture.
 */
export function legacyHashRoute(hash: string): Page | null {
  if (!hash.startsWith('#/')) return null;
  const parts = hash.slice(2).split('/').filter(Boolean);
  if (parts.length === 0) return { page: 'trips' };
  const [a, b, c] = parts;
  if (parts.length === 1 && ['new', 'all', 'profile', 'settings'].includes(a)) return { page: a as 'new' | 'all' | 'profile' | 'settings' };
  if (a === 'trip' && b && parts.length <= 3) {
    if (!c || c === 'explore' || c === 'itinerary') return { page: 'trip', id: b, tab: 'plan' };
    if (c === 'print') return { page: 'print', id: b };
    if ((TABS as string[]).includes(c)) return { page: 'trip', id: b, tab: c as TripTab };
  }
  return null;
}

/**
 * Where the log in screen may send someone back to: an app path that opens a page, never another
 * site or the log in screen itself. Anything else returns Home.
 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/';
  const path = raw.split(/[?#]/)[0];
  const route = parsePath(path);
  return route.page === 'notFound' || route.page === 'login' ? '/' : path;
}

export function href(r: Page): string {
  return `${BASE}${pathOf(r).slice(1)}`;
}

const NAVIGATE = 'orivoir:navigate';

function navigate(url: string, replace = false): void {
  if (replace) window.history.replaceState(null, '', url);
  else window.history.pushState(null, '', url);
  window.dispatchEvent(new Event(NAVIGATE));
}

export function go(r: Page, replace = false): void {
  navigate(href(r), replace);
}

/** Goes to an app path such as `/new`, relative to the base (the log in screen's way back). */
export function goToPath(path: string, replace = false): void {
  navigate(`${BASE}${safeNext(path).slice(1)}`, replace);
}

/** The current route. An old hash link is replaced by its path first. */
function currentRoute(): Route {
  const legacy = legacyHashRoute(window.location.hash);
  if (legacy) window.history.replaceState(null, '', `${href(legacy)}${window.location.search}`);
  const path = stripBase(window.location.pathname);
  if (path === null) return { page: 'notFound', path: window.location.pathname };
  const route = parsePath(path);
  if (route.page === 'login') return { page: 'login', next: safeNext(new URLSearchParams(window.location.search).get('next')) };
  return route;
}

/** Same-origin links inside the app change the route without reloading the page. */
function onLinkClick(e: MouseEvent): void {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || !a.href || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  const url = new URL(a.href);
  if (url.origin !== window.location.origin || stripBase(url.pathname) === null) return;
  if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return; // in-page anchor
  if (/\.[a-z0-9]+$/i.test(url.pathname)) return; // a file, such as the developer showcase
  e.preventDefault();
  navigate(url.pathname + url.search + url.hash);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const on = () => {
      setRoute(currentRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', on);
    window.addEventListener('hashchange', on);
    window.addEventListener(NAVIGATE, on);
    document.addEventListener('click', onLinkClick);
    return () => {
      window.removeEventListener('popstate', on);
      window.removeEventListener('hashchange', on);
      window.removeEventListener(NAVIGATE, on);
      document.removeEventListener('click', onLinkClick);
    };
  }, []);
  return route;
}
