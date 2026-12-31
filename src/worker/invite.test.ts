import { describe, expect, it, vi } from 'vitest';
import headersFile from '../../public/_headers?raw';
import { SECURITY_HEADERS } from './headers';
import { cardImageUrl, handle, inviteToken, previewFields, readPreview, withPreview, type Env, type InvitePreview } from './invite';

const SHELL = '<!doctype html><html><head><title>ifcancan · Adventure Planner</title></head><body><div id="root"></div></body></html>';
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
    expect(previewFields({ ...open, availability: null }).runs).toEqual(open.runs);
  });

  it('CREW-07 with the picture, which shows the title and dates, the chat\'s line gives the deadline, and the description has the dates', () => {
    const html = withPreview(SHELL, previewFields(open), `https://ifcancan.app/invite/${TOKEN}`, 'https://img.test/card.png');
    const line = 'Pick your dates by\u00a0Tue,\u00a0Jun\u00a01.';
    expect(html).toContain(`<title>${line}</title>`);
    expect(html).toContain(`<meta property="og:title" content="${line}" />`);
    expect(html).toContain(`<meta name="twitter:title" content="${line}" />`);
    // WhatsApp shows no preview without a title and a description, so both are always there.
    expect(html).toContain('<meta property="og:description" content="Thu, Jun 10 – Fri, Jun 11, +2 more" />');
    expect(html).toContain('<meta property="og:image" content="https://img.test/card.png" />');
    expect(html).toContain('<meta property="og:image:alt" content="Venture card: Cabin weekend" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html).toContain(`<meta property="og:url" content="https://ifcancan.app/invite/${TOKEN}" />`);
  });

  it('CREW-07 a fixed or locked date\'s line names the date and RSVP by, so the description doesn\'t repeat it', () => {
    const fixed = previewFields({ ...open, dated: { start: '2027-06-28', end: '2027-06-28' }, deadline: '2027-06-17' });
    const html = withPreview(SHELL, fixed, 'https://ifcancan.app/x', 'https://img.test/card.png');
    expect(html).toContain('<meta property="og:title" content="Mon,\u00a0Jun\u00a028. RSVP\u00a0by\u00a0Thu,\u00a0Jun\u00a017." />');
    expect(html).toContain('<meta property="og:description" content="ifcancan" />');
  });

  it('CREW-07 the page offers the slide picture\'s ground as its theme color, replacing the app\'s own', () => {
    const shell = SHELL.replace('</title>', '</title><meta name="theme-color" content="#102b34" />');
    const html = withPreview(shell, previewFields(open), 'https://ifcancan.app/x', 'https://img.test/card.png');
    expect(html).toContain('<meta name="theme-color" content="#122E36" />');
    expect(html).not.toContain('#102b34');
    expect(html.match(/name="theme-color"/g)).toHaveLength(1);
  });

  it('CREW-13 a cancelled Venture says so in the chat, with a new picture that has no dates or photo', () => {
    const cancelled: InvitePreview = { ...open, cancelled: true, availability: null, runs: [], deadline: null, photo: null };
    const fields = previewFields(cancelled);
    expect(fields).toMatchObject({ cancelled: true, runs: [], dated: null, deadline: null });
    expect(fields).not.toHaveProperty('photo');
    const image = cardImageUrl('https://ifcancan.app', TOKEN, fields);
    expect(image).not.toBe(cardImageUrl('https://ifcancan.app', TOKEN, previewFields({ ...cancelled, cancelled: undefined })));
    const html = withPreview(SHELL, fields, 'https://ifcancan.app/invite/x', image);
    expect(html).toContain('<meta property="og:title" content="Cabin weekend was cancelled." />');
    expect(html).toContain('<meta property="og:description" content="ifcancan" />');
  });

  it('CREW-07 without a picture the title leads and the card is in words; every field is escaped', () => {
    const tricky = previewFields({ ...open, title: 'Tom & "Jerry" <3' });
    const plain = withPreview(SHELL, tricky, `https://ifcancan.app/invite/${TOKEN}`, null);
    expect(plain).toContain('<title>Tom &amp; &quot;Jerry&quot; &lt;3 · ifcancan</title>');
    expect(plain).toContain('<meta property="og:title" content="Tom &amp; &quot;Jerry&quot; &lt;3" />');
    expect(plain).toMatch(/<meta property="og:description" content="Thu, Jun 10 – Fri, Jun 11, \+2 more\. Pick your dates by Tue, Jun 1" \/>/);
    expect(plain).not.toContain('og:image');
    const pictured = withPreview(SHELL, tricky, `https://ifcancan.app/invite/${TOKEN}`, 'https://img.test/card.png');
    expect(pictured).toContain('content="Venture card: Tom &amp; &quot;Jerry&quot; &lt;3"');
    expect(pictured).not.toMatch(/Maya Lopez|token|address/i);
  });

  it('CREW-07 a fixed date reads RSVP by, with no doubled punctuation', () => {
    const html = withPreview(SHELL, previewFields({ ...open, dated: { start: '2027-06-28', end: '2027-06-28' }, deadline: '2027-06-17' }), 'https://ifcancan.app/x', null);
    expect(html).toContain('content="Mon, Jun 28. RSVP by Thu, Jun 17"');
    expect(html).toContain('<meta name="twitter:card" content="summary" />');
  });

  it('CREW-07 serves the app shell with the preview for a group link', async () => {
    const { env: e, calls } = env(open);
    const res = await handle(new Request(`https://ifcancan.app/invite/${TOKEN}`), e, null);
    const html = await res.text();
    expect(calls).toEqual(['/']);
    expect(res.status).toBe(200);
    expect(html).toContain('<title>Cabin weekend · ifcancan</title>');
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
      const html = await (await handle(new Request(`https://ifcancan.app/invite/${TOKEN}`), e, null)).text();
      expect(html).toBe(SHELL);
    }
    vi.unstubAllGlobals();
  });

  it('CREW-07 other paths pass straight to the static assets', async () => {
    const { env: e, calls } = env(open);
    await handle(new Request('https://ifcancan.app/ventures/1/plan'), e, null);
    expect(calls).toEqual(['/ventures/1/plan']);
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('CREW-07 with no Supabase settings the read is skipped', async () => {
    expect(await readPreview({ ASSETS: { fetch: async () => new Response('') } }, TOKEN)).toBeNull();
  });

  it('CREW-07 with the renderer, the preview names a versioned card picture', async () => {
    const { env: e } = env(open);
    const html = await (await handle(new Request(`https://ifcancan.app/invite/${TOKEN}`), e, async () => new Uint8Array())).text();
    const url = cardImageUrl('https://ifcancan.app', TOKEN, previewFields(open));
    expect(url).toMatch(new RegExp(`^https://ifcancan.app/invite/${TOKEN}/card\\.png\\?v=[0-9a-z]+$`));
    expect(html).toContain(`<meta property="og:image" content="${url}" />`);
    expect(html).toContain('<meta property="og:image:width" content="1200" />');
    expect(html).toContain('<meta property="og:image:height" content="960" />');
    expect(html).toContain('<meta property="og:title" content="Pick your dates by\u00a0Tue,\u00a0Jun\u00a01." />');
    vi.unstubAllGlobals();
  });

  it('CREW-07 the card picture is drawn once a day, and an old version moves to the current one', async () => {
    const { env: e } = env(open);
    const store = new Map<string, Response>();
    const cache = { match: async (r: Request) => store.get(r.url)?.clone(), put: async (r: Request, res: Response) => void store.set(r.url, res) };
    const draw = vi.fn(async () => new Uint8Array([137, 80, 78, 71]));
    const current = cardImageUrl('https://ifcancan.app', TOKEN, previewFields(open));

    const first = await handle(new Request(current), e, draw, cache);
    expect(first.status).toBe(200);
    expect(first.headers.get('content-type')).toBe('image/png');
    expect(first.headers.get('cache-control')).toBe('public, max-age=86400');
    expect(new Uint8Array(await first.arrayBuffer())).toEqual(new Uint8Array([137, 80, 78, 71]));
    await handle(new Request(current), e, draw, cache);
    expect(draw).toHaveBeenCalledTimes(1);

    const stale = await handle(new Request(`https://ifcancan.app/invite/${TOKEN}/card.png?v=old`), e, draw, cache);
    expect(stale.status).toBe(302);
    expect(stale.headers.get('location')).toBe(current);
    vi.unstubAllGlobals();
  });

  it('CREW-14 a deleted Venture\'s picture stops showing at once, cached or not, for the bare one or none', async () => {
    const store = new Map<string, Response>();
    const cache = { match: async (r: Request) => store.get(r.url)?.clone(), put: async (r: Request, res: Response) => void store.set(r.url, res) };
    const draw = vi.fn(async () => new Uint8Array([1]));
    const picture = cardImageUrl('https://ifcancan.app', TOKEN, previewFields(open));
    expect((await handle(new Request(picture), env(open).env, draw, cache)).status).toBe(200);
    expect(store.size).toBe(1);
    // What invite_preview() returns while the notice lasts.
    const bare: InvitePreview = { ...open, title: '', planner: '', cancelled: true, dated: null, availability: null, runs: [], deadline: null, photo: null };
    const moved = await handle(new Request(picture), env(bare).env, draw, cache);
    expect(moved.status).toBe(302);
    expect(moved.headers.get('location')).toBe(cardImageUrl('https://ifcancan.app', TOKEN, previewFields(bare)));
    expect((await handle(new Request(picture), env(null).env, draw, cache)).status).toBe(404);
    const page = await (await handle(new Request(`https://ifcancan.app/invite/${TOKEN}`), env(bare).env, draw, cache)).text();
    expect(page).toContain('<meta property="og:title" content="This Venture was cancelled." />');
    expect(page).not.toContain(open.title);
    vi.unstubAllGlobals();
  });

  it('CREW-07 a link that no longer previews has no card picture', async () => {
    const { env: e } = env(null);
    const draw = vi.fn(async () => new Uint8Array());
    const res = await handle(new Request(`https://ifcancan.app/invite/${TOKEN}/card.png?v=x`), e, draw);
    expect(res.status).toBe(404);
    expect(draw).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('CREW-07 a title with dollar signs reaches the preview as typed', () => {
    const fields = previewFields({ ...open, title: "$$ night $' $& $`" });
    const html = withPreview(SHELL, fields, 'https://ifcancan.app/invite/x', null);
    expect(html).toContain("<title>$$ night $' $&amp; $` · ifcancan</title>");
    expect(html).toContain('<meta property="og:title" content="$$ night $\' $&amp; $`" />');
    expect(html.match(/<\/html>/g)).toHaveLength(1);
  });

  it('CREW-07 a database that never answers doesn\'t hold up the invitation page', async () => {
    const { env: e } = env(open);
    const abort = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(abort.signal);
    vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal!.addEventListener('abort', () => reject(new Error('timed out')));
      abort.abort();
    })));
    const res = await handle(new Request(`https://ifcancan.app/invite/${TOKEN}`), e, null);
    expect(timeout).toHaveBeenCalledWith(3000);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(SHELL);
    timeout.mockRestore();
  });

  describe('the calendar', () => {
    const FEED = { uid: 'abc', title: 'Cabin', planner: 'Maya', time_zone: 'UTC', group_token: TOKEN, start: '2099-01-22', end: '2099-01-24',
      start_time: null, end_time: null, opt_in_by: null, rsvp_by: null, cancelled: false, changed_at: '2026-12-29T00:00:00Z', venture_id: null };
    const get = (query = '', method = 'GET') => new Request(`https://ifcancan.app/invite/${TOKEN}/calendar.ics${query}`, { method });
    const answering = (body: unknown, status = 200) => {
      const { env: e, calls } = env(null);
      const asked = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
      vi.stubGlobal('fetch', asked);
      return { e, calls, asked };
    };

    it('CREW-11 serves the Venture as a calendar, or as a file to add once', async () => {
      const { e, calls, asked } = answering(FEED);
      const res = await handle(get(), e, null);
      expect(res.headers.get('content-type')).toBe('text/calendar; charset=utf-8');
      expect(res.headers.get('content-disposition')).toMatch(/^inline/);
      expect(await res.text()).toContain('SUMMARY:Cabin\r\n');
      expect(asked.mock.calls[0][0]).toContain('/rpc/calendar_feed');
      expect(asked.mock.calls[0][1].body).toBe(JSON.stringify({ feed_token: TOKEN }));
      expect((await handle(get('?file'), e, null)).headers.get('content-disposition')).toBe('attachment; filename="ifcancan.ics"');
      const head = await handle(get('', 'HEAD'), e, null);
      expect([head.status, await head.text()]).toEqual([200, '']);
      expect(calls).toEqual([]);
    });

    it('CREW-14 an address nothing answers to is an empty calendar, so the events go', async () => {
      const res = await handle(get(), answering(null).e, null);
      expect(res.status).toBe(200);
      expect(await res.text()).not.toContain('VEVENT');
    });

    it('CREW-11 when the database can’t answer, calendars are told to try later and keep what they have', async () => {
      expect((await handle(get(), answering({}, 500).e, null)).status).toBe(503);
      const { e } = answering(FEED);
      vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('timed out'); }));
      expect((await handle(get(), e, null)).status).toBe(503);
      expect((await handle(get(), { ASSETS: e.ASSETS } as Env, null)).status).toBe(503);
    });
  });

  it('CREW-07 words added to a picture\'s address don\'t draw it again', async () => {
    const { env: e } = env(open);
    const draw = vi.fn(async () => new Uint8Array([1]));
    const kept = new Map<string, Response>();
    const cache = {
      match: async (r: Request) => kept.get(r.url)?.clone(),
      put: async (r: Request, res: Response) => { kept.set(r.url, res); },
    };
    const url = cardImageUrl('https://ifcancan.app', TOKEN, previewFields(open));
    for (const extra of ['', '&x=1', '&x=2']) {
      expect((await handle(new Request(url + extra), e, draw, cache)).status).toBe(200);
    }
    expect(draw).toHaveBeenCalledTimes(1);
  });

  describe('with a photo', () => {
    const PATH = 'planner/venture/10000000-0000-4000-8000-000000000001.jpg';
    const pictured: InvitePreview = { ...open, photo: PATH };
    /** The database and the bucket: `current` is the Venture's photo right now. */
    function server(preview: InvitePreview, current: string | null, file = true) {
      const e = env(preview).env;
      const asked = vi.fn(async (url: string, _init: RequestInit) => {
        if (url.includes('/storage/')) return file ? new Response(new Uint8Array([255, 216, 255])) : new Response('', { status: 400 });
        return Response.json(url.endsWith('invitation_photo') ? current : { ...preview, photo: current });
      });
      vi.stubGlobal('fetch', asked);
      const kept = new Map<string, Response>();
      const cache = { match: async (r: Request) => kept.get(r.url)?.clone(), put: async (r: Request, res: Response) => { kept.set(r.url, res); } };
      return { e, asked, cache, files: () => asked.mock.calls.filter(([url]) => url.includes('/storage/')) };
    }
    const photoUrl = `https://ifcancan.app/invite/${TOKEN}/photo.jpg?v=1`;

    it('CREW-07 the invitation\'s photo comes from the private bucket, with the link in a header and never in an address', async () => {
      const { e, files, cache } = server(pictured, PATH);
      const res = await handle(new Request(photoUrl), e, null, cache);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('image/jpeg');
      expect(res.headers.get('cache-control')).toMatch(/^private/);
      const [url, init] = files()[0];
      expect(url).toBe(`https://example.supabase.co/storage/v1/object/authenticated/venture-photos/${PATH}`);
      expect(init.headers).toMatchObject({ 'x-invitation-token': TOKEN });
      // A second visitor's copy comes from the cache, after the database confirms the photo.
      expect((await handle(new Request(photoUrl), e, null, cache)).status).toBe(200);
      expect(files()).toHaveLength(1);
    });

    it('CREW-07 a removed photo stops showing at once, on the invitation and in the chat picture, cached or not', async () => {
      const shown = server(pictured, PATH);
      const draw = vi.fn(async () => new Uint8Array([1]));
      const card = cardImageUrl('https://ifcancan.app', TOKEN, previewFields(pictured));
      expect(card).toContain('/card.jpg?v=');
      expect((await handle(new Request(card), shown.e, draw, shown.cache)).headers.get('content-type')).toBe('image/jpeg');
      await handle(new Request(photoUrl), shown.e, null, shown.cache);
      const removed = server(open, null);
      expect((await handle(new Request(photoUrl), removed.e, null, shown.cache)).status).toBe(404);
      const res = await handle(new Request(card), removed.e, draw, shown.cache);
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe(cardImageUrl('https://ifcancan.app', TOKEN, previewFields(open)));
    });

    it('CREW-07 the chat picture is drawn with the photo itself, or with the waves, uncached, when it can\'t be read', async () => {
      const card = cardImageUrl('https://ifcancan.app', TOKEN, previewFields(pictured));
      const draw = vi.fn(async (_fields: { photo?: string }) => new Uint8Array([1]));
      const good = server(pictured, PATH);
      await handle(new Request(card), good.e, draw, good.cache);
      expect(draw.mock.calls[0][0].photo).toBe('data:image/jpeg;base64,/9j/');
      const bad = server(pictured, PATH, false);
      const res = await handle(new Request(card), bad.e, draw, bad.cache);
      expect(draw.mock.calls[1][0].photo).toBeUndefined();
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(await bad.cache.match(new Request(card))).toBeUndefined();
    });
  });

  it('invitation pages carry the same security headers as the static files', async () => {
    const block = /^\/\*\n((?: {2}.+\n)+)/m.exec(headersFile)![1];
    const written = Object.fromEntries(block.trim().split('\n').map((l) => l.trim().split(/: (.*)/).slice(0, 2)));
    expect(written).toEqual(SECURITY_HEADERS);
    for (const preview of [open, null]) {
      const res = await handle(new Request(`https://ifcancan.app/invite/${TOKEN}`), env(preview).env, null);
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) expect(res.headers.get(name)).toBe(value);
    }
  });
});
