/**
 * M3 part 2: the Venture card (CREW-07, PRD *The Venture card*, design system §9), drawn as one
 * 1200 × 628 SVG from preview-safe fields only. The panel's preview shows it now; part 3's Worker
 * turns the same SVG into the link-preview image. No DOM or React here, so the Worker can run it.
 *
 * Text is placed with estimated glyph widths, kept on the generous side so nothing reaches the
 * edges or the waves. The real fonts' widths are unconfirmed until part 3 renders with them.
 */
import tokens from '../wildstrom/tokens.json';
import { LIT_WAVE_PATHS } from './litWaves';
import { chosenDate } from './budget';
import type { Availability, DateRange, Trip } from './types';

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 628;

export type CardTheme = 'storm' | 'daylight';
export type CardDateOrder = 'month_first' | 'day_first';

/** Everything the card may show (CREW-07): never Crew names, links, addresses, the brief or maps. */
export interface CardFields {
  title: string;
  /** The Planner's first name, or empty when they haven't given one. */
  planner: string;
  /** Proposed date runs, in the order the Planner proposed them (open dates only). */
  runs: DateRange[];
  /** Fixed or locked dates. */
  dated: { start: string; end: string } | null;
  /** The wall date of **Opt in by** (open dates) or **RSVP by** (fixed or locked), YYYY-MM-DD. */
  deadline: string | null;
  theme: CardTheme;
  dateOrder: CardDateOrder;
}

// ---- Dates, in English short form and the Planner's order -------------------------------

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(day: string) {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, weekday };
}

/** "Wed, Dec 15" or "Wed, 15 Dec"; with the year when asked: "Wed, Dec 29, 2027" or "Wed, 29 Dec 2027". */
export function cardDate(day: string, order: CardDateOrder, withYear = false): string {
  const { y, m, d, weekday } = parts(day);
  const md = order === 'month_first' ? `${MONTHS[m - 1]} ${d}` : `${d} ${MONTHS[m - 1]}`;
  const year = withYear ? (order === 'month_first' ? `, ${y}` : ` ${y}`) : '';
  return `${WEEKDAYS[weekday]}, ${md}${year}`;
}

function rangeText(range: { start: string; end: string }, order: CardDateOrder, withYear = false): string {
  return range.start === range.end
    ? cardDate(range.start, order, withYear)
    : `${cardDate(range.start, order, withYear)} – ${cardDate(range.end, order, withYear)}`;
}

function crossesYear(range: { start: string; end: string }): boolean {
  return range.start.slice(0, 4) !== range.end.slice(0, 4);
}

// ---- The proposed runs, in the Planner's order -------------------------------------------

function addDay(day: string, n: number): string {
  const { y, m, d } = parts(day);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/**
 * The unbroken runs of proposed days, in the order the Planner proposed their ranges (CREW-07):
 * each range minus its struck days, without repeating a day an earlier range already covered.
 */
export function runsInPlannerOrder(availability: Availability | undefined): DateRange[] {
  const ranges = availability?.proposedRanges;
  if (!ranges) {
    return availability?.earliestDeparture && availability.latestReturn
      ? [{ start: availability.earliestDeparture, end: availability.latestReturn }]
      : [];
  }
  const struck = new Set(availability.struckDays ?? []);
  const seen = new Set<string>();
  const runs: DateRange[] = [];
  for (const range of ranges) {
    let current: DateRange | null = null;
    for (let day = range.start; day <= range.end; day = addDay(day, 1)) {
      if (struck.has(day) || seen.has(day)) {
        current = null;
        continue;
      }
      seen.add(day);
      if (current) current.end = day;
      else runs.push((current = { start: day, end: day }));
    }
  }
  return runs;
}

// ---- Measuring and fitting text ---------------------------------------------------------

/** Rough advance widths in em, a little wide on purpose so estimates err toward more room. */
function advance(ch: string, face: 'serif' | 'sans'): number {
  if (ch === ' ') return 0.27;
  if ('iIljtf.,:;\'’!|()[]'.includes(ch)) return 0.3;
  if ('mwMW'.includes(ch)) return 0.86;
  if (/[A-Z]/.test(ch)) return face === 'serif' ? 0.7 : 0.68;
  if (/[0-9]/.test(ch)) return 0.58;
  if ('–—…+'.includes(ch)) return 0.62;
  return face === 'serif' ? 0.52 : 0.56;
}

export function textWidth(text: string, size: number, face: 'serif' | 'sans', tracking = 0): number {
  let em = 0;
  for (const ch of text) em += advance(ch, face) + tracking;
  return em * size * 1.04;
}

/** Breaks `text` into at most `max` lines of `width`, or null if it doesn't fit. */
function wrap(text: string, size: number, width: number, max: number): string[] | null {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, size, 'serif') <= width) {
      line = next;
      continue;
    }
    if (!line || textWidth(word, size, 'serif') > width) return null;
    lines.push(line);
    line = word;
    if (lines.length >= max) return null;
  }
  if (line) lines.push(line);
  return lines.length <= max ? lines : null;
}

/** Shortens `text` to fit `width`, ending in "…". */
function ellipsize(text: string, size: number, width: number, face: 'serif' | 'sans' = 'serif'): string {
  if (textWidth(text, size, face) <= width) return text;
  let cut = text;
  while (cut.length > 1 && textWidth(`${cut.trimEnd()}…`, size, face) > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

// ---- Layout --------------------------------------------------------------------------------

const INSET = 64;
const TEXT_WIDTH = CARD_WIDTH - INSET * 2;
const TITLE_TOP = 120;
/** The waves' band (design system §9): 170 high from y 458. */
const BAND_TOP = 458;
const BAND_HEIGHT = 170;
/** Nothing with text goes below this: clear space above the highest crest. */
const TEXT_FLOOR = 430;
const TITLE_MAX = CARD_WIDTH * 0.088;
const TITLE_MIN = CARD_WIDTH * 0.043;
const CHIP_SIZE = CARD_WIDTH * 0.033;
const LOCKED_SIZE = CARD_WIDTH * 0.038;
const CHIP_HEIGHT = Math.round(CHIP_SIZE * 1.6);
const CHIP_PAD = 22;
const CHIP_GAP = 16;
const DEADLINE_SIZE = 34;
const DEADLINE_LINE = 46;

export interface CardLayout {
  titleSize: number;
  titleLines: string[];
  /** Chips for open dates: one or two date ranges and maybe **+N more**. */
  chips: string[];
  /** The fixed or locked dates' line. */
  datesLine: string | null;
  deadlineLines: string[];
  /** Top of the dates row and of the deadline, and the bottom of the last text line. */
  datesTop: number;
  deadlineTop: number;
  textBottom: number;
}

function chipWidth(text: string): number {
  return textWidth(text, CHIP_SIZE, 'sans') + CHIP_PAD * 2;
}

function chipsFor(f: CardFields): string[] {
  const texts = f.runs.map((r) => rangeText(r, f.dateOrder));
  if (texts.length <= 1) return texts;
  const more = (n: number) => `+${n} more`;
  const two = texts.slice(0, 2);
  const rest = texts.length - 2;
  const row = [...two, ...(rest > 0 ? [more(rest)] : [])];
  const width = row.reduce((sum, t) => sum + chipWidth(t), 0) + CHIP_GAP * (row.length - 1);
  if (width <= TEXT_WIDTH) return row;
  return [ellipsize(texts[0], CHIP_SIZE, TEXT_WIDTH - chipWidth(more(texts.length - 1)) - CHIP_GAP - CHIP_PAD * 2, 'sans'), more(texts.length - 1)];
}

export function cardLayout(f: CardFields): CardLayout {
  const chips = f.dated ? [] : chipsFor(f);
  const datesLine = f.dated ? rangeText(f.dated, f.dateOrder, crossesYear(f.dated)) : null;
  const deadlineLines = f.dated
    ? ['Count you in?', ...(f.deadline ? [`Respond by: ${cardDate(f.deadline, f.dateOrder)}`] : [])]
    : f.deadline ? [`Pick your dates by ${cardDate(f.deadline, f.dateOrder)}`] : [];
  // The dates need the room: more than one proposed range, or locked dates across a year.
  const maxLines = f.runs.length > 1 && !f.dated ? 1 : f.dated && crossesYear(f.dated) ? 1 : 2;
  const datesHeight = f.dated ? Math.round(LOCKED_SIZE * 1.25) : chips.length ? CHIP_HEIGHT : 0;
  const below = (datesHeight ? 26 + datesHeight : 0) + (deadlineLines.length ? 24 + deadlineLines.length * DEADLINE_LINE : 0);
  const title = f.title.trim() || 'A Venture';
  let size = Math.floor(TITLE_MAX);
  let lines: string[] | null = null;
  for (; size >= Math.ceil(TITLE_MIN); size--) {
    const fit = wrap(title, size, TEXT_WIDTH, maxLines);
    if (fit && TITLE_TOP + fit.length * size * 1.15 + below <= TEXT_FLOOR) {
      lines = fit;
      break;
    }
  }
  if (!lines) {
    // Even at the smallest size it doesn't fit: fill the first line, then end the last one with "…".
    size = Math.ceil(TITLE_MIN);
    const words = title.split(/\s+/);
    const first: string[] = [];
    if (maxLines > 1) {
      while (words.length > 1 && textWidth([...first, words[0]].join(' '), size, 'serif') <= TEXT_WIDTH) first.push(words.shift()!);
    }
    lines = [...(first.length ? [first.join(' ')] : []), ellipsize(words.join(' '), size, TEXT_WIDTH)];
    if (TITLE_TOP + lines.length * size * 1.15 + below > TEXT_FLOOR) lines = [ellipsize(title, size, TEXT_WIDTH)];
  }
  const datesTop = TITLE_TOP + lines.length * size * 1.15 + 26;
  const deadlineTop = datesTop + (datesHeight ? datesHeight + 24 : -26 + 24);
  const textBottom = deadlineTop + deadlineLines.length * DEADLINE_LINE;
  return { titleSize: size, titleLines: lines, chips, datesLine, deadlineLines, datesTop, deadlineTop, textBottom };
}

// ---- Drawing -------------------------------------------------------------------------------

type Palette = Record<string, string>;

function palette(theme: CardTheme): Palette {
  return { ...(tokens.shared as Palette), ...(tokens[theme] as Palette) };
}

const WAVE_TOKENS: Record<CardTheme, string[]> = {
  storm: ['--landscape-ridge-back-2', '--landscape-ridge-top-2', '--landscape-ridge-middle-2', '--landscape-ridge-front-3', '--landscape-ridge-front-5'],
  daylight: ['--landscape-ridge-back-2', '--landscape-ridge-back-4', '--landscape-ridge-back-1', '--landscape-ridge-top-1', '--landscape-ridge-front-1'],
};

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** The lit waves' light and crest masks, lit from `lightX` (design system §9). */
function waveDefs(p: Palette, id: string, lightX: number): string {
  const light = `<radialGradient id="${id}-light" gradientUnits="userSpaceOnUse" cx="${lightX}" cy="-40" r="768" gradientTransform="matrix(1 0 0 0.55 0 -18)">` +
    ['--landscape-sun-core-1', '--landscape-sun-core-2', '--landscape-sun-core-3', '--landscape-sun-core-4']
      .map((t, i) => `<stop offset="${[0, 0.3, 0.62, 1][i]}" stop-color="${p[t]}" stop-opacity="${[0.95, 0.6, 0.2, 0][i]}"/>`).join('') +
    '</radialGradient>';
  const bloom = `<radialGradient id="${id}-bloom" gradientUnits="userSpaceOnUse" cx="${lightX}" cy="154" r="360" gradientTransform="matrix(1 0 0 0.183 0 125.8)">` +
    [0.3, 0.1, 0].map((o, i) => `<stop offset="${[0, 0.6, 1][i]}" stop-color="${p['--landscape-sun-bloom-1']}" stop-opacity="${o}"/>`).join('') +
    '</radialGradient>';
  const masks = LIT_WAVE_PATHS.map((w, i) => `<mask id="${id}-m${i}" maskUnits="userSpaceOnUse" x="0" y="-100" width="2880" height="420">` +
    `<path d="${w.fill}" fill="#3a3a3a"/><path d="${w.crest}" fill="none" stroke="#fff" stroke-width="2.5" vector-effect="non-scaling-stroke"/></mask>`).join('');
  return light + bloom + masks;
}

/** The five lit waves in a band from `top`, `height` tall, across the picture. */
function waveBand(p: Palette, theme: CardTheme, id: string, top: number, height: number, lightX: number): string {
  const out = [`<g clip-path="url(#${id}-band)"><g transform="translate(0 ${top}) scale(${CARD_WIDTH / 1440} ${height / 320})">`];
  LIT_WAVE_PATHS.forEach((w, i) => {
    out.push(`<path d="${w.fill}" fill="${p[WAVE_TOKENS[theme][i]]}"/>`);
    out.push(`<rect x="0" y="-100" width="1440" height="420" fill="url(#${id}-light)" mask="url(#${id}-m${i})"/>`);
  });
  out.push(`<ellipse cx="${lightX}" cy="154" rx="360" ry="66" fill="url(#${id}-bloom)"/>`);
  out.push('</g></g>');
  return out.join('');
}

const SERIF = "Fraunces, Georgia, 'Times New Roman', serif";
const SANS = "'DM Sans', 'Helvetica Neue', Arial, sans-serif";

/**
 * The card as an SVG document. `id` keeps gradient and mask names unique when several cards share
 * a page. The glow is a blurred copy of the text at low opacity, the image's text-shadow.
 */
export function ventureCardSvg(f: CardFields, id = 'vc'): string {
  const p = palette(f.theme);
  const storm = f.theme === 'storm';
  const L = cardLayout(f);
  const ink = p['--ink'];
  const soft = p['--ink-soft'];
  const dateInk = storm ? p['--flare'] : p['--accent'];
  const accent = p['--accent'];
  const surface = storm ? p['--surface-100'] : p['--surface-200'];
  const glow = p['--landscape-sun-core-1'];
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" width="${CARD_WIDTH}" height="${CARD_HEIGHT}">`);
  out.push('<defs>');
  out.push(`<filter id="${id}-glow" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="9"/></filter>`);
  out.push(waveDefs(p, id, 480));
  out.push(`<clipPath id="${id}-band"><rect x="0" y="${BAND_TOP}" width="${CARD_WIDTH}" height="${BAND_HEIGHT}"/></clipPath>`);
  out.push('</defs>');
  out.push(`<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${surface}"/>`);

  // Header: a small wordmark (Dot, December 18: like a chat app’s site label), and who it’s from.
  out.push(`<text x="${INSET}" y="82" font-family="${SERIF}" font-weight="400" font-size="22" letter-spacing="3.6" fill="${ink}">ORI<tspan fill="${accent}">V</tspan>OIR</text>`);
  if (f.planner.trim()) {
    const label = ellipsize(`FROM ${f.planner.trim().split(/\s+/)[0].toUpperCase()}`, 21, 520, 'sans');
    out.push(`<text x="${CARD_WIDTH - INSET}" y="82" text-anchor="end" font-family="${SANS}" font-weight="700" font-size="21" letter-spacing="3.6" fill="${soft}">${esc(label)}</text>`);
  }

  // Title, with its glow.
  const titleText = L.titleLines
    .map((line, i) => `<tspan x="${INSET}" y="${Math.round(TITLE_TOP + L.titleSize * 0.92 + i * L.titleSize * 1.15)}">${esc(line)}</tspan>`)
    .join('');
  const titleEl = (extra: string) => `<text font-family="${SERIF}" font-weight="300" font-size="${L.titleSize}" ${extra}>${titleText}</text>`;
  out.push(`<g filter="url(#${id}-glow)" opacity="${storm ? 0.32 : 0.16}">${titleEl(`fill="${glow}"`)}</g>`);
  out.push(titleEl(`fill="${ink}"`));

  // Dates: chips for proposed dates, one line for fixed or locked ones.
  if (L.datesLine) {
    const y = Math.round(L.datesTop + LOCKED_SIZE * 0.95);
    const dates = (fill: string) => `<text x="${INSET}" y="${y}" font-family="${SANS}" font-weight="500" font-size="${LOCKED_SIZE}" fill="${fill}">${esc(L.datesLine!)}</text>`;
    if (storm) out.push(`<g filter="url(#${id}-glow)" opacity="0.3">${dates(glow)}</g>`);
    out.push(dates(dateInk));
  }
  let x = INSET;
  for (const chip of L.chips) {
    const w = chipWidth(chip);
    out.push(`<rect x="${x + 1}" y="${L.datesTop + 1}" width="${w - 2}" height="${CHIP_HEIGHT - 2}" rx="${CHIP_HEIGHT / 2}" fill="none" stroke="${dateInk}" stroke-width="2"/>`);
    out.push(`<text x="${x + CHIP_PAD}" y="${Math.round(L.datesTop + CHIP_HEIGHT / 2 + CHIP_SIZE * 0.35)}" font-family="${SANS}" font-weight="500" font-size="${CHIP_SIZE.toFixed(1)}" fill="${dateInk}">${esc(chip)}</text>`);
    x += w + CHIP_GAP;
  }

  // The deadline, after a dot.
  if (L.deadlineLines.length) {
    out.push(`<circle cx="${INSET + 8}" cy="${L.deadlineTop + DEADLINE_LINE / 2 - 1}" r="8" fill="${accent}"/>`);
    L.deadlineLines.forEach((line, i) => {
      out.push(`<text x="${INSET + 30}" y="${Math.round(L.deadlineTop + DEADLINE_LINE / 2 + DEADLINE_SIZE * 0.35 + i * DEADLINE_LINE)}" font-family="${SANS}" font-weight="700" font-size="${DEADLINE_SIZE}" fill="${ink}">${esc(line)}</text>`);
    });
  }

  // The lit waves in their own band, lit from under the text.
  out.push(waveBand(p, f.theme, id, BAND_TOP, BAND_HEIGHT, 480));
  out.push('</svg>');
  return out.join('');
}

// ---- The link-preview picture ----------------------------------------------------------------

const PREVIEW_INSET = 72;
const PREVIEW_BAND_TOP = 430;
const PREVIEW_BAND_HEIGHT = CARD_HEIGHT - PREVIEW_BAND_TOP;
const PREVIEW_TITLE_MAX = CARD_WIDTH * 0.125;
const PREVIEW_TITLE_MIN = CARD_WIDTH * 0.06;
/** Space kept clear above the waves and at the top. */
const PREVIEW_GAP = 32;

/**
 * The preview picture's title (PRD v0.54): as large as fits, centred above the waves. One line
 * while it can stay at least three quarters of the largest size, otherwise two lines; below the
 * smallest size the second line ends in "…".
 */
export function previewTitleLayout(f: CardFields): { size: number; lines: string[]; top: number } {
  const title = f.title.trim() || 'A Venture';
  const width = CARD_WIDTH - PREVIEW_INSET * 2;
  const room = PREVIEW_BAND_TOP - PREVIEW_GAP * 2;
  const largest = (max: number): { size: number; lines: string[] } | null => {
    for (let size = Math.floor(PREVIEW_TITLE_MAX); size >= Math.ceil(PREVIEW_TITLE_MIN); size--) {
      const fit = wrap(title, size, width, max);
      if (fit && fit.length * size * 1.1 <= room) return { size, lines: fit };
    }
    return null;
  };
  const one = largest(1);
  let fit = one && one.size >= PREVIEW_TITLE_MAX * 0.75 ? one : largest(2);
  if (!fit) {
    const size = Math.ceil(PREVIEW_TITLE_MIN);
    const words = title.split(/\s+/);
    const first: string[] = [];
    while (words.length > 1 && textWidth([...first, words[0]].join(' '), size, 'serif') <= width) first.push(words.shift()!);
    fit = { size, lines: [...(first.length ? [first.join(' ')] : []), ellipsize(words.join(' '), size, width)] };
  }
  const top = Math.round((PREVIEW_BAND_TOP - fit.lines.length * fit.size * 1.1) / 2);
  return { ...fit, top };
}

/**
 * The link-preview picture (PRD v0.54, CREW-07): only the title, large, over the lit waves. Small
 * words shrink with the picture in a chat bubble, so the dates and the deadline go in the chat's own
 * line under it instead (`previewLine`). The Plan Board cover keeps the full card.
 */
export function previewCardSvg(f: CardFields, id = 'pv'): string {
  const p = palette(f.theme);
  const storm = f.theme === 'storm';
  const T = previewTitleLayout(f);
  const surface = storm ? p['--surface-100'] : p['--surface-200'];
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" width="${CARD_WIDTH}" height="${CARD_HEIGHT}">`);
  out.push('<defs>');
  out.push(`<filter id="${id}-glow" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="12"/></filter>`);
  out.push(waveDefs(p, id, CARD_WIDTH / 2));
  out.push(`<clipPath id="${id}-band"><rect x="0" y="${PREVIEW_BAND_TOP}" width="${CARD_WIDTH}" height="${PREVIEW_BAND_HEIGHT}"/></clipPath>`);
  out.push('</defs>');
  out.push(`<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${surface}"/>`);
  const tspans = T.lines
    .map((line, i) => `<tspan x="${CARD_WIDTH / 2}" y="${Math.round(T.top + T.size * 0.88 + i * T.size * 1.1)}">${esc(line)}</tspan>`)
    .join('');
  const titleEl = (fill: string) => `<text text-anchor="middle" font-family="${SERIF}" font-weight="300" font-size="${T.size}" fill="${fill}">${tspans}</text>`;
  out.push(`<g filter="url(#${id}-glow)" opacity="${storm ? 0.32 : 0.16}">${titleEl(p['--landscape-sun-core-1'])}</g>`);
  out.push(titleEl(p['--ink']));
  out.push(waveBand(p, f.theme, id, PREVIEW_BAND_TOP, PREVIEW_BAND_HEIGHT, CARD_WIDTH / 2));
  out.push('</svg>');
  return out.join('');
}

/**
 * The waves' darkest aqua (the front wave), offered to chats as the page's theme color so the bar under
 * the preview can match the waves instead of the navy ground (Dot, PRD v0.54). Whether Messages uses it
 * rather than the picture's own main color is unconfirmed until a phone shows it.
 */
export function previewBarColor(theme: CardTheme): string {
  const tokens = WAVE_TOKENS[theme];
  return palette(theme)[tokens[tokens.length - 1]];
}

/** Where the preview's title ends and the waves begin, for the no-touch check. */
export const PREVIEW_LIMITS = { bandTop: PREVIEW_BAND_TOP, gap: PREVIEW_GAP };

/**
 * The chat's line under the preview picture (Dot, PRD v0.54), in the chat's own type, which grows
 * with the reader's text size: "Dot invited you to Blood on the Clocktower. Pick your dates by Sun,
 * Dec 20." It matches the invitation page's "[Planner] invited you to" (Dot chose it). For a fixed
 * or locked date it names the date and ends with the Planner's RSVP by: "Dot invited you to Cabin
 * weekend on Fri, Jan 22. RSVP by Sat, Dec 19." (Dot). With no Planner name it starts "You’re
 * invited to", as the page does.
 */
export function previewLine(f: CardFields): string {
  const title = f.title.trim() || 'a Venture';
  const first = f.planner.trim().split(/\s+/)[0];
  // A fixed or locked date says when, because chats such as Messages hide the description (Dot).
  const when = f.dated ? cardLayout(f).datesLine : null;
  const what = when ? `${title} on ${when}` : title;
  const ask = first ? `${first} invited you to ${what}.` : `You’re invited to ${what}.`;
  if (!f.deadline) return ask;
  const by = cardDate(f.deadline, f.dateOrder);
  return `${ask} ${f.dated ? 'RSVP' : 'Pick your dates'} by ${by}.`;
}

/** The dates in words, for the preview's description: chats such as WhatsApp show it under the line. */
export function previewDates(f: CardFields): string {
  const L = cardLayout(f);
  return L.datesLine ?? L.chips.join(', ');
}

/** What the card says, for screen readers and as the preview's alt text. */
export function cardDescription(f: CardFields): string {
  const L = cardLayout(f);
  const dates = L.datesLine ?? L.chips.join(', ');
  const parts = [f.planner.trim() ? `From ${f.planner.trim().split(/\s+/)[0]}` : '', f.title.trim(), dates, ...L.deadlineLines]
    .filter(Boolean);
  // Sentences that already end in punctuation, such as "Count you in?", take no extra period.
  return parts.reduce((out, part, i) => (i === 0 ? part : `${out}${/[.?!]$/.test(out) ? ' ' : '. '}${part}`), '');
}

/** The card's fields for a Venture, as the Planner will share it (CREW-07). */
export function cardFieldsOf(trip: Trip, planner: string, theme: CardTheme, dateOrder: CardDateOrder): CardFields {
  const chosen = chosenDate(trip);
  const dated = chosen ? { start: chosen.start, end: chosen.end || chosen.start } : null;
  const deadline = dated ? trip.rsvpBy : trip.availability?.optInBy;
  return {
    title: trip.name,
    planner,
    runs: dated ? [] : runsInPlannerOrder(trip.availability),
    dated,
    deadline: deadline && /^\d{4}-\d{2}-\d{2}/.test(deadline) ? deadline.slice(0, 10) : null,
    theme,
    dateOrder,
  };
}
