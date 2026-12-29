import { chosenDate } from '../budget';
import type { Availability, DateRange, Trip } from '../types';
import { dayParts, type CardDateOrder } from './dates';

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
  dateOrder: CardDateOrder;
  /** The Venture was cancelled: a stamp takes the place of the dates and deadline, and there's no photo (CREW-13). */
  cancelled?: boolean;
  /** The Venture's photo for the window, as an address; empty while it loads. Without one, the window shows the waves. */
  photo?: string;
}

// ---- The proposed runs, in the Planner's order -------------------------------------------

function addDay(day: string, n: number): string {
  const { y, m, d } = dayParts(day);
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
export function cardFieldsOf(trip: Trip, planner: string, dateOrder: CardDateOrder, photo?: string): CardFields {
  if (trip.cancelledAt) return { title: trip.name, planner, runs: [], dated: null, deadline: null, dateOrder, cancelled: true };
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
    dateOrder,
    ...(photo === undefined ? {} : { photo }),
  };
}
