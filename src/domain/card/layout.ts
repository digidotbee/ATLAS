import { cardDate, crossesYear, rangeText } from './dates';
import type { CardFields } from './fields';
import { ellipsize, textWidth } from './typography';
import { setDateText } from './words';

export const CARD_WIDTH = 1200;
/** The group-chat picture's height: tall enough for the whole slide (Dot, December 28, 2026). */
export const CARD_HEIGHT = 960;
/** The slide's width in the group-chat picture, which leaves the app's ground showing at its sides. */
export const CHAT_SLIDE_WIDTH = 1050;

/** How far the slide is turned, in degrees, as if set down by hand. */
export const TILT = -1.2;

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
  /** The largest and smallest type for the title's one line, and that line's width. */
  titleMax: number;
  titleMin: number;
  titleWidth: number;
  windowBottom: number;
  windowLeft: number;
  /** The dates' room, between the name and the arrow where they share a row. */
  footWidth: number;
  datesMax: number;
}
/**
 * A real 35 mm slide's proportions: a 3:2 window with wide margins for the words and marks (Dot,
 * December 28, 2026). The window sits right under the title's one line and never moves; a long title shrinks, then ends in "…" (Dot, December 26, 2026).
 */
const SLIDE = { mountX: 20, titleTop: 90, titleMax: 128, titleMin: 70, titleWidth: TEXT_WIDTH, windowBottom: 832, windowLeft: 150, datesMax: DATES_MAX };
const INVITE: Frame = { ...SLIDE, height: 990, footWidth: 720 };
const FRAMES: Record<SlideUse, Frame> = {
  board: { ...SLIDE, height: 1048, footWidth: TEXT_WIDTH },
  invite: INVITE,
  // The chat's picture is the invitation's slide, whole, set on a ground of its own (`CHAT_SLIDE_WIDTH`).
  chat: INVITE,
};
const TITLE_GAP = 14;

export interface CardLayout {
  height: number;
  mountX: number;
  titleSize: number;
  /** The title as drawn: whole, or ending in "…". */
  title: string;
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

/** One line, always: as many whole words as fit at the smallest size, then the largest type that holds them. */
function titleFor(title: string, frame: Frame): { size: number; text: string } {
  const width = frame.titleWidth;
  const text = ellipsize(title, frame.titleMin, width, 'title', TITLE_TRACKING);
  let size = frame.titleMax;
  while (size > frame.titleMin && textWidth(text, size, 'title', TITLE_TRACKING) > width) size--;
  return { size, text };
}

export function cardLayout(f: CardFields, use: SlideUse = 'board'): CardLayout {
  const frame = FRAMES[use];
  const title = titleFor(f.title.trim() || 'A Venture', frame);
  // A smaller title keeps to the middle of the line, so the window never moves.
  const titleTop = frame.titleTop + Math.round((frame.titleMax - title.size) / 2);
  const windowTop = frame.titleTop + frame.titleMax + TITLE_GAP;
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
    title: title.text,
    titleTop,
    titleBottom: titleTop + title.size,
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

/** Where the window sits over a slide on a page, as CSS for something placed in it, inside its dark frame. */
export function windowPlace(use: SlideUse) {
  const { height, window: w } = cardLayout({ title: '', planner: '', runs: [], dated: null, deadline: null, dateOrder: 'month_first' }, use);
  const line = 4.5;
  const part = (n: number, of: number) => `${((n / of) * 100).toFixed(3)}%`;
  const [width, tall] = [w.width - line * 2, w.height - line * 2];
  return {
    rotate: `${TILT}deg`,
    box: {
      left: part(w.x + line, CARD_WIDTH), top: part(w.y + line, height), width: part(width, CARD_WIDTH), height: part(tall, height),
      borderRadius: `${part(12, width)} / ${part(12, tall)}`,
    },
  };
}
