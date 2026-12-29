/**
 * M3 part 3 (CREW-07, D1): the Cloudflare Worker in front of `/invite/*`. Chat apps such as
 * Messages, WhatsApp, Slack and Discord read a link's preview tags from the page's HTML, which the
 * single-page app can't supply, so for a group link this Worker serves the same `index.html` with
 * the Venture card's preview tags added. Everything else is a static asset and never reaches it
 * (`run_worker_first` in `wrangler.jsonc`).
 *
 * The tags carry only the card's preview-safe fields, read through `invite_preview()` with the
 * publishable key. A preview reads nothing else and takes no spot. If the read fails, the page
 * still opens with ifcancan's own title, so a message without a card keeps a readable link.
 */
import { CARD_HEIGHT, CARD_WIDTH, cardDescription, previewBarColor, previewDates, previewLine, runsInPlannerOrder, type CardFields } from '../domain/ventureCard';
import { calendarText, type CalendarFeed } from '../domain/calendarFeed';
import { cardVersion } from './cardImage';
import { secured } from './headers';
import { photoId } from '../cloud/photos';
import type { Availability, DateRange } from '../domain/types';

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** The Supabase project's base URL and publishable key: the same public values the app gets. */
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
}

/** What `invite_preview()` returns (supabase/migrations/20261219020000_m3_link_previews.sql). */
export interface InvitePreview {
  title: string;
  planner: string;
  dated: DateRange | null;
  availability: Pick<Availability, 'proposedRanges' | 'struckDays'> | null;
  runs: DateRange[];
  deadline: string | null;
  date_order: 'month_first' | 'day_first';
  /** The card's photo in the private venture-photos bucket (PRD v0.92). */
  photo?: string | null;
  /** The Planner cancelled it (CREW-13): the picture says so, with no dates or photo. */
  cancelled?: boolean;
}

/**
 * How long a finished picture is kept, by Cloudflare and by whoever asked for it. A day, so the copies of a
 * deleted Venture's picture are gone the day after (CREW-14); no copy is shown without asking the database first.
 */
const PICTURE_SECONDS = 86400;

/** How long a page or picture waits for the database before going on without the preview. */
const PREVIEW_TIMEOUT_MS = 3000;

const INVITE_PATH = /^\/invite\/([A-Za-z0-9_-]{16,128})\/?$/;
const CARD_PATH = /^\/invite\/([A-Za-z0-9_-]{16,128})\/card\.(?:png|jpg)$/;
const PHOTO_PATH = /^\/invite\/([A-Za-z0-9_-]{16,128})\/photo\.jpg$/;
const CALENDAR_PATH = /^\/invite\/([A-Za-z0-9_-]{16,128})\/calendar\.ics$/;

export function inviteToken(pathname: string): string | null {
  return INVITE_PATH.exec(pathname)?.[1] ?? null;
}

export function cardToken(pathname: string): string | null {
  return CARD_PATH.exec(pathname)?.[1] ?? null;
}

/**
 * The card picture's address: its version changes whenever the card does, so a kept copy is never out of date.
 * With a photo it's a JPEG: as a PNG it would pass WhatsApp's 600 KB.
 */
export function cardImageUrl(origin: string, token: string, fields: CardFields): string {
  return `${origin}/invite/${token}/card.${fields.photo ? 'jpg' : 'png'}?v=${cardVersion(fields)}`;
}

/** Draws the card picture, as a JPEG when it has a photo; the Worker's entry supplies it, with the renderer and fonts. */
export type DrawCard = (fields: CardFields) => Promise<Uint8Array>;
export interface ImageCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

/** The card's fields from a preview, with proposed dates in the Planner's order. */
export function previewFields(p: InvitePreview): CardFields {
  const planned = p.availability?.proposedRanges?.length
    ? runsInPlannerOrder(p.availability as Availability)
    : p.runs;
  return {
    title: p.title,
    planner: p.planner,
    runs: p.dated ? [] : planned,
    dated: p.dated,
    deadline: p.deadline,
    dateOrder: p.date_order,
    // The photo's ID here; `cardImage` swaps in the picture itself just before drawing.
    ...(p.cancelled ? { cancelled: true } : {}),
    ...(p.photo ? { photo: photoId(p.photo) } : {}),
  };
}

const escapeAttr = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * The preview tags for a group link's page (PRD v0.58, v0.73). The picture shows the title and dates; the
 * chat's line under it (`og:title`) says when and by when, in the chat's own type, and
 * the description carries the proposed dates (a fixed date is in the line, so it says ifcancan);
 * WhatsApp shows no preview without both
 * (https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/).
 * Without a picture, the title leads and the description carries the card in words.
 */
export function previewTags(fields: CardFields, pageUrl: string, imageUrl: string | null): string {
  const title = fields.title.trim() || 'ifcancan';
  const line = imageUrl ? previewLine(fields) : title;
  // Without a picture, the description repeats the card in words: the dates and the deadline.
  const description = imageUrl
    ? ((fields.dated ? '' : previewDates(fields)) || 'ifcancan')
    : cardDescription(fields).replace(/^From [^.]+\. /, '').replace(`${fields.title.trim()}. `, '');
  const tags: [string, string, string][] = [
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'ifcancan'],
    ['property', 'og:title', line],
    ['property', 'og:description', description],
    ['property', 'og:url', pageUrl],
    ['name', 'twitter:title', line],
    ['name', 'twitter:description', description],
    ['name', 'description', description],
  ];
  if (imageUrl) {
    tags.push(
      ['property', 'og:image', imageUrl],
      ['property', 'og:image:width', String(CARD_WIDTH)],
      ['property', 'og:image:height', String(CARD_HEIGHT)],
      ['property', 'og:image:alt', `Venture card: ${title}`],
      ['name', 'twitter:card', 'summary_large_image'],
      ['name', 'twitter:image', imageUrl],
    );
  } else {
    tags.push(['name', 'twitter:card', 'summary']);
  }
  return tags.map(([attr, key, value]) => `<meta ${attr}="${key}" content="${escapeAttr(value)}" />`).join('\n    ');
}

/** The app's shell with the preview's tags; the page's own title matches the chat's line. */
export function withPreview(html: string, fields: CardFields, pageUrl: string, imageUrl: string | null): string {
  const title = imageUrl ? escapeAttr(previewLine(fields)) : `${escapeAttr(fields.title.trim() || 'ifcancan')} · ifcancan`;
  // The app's own ground as the page's theme color, a hint for the bar a chat draws under the preview.
  const themeColor = `<meta name="theme-color" content="${previewBarColor()}" />`;
  // Replacers are functions: in a replacement string, a title's "$$" or "$'" would be a pattern.
  return html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
    .replace(/\s*<meta name="theme-color"[^>]*>/, '')
    .replace('</head>', () => `    ${themeColor}\n    ${previewTags(fields, pageUrl, imageUrl)}\n  </head>`);
}

/** Asks a database function about a group link, as anyone with the link could. */
async function ask(env: Env, name: string, token: string, fetcher: typeof fetch = fetch, argument = 'group_token', mustAnswer = false): Promise<unknown> {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
    if (mustAnswer) throw new Error('No database');
    return null;
  }
  const response = await fetcher(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({ [argument]: token }),
    // A slow database can't hold up the invitation page: it opens without the preview's tags.
    signal: AbortSignal.timeout(PREVIEW_TIMEOUT_MS),
  });
  if (!response.ok && mustAnswer) throw new Error(`The database answered ${response.status}`);
  return response.ok ? response.json() : null;
}

export async function readPreview(env: Env, token: string, fetcher: typeof fetch = fetch): Promise<InvitePreview | null> {
  const preview = (await ask(env, 'invite_preview', token, fetcher)) as InvitePreview | null;
  return preview && typeof preview.title === 'string' ? preview : null;
}

/**
 * The photo's file from the private bucket. The group link goes in a header, where the bucket's policy
 * checks it against the Venture's current photo, so nothing else in the bucket can be read this way.
 */
async function readPhoto(env: Env, token: string, path: string): Promise<ArrayBuffer | null> {
  const response = await fetch(`${env.SUPABASE_URL!.replace(/\/$/, '')}/storage/v1/object/authenticated/venture-photos/${path}`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY!, 'x-invitation-token': token },
    signal: AbortSignal.timeout(PREVIEW_TIMEOUT_MS),
  });
  return response.ok ? response.arrayBuffer() : null;
}

export async function handle(request: Request, env: Env, draw: DrawCard | null, cache: ImageCache | null = null): Promise<Response> {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);
  const imageToken = cardToken(url.pathname);
  if (imageToken && draw) return cardImage(request, env, imageToken, draw, cache);
  const pictured = PHOTO_PATH.exec(url.pathname)?.[1];
  if (pictured) return photo(request, env, pictured, cache);
  const subscribed = CALENDAR_PATH.exec(url.pathname)?.[1];
  if (subscribed) return calendar(request, env, subscribed);
  const token = inviteToken(url.pathname);
  if (!token) return secured(await env.ASSETS.fetch(request));
  // The app's shell: index.html, as the single-page app setting serves it for every route.
  const shell = await env.ASSETS.fetch(new Request(new URL('/', url), request));
  const preview = await readPreview(env, token).catch(() => null);
  if (!preview || !shell.ok) return secured(shell);
  const fields = previewFields(preview);
  const image = draw ? cardImageUrl(url.origin, token, fields) : null;
  const html = withPreview(await shell.text(), fields, `${url.origin}${url.pathname}`, image);
  const headers = new Headers(shell.headers);
  headers.delete('content-length');
  headers.delete('etag');
  // The card changes when the Planner shares again, so previews are cached briefly.
  headers.set('cache-control', 'public, max-age=300');
  return secured(new Response(request.method === 'HEAD' ? null : html, { status: 200, headers }));
}

const notFound = () => new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=60' } });

/**
 * A picture in Cloudflare's cache, by its address and version only, so nothing else added to an address makes the Worker work again.
 * `kept` leaves behind the copies made before PRD v0.97, which said to keep them for a year.
 */
function cacheKey(url: URL, version: string): Request {
  return new Request(`${url.origin}${url.pathname}?v=${encodeURIComponent(version)}&kept=day`, { method: 'GET' });
}

const headOf = (request: Request, response: Response) =>
  request.method === 'HEAD' ? new Response(null, { status: response.status, headers: response.headers }) : response;

/**
 * The Venture's photo for the invitation page (CREW-07). The database is asked every time, so a photo
 * that was changed or removed stops showing at once; only its file comes from the cache.
 */
async function photo(request: Request, env: Env, token: string, cache: ImageCache | null): Promise<Response> {
  const path = await ask(env, 'invitation_photo', token).catch(() => null);
  if (typeof path !== 'string') return secured(notFound());
  const key = cacheKey(new URL(request.url), photoId(path));
  const cached = await cache?.match(key).catch(() => undefined);
  const file = cached ? await cached.arrayBuffer() : await readPhoto(env, token, path).catch(() => null);
  if (!file) return secured(notFound());
  const picture = (cacheControl: string) => new Response(file, { headers: { 'content-type': 'image/jpeg', 'cache-control': cacheControl } });
  if (!cached) await cache?.put(key, picture(`public, max-age=${PICTURE_SECONDS}`)).catch(() => undefined);
  // Only this visitor's browser keeps it, for a day.
  return secured(headOf(request, picture(`private, max-age=${PICTURE_SECONDS}`)));
}

/**
 * A Venture's calendar (CREW-11, CREW-12), for a calendar app that comes back for changes, or once as a file.
 * An address nothing answers to gets an empty calendar, so a deleted Venture leaves the calendars that hold it.
 * If the database can't be asked, the app is told to try later and keeps what it has.
 */
async function calendar(request: Request, env: Env, token: string): Promise<Response> {
  const url = new URL(request.url);
  let feed: CalendarFeed | null;
  try {
    feed = (await ask(env, 'calendar_feed', token, fetch, 'feed_token', true)) as CalendarFeed | null;
  } catch {
    return secured(new Response('Try again later', { status: 503, headers: { 'retry-after': '600', 'cache-control': 'no-store' } }));
  }
  return secured(headOf(request, new Response(calendarText(feed, url.origin), {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': `${url.searchParams.has('file') ? 'attachment' : 'inline'}; filename="ifcancan.ics"`,
      'cache-control': 'private, max-age=300',
    },
  })));
}

/** A photo as the address inside the card's drawing. */
function dataUri(jpeg: ArrayBuffer): string {
  const bytes = new Uint8Array(jpeg);
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:image/jpeg;base64,${btoa(text)}`;
}

/**
 * The card picture. The database is asked every time, so a picture whose photo was removed, or whose Venture or
 * account was deleted, stops showing at once; only the drawing comes from the cache. A request for an outdated
 * version is sent to the current one, and a link that no longer previews answers 404.
 */
async function cardImage(request: Request, env: Env, token: string, draw: DrawCard, cache: ImageCache | null): Promise<Response> {
  const url = new URL(request.url);
  const version = url.searchParams.get('v') ?? '';
  const key = cacheKey(url, version);
  const cached = await cache?.match(key).catch(() => undefined);
  const preview = await readPreview(env, token).catch(() => null);
  if (!preview) return notFound();
  const fields = previewFields(preview);
  const current = cardImageUrl(url.origin, token, fields);
  if (`${url.pathname}?v=${version}` !== current.slice(url.origin.length)) return Response.redirect(current, 302);
  if (cached) return headOf(request, cached);
  const file = preview.photo ? await readPhoto(env, token, preview.photo).catch(() => null) : null;
  const picture = await draw(preview.photo ? { ...fields, photo: file ? dataUri(file) : undefined } : fields);
  // A photo that couldn't be read leaves the waves for now, so the next request tries again.
  const whole = !preview.photo || !!file;
  const response = new Response(picture as Uint8Array<ArrayBuffer>, {
    headers: { 'content-type': file ? 'image/jpeg' : 'image/png', 'cache-control': whole ? `public, max-age=${PICTURE_SECONDS}` : 'no-store' },
  });
  if (whole) await cache?.put(key, response.clone()).catch(() => undefined);
  return headOf(request, response);
}
