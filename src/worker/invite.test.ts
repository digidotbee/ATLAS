import { describe, expect, it, vi } from 'vitest';
import { cardImageUrl, handle, inviteToken, previewFields, readPreview, withPreview, type Env, type InvitePreview } from './invite';

const SHELL = '<!doctype html><html><head><title>ORIVOIR · Adventure Planner</title></head><body><div id="root"></div></body></html>';
const TOKEN = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';

const open: InvitePreview = {
  title: 'Cabin weekend',
  planner: 'Maya',
  dated: null,
  availability: {
    proposedRanges: [{ start: '2027-06-10', end: '2027-06-14' }, { start: '2027-06-04', end: '2027-06-08' }],
    struckDays: ['2027-06-12'],
  },
  runs: [{ start: '2027-06-04', end: '2027-06-08' }],
  deadline: '2027-06-01',
  theme: 'daylight',
  date_order: 'month_first',
};

function env(preview: InvitePreview | null, ok = true): { env: Env; calls: string[] } {
  const calls: string[] = [];
  const assets = { fetch: vi.fn(async (r: Request) => { calls.push(new URL(r.url).pathname); return new Response(SHELL, { headers: { 'content-type': 'text/html' } }); }) };
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(preview), { status: ok ? 200 : 500 })));
  return { env: { ASSETS: assets, SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' }, calls };
}

describe('invite link previews', () => {
  it('CREW-07 only group links reach the preview', () => {
    expect(inviteToken(`/invite/${TOKEN}`)).toBe(TOKEN);
    expect(inviteToken(`/invite/${TOKEN}/`)).toBe(TOKEN);
    expect(inviteToken('/invite/short')).toBeNull();
    expect(inviteToken(`/invite/${TOKEN}/extra`)).toBeNull();
    expect(inviteToken('/ventures/1/plan')).toBeNull();
  });

  it('CREW-07 the card keeps the Planner\'s order of proposed dates, without struck days', () => {
    const fields = previewFields(open);
    expect(fields.runs).toEqual([
      { start: '2027-06-10', end: '2027-06-11' },
      { start: '2027-06-13', end: '2027-06-14' },
      { start: '2027-06-04', end: '2027-06-08' },
    ]);
    expect(fields.theme).toBe('daylight');
    expect(previewFields({ ...open, availability: null }).runs).toEqual(open.runs);
  });

  it('CREW-07 with the picture, which shows only the title, the chat\'s line says who invited you and the deadline, and the description has the dates', () => {
    const html = withPreview(SHELL, previewFields(open), `https://orivoir.com/invite/${TOKEN}`, 'https://img.test/card.png');
    const line = 'Maya invited you to Cabin weekend. Pick your dates by Tue, Jun 1.';
    expect(html).toContain(`<title>${line}</title>`);
    expect(html).toContain(`<meta property="og:title" content="${line}" />`);
    expect(html).toContain(`<meta name="twitter:title" content="${line}" />`);
    // WhatsApp shows no preview without a title and a description, so both are always there.
    expect(html).toContain('<meta property="og:description" content="Thu, Jun 10 – Fri, Jun 11, +2 more" />');
    expect(html).toContain('<meta property="og:image" content="https://img.test/card.png" />');
    expect(html).toContain('<meta property="og:image:alt" content="Venture card: Cabin weekend" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html).toContain(`<meta property="og:url" content="https://orivoir.com/invite/${TOKEN}" />`);
  });

  it('CREW-07 a fixed or locked date\'s line names the date and RSVP by, so the description doesn\'t repeat it', () => {
    const fixed = previewFields({ ...open, dated: { start: '2027-06-28', end: '2027-06-28' }, deadline: '2027-06-17' });
    const html = withPreview(SHELL, fixed, 'https://orivoir.com/x', 'https://img.test/card.png');
    expect(html).toContain('<meta property="og:title" content="Maya invited you to Cabin weekend on Mon, Jun 28. RSVP by Thu, Jun 17." />');
    expect(html).toContain('<meta property="og:description" content="ORIVOIR" />');
  });

  it('CREW-07 the page offers the waves\' darkest aqua as its theme color, replacing the app\'s navy one', () => {
    const shell = SHELL.replace('</title>', '</title><meta name="theme-color" content="#1d222f" />');
    const storm = withPreview(shell, previewFields({ ...open, theme: 'storm' }), 'https://orivoir.com/x', 'https://img.test/card.png');
    expect(storm).toContain('<meta name="theme-color" content="#07373F" />');
    expect(storm).not.toContain('#1d222f');
    expect(storm.match(/name="theme-color"/g)).toHaveLength(1);
    const daylight = withPreview(SHELL, previewFields({ ...open, theme: 'daylight' }), 'https://orivoir.com/x', null);
    expect(daylight).toContain('<meta name="theme-color" content="#3F8D79" />');
  });

  it('CREW-07 without a picture the title leads and the card is in words; every field is escaped', () => {
    const tricky = previewFields({ ...open, title: 'Tom & "Jerry" <3' });
    const plain = withPreview(SHELL, tricky, `https://orivoir.com/invite/${TOKEN}`, null);
    expect(plain).toContain('<title>Tom &amp; &quot;Jerry&quot; &lt;3 · ORIVOIR</title>');
    expect(plain).toContain('<meta property="og:title" content="Tom &amp; &quot;Jerry&quot; &lt;3" />');
    expect(plain).toMatch(/<meta property="og:description" content="Thu, Jun 10 – Fri, Jun 11, \+2 more\. Pick your dates by Tue, Jun 1" \/>/);
    expect(plain).not.toContain('og:image');
    const pictured = withPreview(SHELL, tricky, `https://orivoir.com/invite/${TOKEN}`, 'https://img.test/card.png');
    expect(pictured).toContain('content="Venture card: Tom &amp; &quot;Jerry&quot; &lt;3"');
    expect(pictured).not.toMatch(/Maya Lopez|token|address/i);
  });

  it('CREW-07 a fixed date reads Count you in? Respond by, with no doubled punctuation', () => {
    const html = withPreview(SHELL, previewFields({ ...open, dated: { start: '2027-06-28', end: '2027-06-28' }, deadline: '2027-06-17' }), 'https://orivoir.com/x', null);
    expect(html).toContain('content="Mon, Jun 28. Count you in? Respond by: Thu, Jun 17"');
    expect(html).toContain('<meta name="twitter:card" content="summary" />');
  });

  it('CREW-07 serves the app shell with the preview for a group link', async () => {
    const { env: e, calls } = env(open);
    const res = await handle(new Request(`https://orivoir.com/invite/${TOKEN}`), e, null);
    const html = await res.text();
    expect(calls).toEqual(['/']);
    expect(res.status).toBe(200);
    expect(html).toContain('<title>Cabin weekend · ORIVOIR</title>');
    expect(html).toContain('<div id="root"></div>');
    expect(res.headers.get('cache-control')).toBe('public, max-age=300');
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('https://example.supabase.co/rest/v1/rpc/invite_preview');
    expect(JSON.parse(init.body)).toEqual({ group_token: TOKEN });
    vi.unstubAllGlobals();
  });

  it('CREW-07 a message without a card still has a readable link: an unknown link or failed read serves the plain app', async () => {
    for (const [preview, ok] of [[null, true], [open, false]] as const) {
      const { env: e } = env(preview, ok);
      const html = await (await handle(new Request(`https://orivoir.com/invite/${TOKEN}`), e, null)).text();
      expect(html).toBe(SHELL);
    }
    vi.unstubAllGlobals();
  });

  it('CREW-07 other paths pass straight to the static assets', async () => {
    const { env: e, calls } = env(open);
    await handle(new Request('https://orivoir.com/ventures/1/plan'), e, null);
    expect(calls).toEqual(['/ventures/1/plan']);
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('CREW-07 with no Supabase settings the read is skipped', async () => {
    expect(await readPreview({ ASSETS: { fetch: async () => new Response('') } }, TOKEN)).toBeNull();
  });

  it('CREW-07 with the renderer, the preview names a versioned card picture', async () => {
    const { env: e } = env(open);
    const html = await (await handle(new Request(`https://orivoir.com/invite/${TOKEN}`), e, async () => new Uint8Array())).text();
    const url = cardImageUrl('https://orivoir.com', TOKEN, previewFields(open));
    expect(url).toMatch(new RegExp(`^https://orivoir.com/invite/${TOKEN}/card\\.png\\?v=[0-9a-z]+$`));
    expect(html).toContain(`<meta property="og:image" content="${url}" />`);
    expect(html).toContain('<meta property="og:image:width" content="1200" />');
    expect(html).toContain('<meta property="og:title" content="Maya invited you to Cabin weekend. Pick your dates by Tue, Jun 1." />');
    vi.unstubAllGlobals();
  });

  it('CREW-07 the card picture is drawn once, cached for good, and an old version moves to the current one', async () => {
    const { env: e } = env(open);
    const store = new Map<string, Response>();
    const cache = { match: async (r: Request) => store.get(r.url)?.clone(), put: async (r: Request, res: Response) => void store.set(r.url, res) };
    const draw = vi.fn(async () => new Uint8Array([137, 80, 78, 71]));
    const current = cardImageUrl('https://orivoir.com', TOKEN, previewFields(open));

    const first = await handle(new Request(current), e, draw, cache);
    expect(first.status).toBe(200);
    expect(first.headers.get('content-type')).toBe('image/png');
    expect(first.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(new Uint8Array(await first.arrayBuffer())).toEqual(new Uint8Array([137, 80, 78, 71]));
    await handle(new Request(current), e, draw, cache);
    expect(draw).toHaveBeenCalledTimes(1);

    const stale = await handle(new Request(`https://orivoir.com/invite/${TOKEN}/card.png?v=old`), e, draw, cache);
    expect(stale.status).toBe(302);
    expect(stale.headers.get('location')).toBe(current);
    vi.unstubAllGlobals();
  });

  it('CREW-07 a link that no longer previews has no card picture', async () => {
    const { env: e } = env(null);
    const draw = vi.fn(async () => new Uint8Array());
    const res = await handle(new Request(`https://orivoir.com/invite/${TOKEN}/card.png?v=x`), e, draw);
    expect(res.status).toBe(404);
    expect(draw).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
