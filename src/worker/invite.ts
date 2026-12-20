/**
 * M3 part 3 (CREW-07, D1): the Cloudflare Worker in front of `/invite/*`. Chat apps such as
 * Messages, WhatsApp, Slack and Discord read a link's preview tags from the page's HTML, which the
 * single-page app can't supply, so for a group link this Worker serves the same `index.html` with
 * the Venture card's preview tags added. Everything else is a static asset and never reaches it
 * (`run_worker_first` in `wrangler.jsonc`).
 *
 * The tags carry only the card's preview-safe fields, read through `invite_preview()` with the
 * publishable key. A preview reads nothing else and takes no spot. If the read fails, the page
 * still opens with ORIVOIR's own title, so a message without a card keeps a readable link.
 */
import { cardDescription, runsInPlannerOrder, type CardFields } from '../domain/ventureCard';
import { cardVersion } from './cardImage';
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
  theme: 'storm' | 'daylight';
  date_order: 'month_first' | 'day_first';
}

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
    theme: p.theme,
    dateOrder: p.date_order,
  };
}

const escapeAttr = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Link-preview fetchers that show no preview at all without a title and a description: WhatsApp's
 * docs require a non-empty og:title, og:description and og:url
 * (https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/).
 */
const NEEDS_WORDS = /WhatsApp/i;

/** Whether this fetcher gets the title and the card in words beside the picture. */
export function needsWords(userAgent: string | null): boolean {
  return NEEDS_WORDS.test(userAgent ?? '');
}

/**
 * The preview tags for a group link's page. With the card picture, the title appears only on the
 * card (PRD v0.52): no title, description or site name, so a chat shows only its own domain line
 * under the picture. `words` adds them back, for a preview with no picture or a fetcher that
 * needs them.
 */
export function previewTags(fields: CardFields, pageUrl: string, imageUrl: string | null, words = !imageUrl): string {
  const title = fields.title.trim() || 'ORIVOIR';
  // The description repeats the card in words: who it's from, the dates and the deadline.
  const description = cardDescription(fields).replace(/^From [^.]+\. /, '').replace(`${fields.title.trim()}. `, '');
  const tags: [string, string, string][] = [
    ['property', 'og:type', 'website'],
    ['property', 'og:url', pageUrl],
  ];
  if (words) {
    tags.push(
      ['property', 'og:site_name', 'ORIVOIR'],
      ['property', 'og:title', title],
      ['property', 'og:description', description],
      ['name', 'twitter:title', title],
      ['name', 'twitter:description', description],
      ['name', 'description', description],
    );
  }
  if (imageUrl) {
    tags.push(
      ['property', 'og:image', imageUrl],
      ['property', 'og:image:width', '1200'],
      ['property', 'og:image:height', '628'],
      ['property', 'og:image:alt', `Venture card: ${cardDescription(fields)}`],
      ['name', 'twitter:card', 'summary_large_image'],
      ['name', 'twitter:image', imageUrl],
    );
  } else {
    tags.push(['name', 'twitter:card', 'summary']);
  }
  return tags.map(([attr, key, value]) => `<meta ${attr}="${key}" content="${escapeAttr(value)}" />`).join('\n    ');
}

/**
 * The app's shell with the preview's tags. Without words the page's title is empty too, because a
 * chat would otherwise show it under the card; the invitation page names the tab once it opens.
 */
export function withPreview(html: string, fields: CardFields, pageUrl: string, imageUrl: string | null, words = !imageUrl): string {
  const title = words ? `${escapeAttr(fields.title.trim() || 'ORIVOIR')} · ORIVOIR` : '';
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace('</head>', `    ${previewTags(fields, pageUrl, imageUrl, words)}\n  </head>`);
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
  if (!token) return env.ASSETS.fetch(request);
  // The app's shell: index.html, as the single-page app setting serves it for every route.
  const shell = await env.ASSETS.fetch(new Request(new URL('/', url), request));
  const preview = await readPreview(env, token).catch(() => null);
  if (!preview || !shell.ok) return shell;
  const fields = previewFields(preview);
  const image = draw ? cardImageUrl(url.origin, token, fields) : null;
  const words = !image || needsWords(request.headers.get('user-agent'));
  const html = withPreview(await shell.text(), fields, `${url.origin}${url.pathname}`, image, words);
  const headers = new Headers(shell.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.append('vary', 'User-Agent');
  // The card changes when the Planner shares again, so previews are cached briefly.
  headers.set('cache-control', 'public, max-age=300');
  return new Response(request.method === 'HEAD' ? null : html, { status: 200, headers });
}

/**
 * The card picture. Its address carries the card's version, so a cached picture is served as is;
 * a request for an outdated version is sent to the current one, and a link that no longer
 * previews answers 404.
 */
async function cardImage(request: Request, env: Env, token: string, draw: DrawCard, cache: ImageCache | null): Promise<Response> {
  const url = new URL(request.url);
  const key = new Request(url.toString(), { method: 'GET' });
  const cached = await cache?.match(key).catch(() => undefined);
  if (cached) return cached;
  const preview = await readPreview(env, token).catch(() => null);
  if (!preview) return new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=60' } });
  const fields = previewFields(preview);
  const current = cardImageUrl(url.origin, token, fields);
  if (url.searchParams.get('v') !== cardVersion(fields)) {
    return Response.redirect(current, 302);
  }
  const png = await draw(fields);
  const response = new Response(png as Uint8Array<ArrayBuffer>, {
    headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable' },
  });
  await cache?.put(key, response.clone()).catch(() => undefined);
  return request.method === 'HEAD' ? new Response(null, { headers: response.headers }) : response;
}

