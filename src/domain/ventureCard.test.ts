import { describe, expect, it } from 'vitest';
import tokens from '../wildstrom/tokens.json';
import { createTrip } from './factory';
import { proposalAvailability } from './proposal';
import { DATES_MAX, LOCK_EM, LOCK_GAP_EM, TEXT_WIDTH, TITLE_TRACKING } from './card/layout';
import { cardDate, cardDescription, cardFieldsOf, cardLayout, previewBarColor, previewDates, previewLine, runsInPlannerOrder, textWidth, ventureSlideSvg, type CardFields, type SlideUse } from './ventureCard';

const base: CardFields = { title: 'Cabin weekend', planner: 'Maximiliana Rosa', runs: [{ start: '2027-06-09', end: '2027-06-11' }], dated: null, deadline: '2027-05-15', dateOrder: 'month_first' };
const LONG = "Grandma Rosa's 90th birthday weekend at the lake house with everyone from both sides of the family";

const USES: SlideUse[] = ['board', 'invite', 'chat'];

describe('The Venture\'s slide', () => {
  it('CREW-07 the board\'s slide reads Pick your dates by [Opt in by] before lock, and RSVP by [RSVP by] for a fixed date', () => {
    expect(ventureSlideSvg(base)).toContain('PICK YOUR DATES BY SAT, MAY 15');
    const fixed: CardFields = { ...base, runs: [], dated: { start: '2027-06-09', end: '2027-06-11' }, deadline: '2027-05-15' };
    expect(cardLayout(fixed).datesLine).toBe('Wed, Jun 9 – Fri, Jun 11');
    expect(ventureSlideSvg(fixed)).toContain('WED, JUN 9 – FRI, JUN 11');
    expect(ventureSlideSvg(fixed)).toContain('RSVP BY SAT, MAY 15');
    // The invitation says the deadline and the weekdays in its own words, right under the slide.
    expect(ventureSlideSvg(fixed, 'invite')).toContain('JUN 9 – JUN 11');
    expect(ventureSlideSvg(fixed, 'invite')).not.toMatch(/RSVP|WED/);
  });

  it('DATE-03 a locked date shows a lock before the dates, says they are set and asks to RSVP by the deadline', () => {
    const locked: CardFields = { ...base, runs: [], dated: { start: '2027-06-09', end: '2027-06-11' }, locked: true };
    expect(cardDescription({ ...locked, dated: { start: '2027-06-09', end: '2027-06-09' }, deadline: null })).toMatch(/The date is set\.$/);
    expect(cardDescription(locked)).toBe('From Maximiliana. Cabin weekend. Wed, Jun 9 – Fri, Jun 11. The dates are set. RSVP by Sat, May 15');
    const LOCK = 'M7 11V7a5 5 0 0 1 10 0v4';
    expect(ventureSlideSvg(locked)).toContain(LOCK);
    expect(ventureSlideSvg({ ...locked, locked: undefined })).not.toContain(LOCK);
    // The longest dates still fit beside the lock, inside the slide's margins.
    const { text, size } = cardLayout({ ...locked, dated: { start: '2026-12-30', end: '2027-12-29' } }).foot!;
    expect(textWidth(text, size, 'mono') + (LOCK_EM + LOCK_GAP_EM) * size).toBeLessThanOrEqual(TEXT_WIDTH);
    // Only an answered date question locks: a fixed-date launch keeps inviting.
    const trip = createTrip({ name: 'Cabin weekend', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '', dateOptions: [] });
    const dated = { ...trip, chosenDateId: 'd', dateOptions: [{ id: 'd', label: '', start: '2027-06-09', end: '2027-06-11', flightPerPerson: null, flightStatus: 'estimated' as const, notes: '', fixedDates: true }] };
    const availability = proposalAvailability({ ranges: [{ start: '2027-06-09', end: '2027-06-20' }], struck: [] }, 2, '2027-05-15T18:00');
    expect(cardFieldsOf({ ...dated, availability }, 'Dot', 'month_first').locked).toBe(true);
    expect(cardFieldsOf({ ...dated, availability: undefined }, 'Dot', 'month_first')).not.toHaveProperty('locked');
  });

  it('CREW-07 uses short dates in the Planner\'s order, with years only when locked dates cross a year', () => {
    expect(cardDate('2027-12-29', 'month_first')).toBe('Wed, Dec 29');
    expect(cardDate('2027-12-29', 'day_first')).toBe('Wed, 29 Dec');
    const across = cardLayout({ ...base, runs: [], dated: { start: '2027-12-29', end: '2028-01-02' } });
    expect(across.datesLine).toBe('Wed, Dec 29, 2027 – Sun, Jan 2, 2028');
    expect(cardLayout({ ...base, runs: [], dated: { start: '2027-12-29', end: '2028-01-02' }, dateOrder: 'day_first' }).datesLine)
      .toBe('Wed, 29 Dec 2027 – Sun, 2 Jan 2028');
  });

  it('CREW-07 shows at most two proposed ranges, the Planner\'s first two, then one +N more chip', () => {
    const runs = [
      { start: '2027-12-29', end: '2028-01-02' }, { start: '2027-06-09', end: '2027-06-11' },
      { start: '2027-07-01', end: '2027-07-01' }, { start: '2027-08-01', end: '2027-08-03' },
    ];
    // Two long ranges and the chip for the rest don't fit one row: one range and +N more.
    expect(cardLayout({ ...base, runs }).chips).toEqual(['Wed, Dec 29 – Sun, Jan 2', '+3 more']);
    const days = [{ start: '2027-07-01', end: '2027-07-01' }, { start: '2027-06-09', end: '2027-06-09' }, ...runs];
    expect(cardLayout({ ...base, runs: days }).chips).toEqual(['Thu, Jul 1', 'Wed, Jun 9', '+4 more']);
  });

  it('CREW-07 keeps proposed ranges in the order the Planner proposed them, without struck days', () => {
    const availability = proposalAvailability({ ranges: [{ start: '2027-08-01', end: '2027-08-05' }, { start: '2027-06-09', end: '2027-06-11' }], struck: ['2027-08-03'] }, null, '2027-05-15T18:00');
    expect(runsInPlannerOrder(availability)).toEqual([
      { start: '2027-08-01', end: '2027-08-02' }, { start: '2027-08-04', end: '2027-08-05' }, { start: '2027-06-09', end: '2027-06-11' },
    ]);
  });

  it('CREW-07 keeps the title on one line: a long one shrinks, then ends at a whole word with …', () => {
    const short = cardLayout(base);
    expect(short.title).toBe('Cabin weekend');
    const smaller = cardLayout({ ...base, title: 'Cabin weekend with the whole Crew' });
    expect(smaller.title).toBe('Cabin weekend with the whole Crew');
    expect(smaller.titleSize).toBeLessThan(short.titleSize);
    for (const use of USES) expect(cardLayout({ ...base, title: LONG }, use).title).toMatch(/^Grandma Rosa's 90th birthday( \w+)*…$/);
    expect(cardLayout({ ...base, title: 'Blood on the Clocktower' }, 'chat').titleSize).toBeGreaterThanOrEqual(80);
  });

  it('CREW-07 keeps the title and dates inside the mount and clear of the window, even at their longest', () => {
    const cases: Partial<CardFields>[] = [
      {},
      { title: LONG },
      { title: LONG, runs: [base.runs[0], { start: '2027-07-01', end: '2027-07-03' }, { start: '2027-08-01', end: '2027-08-01' }] },
      { title: LONG, runs: [], dated: { start: '2027-12-29', end: '2028-01-02' } },
      { title: LONG, runs: [], dated: { start: '2027-06-09', end: '2027-06-11' }, dateOrder: 'day_first' },
      { title: 'Supercalifragilisticexpialidocious-Wednesday-Wonderland-Weekend-Wahoo' },
    ];
    for (const use of USES) for (const c of cases) {
      const L = cardLayout({ ...base, ...c }, use);
      expect(textWidth(L.title, L.titleSize, 'title', TITLE_TRACKING)).toBeLessThanOrEqual(TEXT_WIDTH);
      expect(L.titleBottom).toBeLessThan(L.window.y);
      // Long content never moves the window.
      expect(L.window).toEqual(cardLayout(base, use).window);
      if (L.foot) {
        expect(textWidth(L.foot.text, L.foot.size, 'mono')).toBeLessThanOrEqual(TEXT_WIDTH);
        expect(L.window.y + L.window.height).toBeLessThan(L.height - DATES_MAX);
      }
    }
  });

  it('CREW-07 draws only preview-safe fields: no destination, brief, Crew, link or address', () => {
    const trip = createTrip({ name: 'Cabin weekend', destination: '12 Secret Lane', region: 'Tahoe', timeZone: 'UTC', currency: 'USD', budgetTotal: 98765, adults: 4, children: 0, flexibility: '', dateOptions: [] });
    trip.availability = proposalAvailability({ ranges: [{ start: '2027-06-09', end: '2027-06-11' }], struck: [] }, 2, '2027-05-15T18:00');
    const shared = { ...trip, groupToken: 'secret-token', answers: { feel: 'brief text' }, notes: 'private note' };
    const svg = USES.map((use) => ventureSlideSvg(cardFieldsOf(shared, 'Dot Planner', 'month_first'), use)).join('');
    for (const secret of ['Secret Lane', 'Tahoe', 'secret-token', 'brief text', 'private note', 'Planner', '98765']) {
      expect(svg).not.toContain(secret);
    }
    expect(svg).toContain('CABIN WEEKEND');
  });

  it('CREW-07 says who is asking on every slide: the first name alone, short enough for its corner', () => {
    for (const use of USES) {
      expect(ventureSlideSvg({ ...base, planner: 'Dot Planner' }, use)).toContain('>FROM DOT</text>');
      expect(ventureSlideSvg(base, use)).toMatch(/>FROM MAX\w*…<\/text>/);
      expect(ventureSlideSvg({ ...base, planner: ' ' }, use)).not.toContain('FROM');
    }
    expect(ventureSlideSvg({ ...base, planner: '<b>&' })).toContain('>FROM &lt;B&gt;&amp;</text>');
  });

  it('CREW-07 escapes the title, keeps an ʻokina drawable, and draws only from the tokens', () => {
    const svg = ventureSlideSvg({ ...base, title: 'Tom & Jerry <3 at Haleʻiwa' });
    expect(svg).toContain('TOM &amp; JERRY &lt;3 AT HALE‘IWA');
    // No colors of its own: every hex is a token, except the grays the two inks are printed from.
    const tokenHexes = new Set(Object.values(tokens.tokens).map((v) => String(v).toLowerCase()));
    for (const hex of [...svg.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toLowerCase())) {
      expect(/^#(..)\1\1$/.test(hex) || hex === '#fff' || hex === '#000' || tokenHexes.has(hex)).toBe(true);
    }
  });
});

describe('The link-preview picture', () => {
  it('CREW-07 shows the title and the dates on the slide, with no weekdays or deadline', () => {
    const svg = ventureSlideSvg(base, 'chat');
    expect(svg).toContain('CABIN WEEKEND');
    expect(svg).toContain('JUN 9 – JUN 11');
    for (const small of ['WED', 'PICK YOUR DATES']) expect(svg).not.toContain(small);
  });


  it('CREW-07 the chat\'s line under it says when and the deadline in two short parts that each stay whole; the description has the dates', () => {
    const nb = (s: string) => s.replace(/ /g, '\u00a0');
    // Proposed dates: the deadline alone (Dot, PRD v0.58). The chat shows who sent it and the picture the title.
    expect(previewLine(base)).toBe(`Pick your dates ${nb('by Sat, May 15.')}`);
    // A fixed or locked date: the date, then RSVP by. Each date stays on one line; a range may break at its dash.
    expect(previewLine({ ...base, runs: [], dated: { start: '2027-06-09', end: '2027-06-11' } })).toBe(`${nb('Wed, Jun 9')} – ${nb('Fri, Jun 11')}. ${nb('RSVP by Sat, May 15.')}`);
    expect(previewLine({ ...base, planner: '', runs: [], dated: { start: '2027-06-09', end: '2027-06-09' } })).toBe(`${nb('Wed, Jun 9')}. ${nb('RSVP by Sat, May 15.')}`);
    expect(previewLine({ ...base, runs: [], dated: { start: '2027-06-09', end: '2027-06-09' }, deadline: null })).toBe(nb('Wed, Jun 9') + '.');
    // With neither a date nor a deadline, the line says what it is, as before.
    expect(previewLine({ ...base, deadline: null })).toBe('Maximiliana invited you to Cabin weekend.');
    expect(previewLine({ ...base, planner: '', deadline: null })).toBe('You’re invited to Cabin weekend.');
    expect(previewDates(base)).toBe('Wed, Jun 9 – Fri, Jun 11');
  });

  it('CREW-07 is the invitation\'s slide, whole, a real slide\'s 3:2 window and all, with room on both sides', () => {
    const slide = ventureSlideSvg(base, 'invite').replace(/^<svg[^>]*>|<\/svg>$/g, '');
    expect(ventureSlideSvg(base, 'chat').includes(`<g transform="translate(75 46.9) scale(0.875)">${slide}</g>`)).toBe(true);
    for (const use of USES) {
      const { window } = cardLayout(base, use);
      expect(window.width / window.height).toBe(1.5);
    }
  });

  it('CREW-07 sits on the app\'s own ground, which is also the bar hint', () => {
    expect(ventureSlideSvg(base, 'chat')).toContain(`<rect width="1200" height="960" fill="${tokens.tokens['--deep']}"/>`);
    for (const use of ['board', 'invite'] as const) expect(ventureSlideSvg(base, use)).not.toContain('<rect width="1200"');
    expect(previewBarColor()).toBe(tokens.tokens['--deep']);
  });
});

describe('A very long title', () => {
  it('CREW-07 a pasted page of text is shortened at once, to the same line as its first words', () => {
    const page = 'word '.repeat(20_000);
    const started = performance.now();
    const { title } = cardLayout({ ...base, title: page }, 'chat');
    expect(performance.now() - started).toBeLessThan(1000);
    expect(title).toBe(cardLayout({ ...base, title: 'word '.repeat(50) }, 'chat').title);
  });
});
