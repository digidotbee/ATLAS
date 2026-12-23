import { cardDate, crossesYear, rangeText, type CardFields } from './fields';
import { setDateText } from './words';
import { textWidth, ellipsize, wrap } from './typography';

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 628;

export const INSET = 64;
const TEXT_WIDTH = CARD_WIDTH - INSET * 2;
export const TITLE_TOP = 120;
/** The waves' band (design system §9): 170 high from y 458. */
export const BAND_TOP = 458;
export const BAND_HEIGHT = 170;
/** Nothing with text goes below this: clear space above the highest crest. */
const TEXT_FLOOR = 430;
const TITLE_MAX = CARD_WIDTH * 0.088;
const TITLE_MIN = CARD_WIDTH * 0.043;
export const CHIP_SIZE = CARD_WIDTH * 0.033;
export const LOCKED_SIZE = CARD_WIDTH * 0.038;
/** The lock before locked dates, and the clear space after it. */
export const LOCK_SIZE = 44;
export const LOCK_GAP = 14;
export const CHIP_HEIGHT = Math.round(CHIP_SIZE * 1.6);
export const CHIP_PAD = 22;
export const CHIP_GAP = 16;
export const DEADLINE_SIZE = 34;
export const DEADLINE_LINE = 46;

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

export function chipWidth(text: string): number {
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
  const deadlineLines = f.dated && f.locked
    ? [setDateText(f.dated), ...(f.deadline ? [`RSVP by ${cardDate(f.deadline, f.dateOrder)}`] : [])]
    : f.dated ? ['Count you in?', ...(f.deadline ? [`Respond by: ${cardDate(f.deadline, f.dateOrder)}`] : [])]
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

// ---- The link-preview picture ----------------------------------------------------------------

const PREVIEW_INSET = 72;
export const PREVIEW_BAND_TOP = 430;
export const PREVIEW_BAND_HEIGHT = CARD_HEIGHT - PREVIEW_BAND_TOP;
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

/** Where the preview's title ends and the waves begin, for the no-touch check. */
export const PREVIEW_LIMITS = { bandTop: PREVIEW_BAND_TOP, gap: PREVIEW_GAP };
