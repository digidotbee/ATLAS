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
 * title alone, because small words shrink with the picture in a chat bubble (PRD v0.54).
 */
export type SlideUse = 'board' | 'invite' | 'chat';

/** Nothing with words goes outside these, inside the mount's edges. */
export const TEXT_LEFT = 100;
export const TEXT_WIDTH = CARD_WIDTH - TEXT_LEFT * 2;
export const TITLE_TRACKING = 0.02;
export const DATES_MAX = 58;
const DATES_MIN = 40;
export const DEADLINE_SIZE = 36;
/** The lock before locked dates, and the clear space after it, in ems of the dates. */
export const LOCK_EM = 0.95;
export const LOCK_GAP_EM = 0.35;

interface Frame { height: number; titleTop: number; titleHeight: number; titleMax: number; titleMin: number; windowBottom: number; windowLeft: number }
/** The title's block and the window never move for long content; the title shrinks instead. */
const FRAMES: Record<SlideUse, Frame> = {
  board: { height: 780, titleTop: 92, titleHeight: 146, titleMax: 146, titleMin: 62, windowBottom: 574, windowLeft: 150 },
  invite: { height: 700, titleTop: 92, titleHeight: 146, titleMax: 146, titleMin: 62, windowBottom: 552, windowLeft: 150 },
  chat: { height: CARD_HEIGHT, titleTop: 88, titleHeight: 184, titleMax: 184, titleMin: 92, windowBottom: 506, windowLeft: 150 },
};
const TITLE_GAP = 20;

export interface CardLayout {
  height: number;
  titleSize: number;
  titleLines: string[];
  /** Top of the first title line; the block is centred in its own space. */
  titleTop: number;
  titleBottom: number;
  window: { x: number; y: number; width: number; height: number };
  /** Open dates: one or two date ranges and maybe **+N more**. */
  chips: string[];
  /** The fixed or locked dates' line. */
  datesLine: string | null;
  /** What the slide's foot reads, in capitals, and its size. Null in a chat. */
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

/** "Jun 9 – Jun 11": the invitation's own sentence, right under its slide, has the weekdays. */
const withoutWeekdays = (text: string) => text.replace(/\b(Sun|Mon|Tue|Wed|Thu|Fri|Sat), /g, '');

function titleFor(title: string, frame: Frame): { size: number; lines: string[] } {
  const largest = (max: number) => {
    for (let size = Math.min(frame.titleMax, Math.floor(frame.titleHeight / max)); size >= frame.titleMin; size--) {
      const lines = wrap(title, size, TEXT_WIDTH, max, TITLE_TRACKING);
      if (lines) return { size, lines };
    }
    return null;
  };
  const one = largest(1);
  const two = largest(2);
  if (one && (!two || one.size >= two.size)) return one;
  if (two) return two;
  // Even at the smallest size it doesn't fit: fill the first line, then end the second one with "…".
  const size = frame.titleMin;
  const words = title.split(/\s+/);
  const first: string[] = [];
  while (words.length > 1 && textWidth([...first, words[0]].join(' '), size, 'title', TITLE_TRACKING) <= TEXT_WIDTH) first.push(words.shift()!);
  return { size, lines: [...(first.length ? [first.join(' ')] : []), ellipsize(words.join(' '), size, TEXT_WIDTH, 'title', TITLE_TRACKING)] };
}

export function cardLayout(f: CardFields, use: SlideUse = 'board'): CardLayout {
  const frame = FRAMES[use];
  const title = titleFor(f.title.trim() || 'A Venture', frame);
  const blockHeight = title.lines.length * title.size;
  const titleTop = frame.titleTop + Math.round((frame.titleHeight - blockHeight) / 2);
  const windowTop = frame.titleTop + frame.titleHeight + TITLE_GAP;
  const chips = f.dated ? [] : chipsFor(f);
  const datesLine = f.dated ? rangeText(f.dated, f.dateOrder, crossesYear(f.dated)) : null;
  const dates = datesLine ?? chips.join(JOIN);
  const text = (use === 'invite' ? withoutWeekdays(dates) : dates).toUpperCase();
  const lock = f.locked ? LOCK_EM + LOCK_GAP_EM : 0;
  // On the invitation the dates share their row with the name and the arrow, so they get less width.
  const footWidth = use === 'invite' ? 720 : TEXT_WIDTH;
  const size = text ? Math.min(DATES_MAX, Math.floor(footWidth / (textWidth(text, 1, 'mono') + lock))) : DATES_MAX;
  return {
    height: frame.height,
    titleSize: title.size,
    titleLines: title.lines,
    titleTop,
    titleBottom: titleTop + blockHeight,
    window: { x: frame.windowLeft, y: windowTop, width: CARD_WIDTH - frame.windowLeft * 2, height: frame.windowBottom - windowTop },
    chips,
    datesLine,
    foot: use === 'chat' || !text ? null : { text, size },
    deadlineLine: f.deadline ? `${f.dated ? 'RSVP by' : 'Pick your dates by'} ${cardDate(f.deadline, f.dateOrder)}` : null,
  };
}

/** The words after the dates, for a description of the card. */
export function deadlineWords(f: CardFields): string[] {
  const line = cardLayout(f).deadlineLine;
  return [...(f.dated && f.locked ? [setDateText(f.dated)] : []), ...(line ? [line] : [])];
}
