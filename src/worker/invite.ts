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
import { cardVersion } from './cardImage';
import { secured } from './headers';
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
}

/** How long a page or picture waits for the database before going on without the preview. */
const PREVIEW_TIMEOUT_MS = 3000;

const INVITE_PATH = /^\/invite\/([A-Za-z0-9_-]{16,128})\/?$/;
const CARD_PATH = /^\/invite\/([A-Za-z0-9_-]{16,128})\/card\.png$/;

export function inviteToken(pathname: string): string | null {
  return INVITE_PATH.exec(pathname)?.[1] ?? null;
}

export function cardToken(pathname: string): string | null {
  return CARD_PATH.exec(pathname)?.[1] ?? null;
}

/** The card picture's address: its version changes whenever the card does, so it can be cached for good. */
export function cardImageUrl(origin: string, token: string, fields: CardFields): string {
  return `${origin}/invite/${token}/card.png?v=${cardVersion(fields)}`;
}

/** Draws the card picture; the Worker's entry supplies it, with the renderer and fonts. */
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

export async function readPreview(env: Env, token: string, fetcher: typeof fetch = fetch): Promise<InvitePreview | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) return null;
  const response = await fetcher(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/invite_preview`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({ group_token: token }),
    // A slow database can't hold up the invitation page: it opens without the preview's tags.
    signal: AbortSignal.timeout(PREVIEW_TIMEOUT_MS),
  });
  if (!response.ok) return null;
  const preview = (await response.json()) as InvitePreview | null;
  return preview && typeof preview.title === 'string' ? preview : null;
}

export async function handle(request: Request, env: Env, draw: DrawCard | null, cache: ImageCache | null = null): Promise<Response> {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);
  const imageToken = cardToken(url.pathname);
  if (imageToken && draw) return cardImage(request, env, imageToken, draw, cache);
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

/**
 * The card picture. Its address carries the card's version, so a cached picture is served as is;
 * a request for an outdated version is sent to the current one, and a link that no longer
 * previews answers 404.
 */
async function cardImage(request: Request, env: Env, token: string, draw: DrawCard, cache: ImageCache | null): Promise<Response> {
  const url = new URL(request.url);
  // Only the version names a picture, so nothing else added to the address makes the Worker draw again.
  const version = url.searchParams.get('v') ?? '';
  const key = new Request(`${url.origin}${url.pathname}?v=${encodeURIComponent(version)}`, { method: 'GET' });
  const cached = await cache?.match(key).catch(() => undefined);
  if (cached) return cached;
  const preview = await readPreview(env, token).catch(() => null);
  if (!preview) return new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=60' } });
  const fields = previewFields(preview);
  const current = cardImageUrl(url.origin, token, fields);
  if (version !== cardVersion(fields)) {
    return Response.redirect(current, 302);
  }
  const png = await draw(fields);
  const response = new Response(png as Uint8Array<ArrayBuffer>, {
    headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable' },
  });
  await cache?.put(key, response.clone()).catch(() => undefined);
  return request.method === 'HEAD' ? new Response(null, { headers: response.headers }) : response;
}

