import { cardDate, crossesYear, rangeText } from './dates';
import type { CardFields } from './fields';
import { ellipsize, textWidth, wrap } from './typography';
import { setDateText } from './words';

export const CARD_WIDTH = 1200;
/** The group-chat picture's height, the shape chat apps show whole. */
export const CARD_HEIGHT = 628;

/**
 * Where the slide is used. **board**: the Plan Board's cover, with its dates and deadline.
 * **invite**: the invitation page, whose own words carry the deadline. **chat**: the link preview,
 * with the title and the dates (Dot, PRD v0.73); the chat's own line under it has the deadline.
 */
export type SlideUse = 'board' | 'invite' | 'chat';

/** Nothing with words goes outside these, inside the mount's edges. */
export const TEXT_LEFT = 100;
export const TEXT_WIDTH = CARD_WIDTH - TEXT_LEFT * 2;
export const TITLE_TRACKING = 0.02;
export const DATES_MAX = 58;
const DATES_MIN = 40;
export const DEADLINE_SIZE = 42;
/** The lock before locked dates, and the clear space after it, in ems of the dates. */
export const LOCK_EM = 0.95;
export const LOCK_GAP_EM = 0.35;

interface Frame {
  height: number;
  /** How far the mount stands in from the drawing's sides. */
  mountX: number;
  titleTop: number;
  /** The largest type for a title on one line, and for each line of a title on two. */
  titleMax: number;
  twoLineMax: number;
  titleMin: number;
  titleWidth: number;
  windowBottom: number;
  windowLeft: number;
  /** The dates' room, between the name and the arrow where they share a row. */
  footWidth: number;
  datesMax: number;
}
/**
 * The picture is most of the slide (Dot's picture, December 26, 2026). Its sides and foot never move;
 * its top sits right under the title, so only a second line of title takes a little of its height.
 */
const FRAMES: Record<SlideUse, Frame> = {
  board: { height: 780, mountX: 20, titleTop: 86, titleMax: 108, twoLineMax: 68, titleMin: 62, titleWidth: TEXT_WIDTH, windowBottom: 564, windowLeft: 150, footWidth: TEXT_WIDTH, datesMax: DATES_MAX },
  invite: { height: 700, mountX: 20, titleTop: 86, titleMax: 108, twoLineMax: 68, titleMin: 62, titleWidth: TEXT_WIDTH, windowBottom: 542, windowLeft: 150, footWidth: 720, datesMax: DATES_MAX },
  chat: { height: CARD_HEIGHT, mountX: 95, titleTop: 80, titleMax: 90, twoLineMax: 64, titleMin: 56, titleWidth: 800, windowBottom: 508, windowLeft: 200, footWidth: 560, datesMax: 46 },
};
const TITLE_GAP = 14;

export interface CardLayout {
  height: number;
  mountX: number;
  titleSize: number;
  titleLines: string[];
  /** Top of the first title line. */
  titleTop: number;
  titleBottom: number;
  window: { x: number; y: number; width: number; height: number };
  /** Open dates: one or two date ranges and maybe **+N more**. */
  chips: string[];
  /** The fixed or locked dates' line. */
  datesLine: string | null;
  /** What the slide's foot reads, in capitals, and its size. */
  foot: { text: string; size: number } | null;
  /** The deadline as the Plan Board's slide shows it. */
  deadlineLine: string | null;
}

const JOIN = ' · ';
const fits = (text: string, size: number, width: number) => textWidth(text, size, 'mono') <= width;

/** At most the Planner's first two ranges, then **+N more**; one and **+N more** when two don't fit. */
function chipsFor(f: CardFields): string[] {
  const texts = f.runs.map((r) => rangeText(r, f.dateOrder));
  if (texts.length <= 1) return texts;
  const row = [...texts.slice(0, 2), ...(texts.length > 2 ? [`+${texts.length - 2} more`] : [])];
  return fits(row.join(JOIN), DATES_MIN, TEXT_WIDTH) ? row : [texts[0], `+${texts.length - 1} more`];
}

/** "Jun 9 – Jun 11": the words right under the slide, on the invitation and in a chat, have the weekdays. */
const withoutWeekdays = (text: string) => text.replace(/\b(Sun|Mon|Tue|Wed|Thu|Fri|Sat), /g, '');

/** Two lines of near equal length, so a long title never leaves one short word on its own. */
function balanced(lines: string[], size: number): string[] {
  const words = lines.join(' ').split(' ');
  const longest = (pair: string[]) => Math.max(...pair.map((line) => textWidth(line, size, 'title', TITLE_TRACKING)));
  return words.slice(1)
    .map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
    .reduce((best, pair) => (longest(pair) < longest(best) ? pair : best), lines);
}

function titleFor(title: string, frame: Frame): { size: number; lines: string[] } {
  const width = frame.titleWidth;
  const largest = (max: number) => {
    for (let size = max === 1 ? frame.titleMax : frame.twoLineMax; size >= frame.titleMin; size--) {
      const lines = wrap(title, size, width, max, TITLE_TRACKING);
      if (lines) return { size, lines };
    }
    return null;
  };
  const one = largest(1);
  const two = largest(2);
  if (one && (!two || one.size >= two.size)) return one;
  if (two) return { size: two.size, lines: balanced(two.lines, two.size) };
  // Even at the smallest size it doesn't fit: fill the first line, then end the second one with "…".
  const size = frame.titleMin;
  const words = title.split(/\s+/);
  const first: string[] = [];
  while (words.length > 1 && textWidth([...first, words[0]].join(' '), size, 'title', TITLE_TRACKING) <= width) first.push(words.shift()!);
  return { size, lines: [...(first.length ? [first.join(' ')] : []), ellipsize(words.join(' '), size, width, 'title', TITLE_TRACKING)] };
}

export function cardLayout(f: CardFields, use: SlideUse = 'board'): CardLayout {
  const frame = FRAMES[use];
  const title = titleFor(f.title.trim() || 'A Venture', frame);
  const blockHeight = title.lines.length * title.size;
  const titleTop = frame.titleTop;
  const windowTop = titleTop + blockHeight + TITLE_GAP;
  const chips = f.dated ? [] : chipsFor(f);
  const datesLine = f.dated ? rangeText(f.dated, f.dateOrder, crossesYear(f.dated)) : null;
  const dates = datesLine ?? chips.join(JOIN);
  const text = (use === 'board' ? dates : withoutWeekdays(dates)).toUpperCase();
  const lock = f.locked ? LOCK_EM + LOCK_GAP_EM : 0;
  const size = text ? Math.min(frame.datesMax, Math.floor(frame.footWidth / (textWidth(text, 1, 'mono') + lock))) : frame.datesMax;
  return {
    height: frame.height,
    mountX: frame.mountX,
    titleSize: title.size,
    titleLines: title.lines,
    titleTop,
    titleBottom: titleTop + blockHeight,
    window: { x: frame.windowLeft, y: windowTop, width: CARD_WIDTH - frame.windowLeft * 2, height: frame.windowBottom - windowTop },
    chips,
    datesLine,
    foot: text ? { text, size } : null,
    deadlineLine: f.deadline ? `${f.dated ? 'RSVP by' : 'Pick your dates by'} ${cardDate(f.deadline, f.dateOrder)}` : null,
  };
}

/** The words after the dates, for a description of the card. */
export function deadlineWords(f: CardFields): string[] {
  const line = cardLayout(f).deadlineLine;
  return [...(f.dated && f.locked ? [setDateText(f.dated)] : []), ...(line ? [line] : [])];
}
