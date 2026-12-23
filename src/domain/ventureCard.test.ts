import { describe, expect, it } from 'vitest';
import tokens from '../wildstrom/tokens.json';
import { createTrip } from './factory';
import { proposalAvailability } from './proposal';
import { INSET, LOCKED_SIZE, LOCK_GAP, LOCK_SIZE } from './card/layout';
import { PREVIEW_LIMITS, cardDate, cardDescription, textWidth, previewBarColor, cardFieldsOf, cardLayout, previewCardSvg, previewDates, previewLine, previewTitleLayout, runsInPlannerOrder, ventureCardSvg, type CardFields } from './ventureCard';

const base: CardFields = { title: 'Cabin weekend', planner: 'Maximiliana Rosa', runs: [{ start: '2027-06-09', end: '2027-06-11' }], dated: null, deadline: '2027-05-15', theme: 'storm', dateOrder: 'month_first' };
const LONG = "Grandma Rosa's 90th birthday weekend at the lake house with everyone from both sides of the family";

describe('The Venture card', () => {
  it('CREW-07 reads Pick your dates by [Opt in by] before lock, and Count you in? Respond by: [RSVP by] for a fixed date', () => {
    expect(cardLayout(base).deadlineLines).toEqual(['Pick your dates by Sat, May 15']);
    const fixed = cardLayout({ ...base, runs: [], dated: { start: '2027-06-09', end: '2027-06-11' }, deadline: '2027-05-15' });
    expect(fixed.deadlineLines).toEqual(['Count you in?', 'Respond by: Sat, May 15']);
    expect(fixed.datesLine).toBe('Wed, Jun 9 – Fri, Jun 11');
  });

  it('DATE-03 a locked date shows a lock before the dates, says they are set and asks to RSVP by the deadline', () => {
    const locked: CardFields = { ...base, runs: [], dated: { start: '2027-06-09', end: '2027-06-11' }, locked: true };
    expect(cardLayout(locked).deadlineLines).toEqual(['The dates are set.', 'RSVP by Sat, May 15']);
    expect(cardLayout({ ...locked, dated: { start: '2027-06-09', end: '2027-06-09' }, deadline: null }).deadlineLines).toEqual(['The date is set.']);
    expect(cardDescription(locked)).toBe('From Maximiliana. Cabin weekend. Wed, Jun 9 – Fri, Jun 11. The dates are set. RSVP by Sat, May 15');
    const LOCK = 'M7 11V7a5 5 0 0 1 10 0v4';
    expect(ventureCardSvg(locked)).toContain(LOCK);
    expect(ventureCardSvg({ ...locked, locked: undefined })).not.toContain(LOCK);
    // The longest dates still fit beside the lock, inside the card's margins.
    const wide = cardLayout({ ...locked, dated: { start: '2026-12-30', end: '2027-12-29' } });
    expect(INSET + LOCK_SIZE + LOCK_GAP + textWidth(wide.datesLine!, LOCKED_SIZE, 'sans')).toBeLessThanOrEqual(1200 - INSET);
    // Only an answered date question locks: a fixed-date launch keeps inviting.
    const trip = createTrip({ name: 'Cabin weekend', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '', dateOptions: [] });
    const dated = { ...trip, chosenDateId: 'd', dateOptions: [{ id: 'd', label: '', start: '2027-06-09', end: '2027-06-11', flightPerPerson: null, flightStatus: 'estimated' as const, notes: '', fixedDates: true }] };
    const availability = proposalAvailability({ ranges: [{ start: '2027-06-09', end: '2027-06-20' }], struck: [] }, 2, '2027-05-15T18:00');
    expect(cardFieldsOf({ ...dated, availability }, 'Dot', 'storm', 'month_first').locked).toBe(true);
    expect(cardFieldsOf({ ...dated, availability: undefined }, 'Dot', 'storm', 'month_first')).not.toHaveProperty('locked');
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

  it('CREW-07 shrinks a long title, using two lines only when the dates leave room, and one line with … otherwise', () => {
    const short = cardLayout(base);
    expect(short.titleSize).toBe(Math.floor(1200 * 0.088));
    const twoLines = cardLayout({ ...base, title: "Grandma Rosa's 90th birthday weekend at the lake house" });
    expect(twoLines.titleLines).toHaveLength(2);
    expect(twoLines.titleSize).toBeLessThan(short.titleSize);
    const roomy = cardLayout({ ...base, title: LONG, runs: [base.runs[0], { start: '2027-07-01', end: '2027-07-03' }] });
    expect(roomy.titleLines).toHaveLength(1);
    expect(roomy.titleLines[0].endsWith('…')).toBe(true);
    expect(roomy.titleSize).toBeGreaterThanOrEqual(Math.ceil(1200 * 0.043));
    const acrossYear = cardLayout({ ...base, title: LONG, runs: [], dated: { start: '2027-12-29', end: '2028-01-02' } });
    expect(acrossYear.titleLines).toHaveLength(1);
  });

  it('CREW-07 keeps every line of text clear of the waves, even with the longest title and dates', () => {
    const cases: Partial<CardFields>[] = [
      { title: LONG },
      { title: LONG, runs: [base.runs[0], { start: '2027-07-01', end: '2027-07-03' }, { start: '2027-08-01', end: '2027-08-01' }] },
      { title: LONG, runs: [], dated: { start: '2027-12-29', end: '2028-01-02' } },
      { title: LONG, runs: [], dated: { start: '2027-06-09', end: '2027-06-11' }, dateOrder: 'day_first' },
      { title: 'Supercalifragilisticexpialidocious-Wednesday-Wonderland-Weekend-Wahoo' },
    ];
    for (const c of cases) {
      const layout = cardLayout({ ...base, ...c });
      expect(layout.textBottom).toBeLessThanOrEqual(430);
    }
  });

  it('CREW-07 draws only preview-safe fields: no destination, brief, Crew, link or address', () => {
    const trip = createTrip({ name: 'Cabin weekend', destination: '12 Secret Lane', region: 'Tahoe', timeZone: 'UTC', currency: 'USD', budgetTotal: 900, adults: 4, children: 0, flexibility: '', dateOptions: [] });
    trip.availability = proposalAvailability({ ranges: [{ start: '2027-06-09', end: '2027-06-11' }], struck: [] }, 2, '2027-05-15T18:00');
    const shared = { ...trip, groupToken: 'secret-token', answers: { feel: 'brief text' }, notes: 'private note' };
    const svg = ventureCardSvg(cardFieldsOf(shared, 'Dot Planner', 'storm', 'month_first'));
    for (const secret of ['Secret Lane', 'Tahoe', 'secret-token', 'brief text', 'private note', 'Planner', '900']) {
      expect(svg).not.toContain(secret);
    }
    expect(svg).toContain('FROM DOT');
    expect(svg).toContain('Cabin weekend');
  });

  it('CREW-07 escapes the title, and draws each theme from its own tokens', () => {
    const storm = ventureCardSvg({ ...base, title: 'Tom & Jerry <3' });
    expect(storm).toContain('Tom &amp; Jerry &lt;3');
    expect(storm).toContain(tokens.storm['--surface-100']);
    expect(storm).toContain(tokens.storm['--flare']);
    const daylight = ventureCardSvg({ ...base, theme: 'daylight' });
    expect(daylight).toContain(tokens.daylight['--surface-200']);
    expect(daylight).toContain(tokens.daylight['--landscape-ridge-front-1']);
    // No colors of its own: every hex is a token, except the masks' fixed strengths.
    const tokenHexes = new Set([tokens.shared, tokens.storm, tokens.daylight].flatMap((set) => Object.values(set)).map((v) => String(v).toLowerCase()));
    for (const hex of [...storm.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toLowerCase())) {
      expect(hex === '#3a3a3a' || hex === '#fff' || tokenHexes.has(hex)).toBe(true);
    }
  });
});

describe('The link-preview picture', () => {
  it('CREW-07 shows only the title, as large as fits on two lines, and no small words', () => {
    const svg = previewCardSvg(base);
    expect(svg).toContain('Cabin weekend');
    for (const small of ['ORI', 'FROM', 'Jun', 'Pick your dates']) expect(svg).not.toContain(small);
    expect(previewTitleLayout(base).lines).toEqual(['Cabin weekend']);
    expect(previewTitleLayout(base).size).toBeGreaterThanOrEqual(112);
    expect(previewTitleLayout({ ...base, title: 'Blood on the Clocktower' }).lines).toEqual(['Blood on the', 'Clocktower']);
  });

  it('CREW-07 keeps the title clear of the waves, ending a title too long for two lines in …', () => {
    for (const title of ['Cabin weekend', 'Blood on the Clocktower', LONG, 'Supercalifragilisticexpialidocious-Wednesday-Wonderland-Weekend-Wahoo']) {
      const t = previewTitleLayout({ ...base, title });
      expect(t.lines.length).toBeLessThanOrEqual(2);
      expect(t.top).toBeGreaterThanOrEqual(PREVIEW_LIMITS.gap);
      expect(t.top + t.lines.length * t.size * 1.1).toBeLessThanOrEqual(PREVIEW_LIMITS.bandTop - PREVIEW_LIMITS.gap);
    }
    expect(previewTitleLayout({ ...base, title: LONG }).lines.at(-1)).toMatch(/…$/);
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

  it('CREW-07 escapes the title, and draws each theme from its own tokens, Storm on navy with an aqua bar hint', () => {
    const escaped = previewCardSvg({ ...base, title: 'Tom & Jerry <3' });
    expect(escaped).toContain('Tom &amp; Jerry');
    expect(escaped).toContain('&lt;3');
    // Storm keeps the navy ground behind the title (Dot).
    expect(previewCardSvg(base)).toContain(`<rect width="1200" height="628" fill="${tokens.storm['--surface-100']}"/>`);
    // The bar hint is each theme's darkest wave aqua.
    expect(previewBarColor('storm')).toBe(tokens.storm['--landscape-ridge-front-5']);
    expect(previewBarColor('daylight')).toBe(tokens.daylight['--landscape-ridge-front-1']);
    expect(previewCardSvg({ ...base, theme: 'daylight' })).toContain(tokens.daylight['--surface-200']);
  });
});
