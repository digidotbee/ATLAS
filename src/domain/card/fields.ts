import { chosenDate } from '../budget';
import type { Availability, DateRange, Trip } from '../types';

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
  /** The dates were chosen with **Lock this date**, so the card shows a lock and says they're set (DATE-03). */
  locked?: boolean;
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

export function rangeText(range: { start: string; end: string }, order: CardDateOrder, withYear = false): string {
  return range.start === range.end
    ? cardDate(range.start, order, withYear)
    : `${cardDate(range.start, order, withYear)} – ${cardDate(range.end, order, withYear)}`;
}

export function crossesYear(range: { start: string; end: string }): boolean {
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
    ...(dated && trip.availability ? { locked: true } : {}),
    deadline: deadline && /^\d{4}-\d{2}-\d{2}/.test(deadline) ? deadline.slice(0, 10) : null,
    theme,
    dateOrder,
  };
}
