/**
 * M4: **Change the date** (D7, DATE-03) and **Let your Crew know** after new dates (PRD *Changing a
 * locked date*; Dot, December 23, 2026).
 *
 * A fixed or locked date changes in one panel with a new **RSVP by**; saving sends every RSVP back
 * to pending (the database does it in the same save). Then the Planner shares the new date, or it
 * waits on the Plan Board as **Not shared yet**. New proposed dates get the same share step. Unlike
 * the first invitation, which sends the link alone (PRD v0.54), these shares carry a short message
 * with the link, so the chat says what changed (Dot, December 23).
 */
import { chosenDate, nightsBetween } from './budget';
import { blankDateOption } from './factory';
import { endsNextDay } from './newTrip';
import { instantOf, ventureTimeZone } from './timeZone';
import { lastRsvpTime, rsvpByChoice, rsvpBySettled, shortDate } from './share';
import type { DateOption, Trip } from './types';

/** When a fixed or locked Venture happens: its days and, if set, its clock times. */
export interface Schedule {
  start: string;
  end: string;
  startTime?: string;
  endTime?: string;
}

/** The Venture's fixed or locked schedule, or null when its dates are still open. */
export function scheduleOf(trip: Trip): Schedule | null {
  const chosen = chosenDate(trip);
  if (!chosen) return null;
  return { start: chosen.start, end: chosen.end || chosen.start, startTime: chosen.startTime || undefined, endTime: chosen.endTime || undefined };
}

/** Same days and the same clock times: saving it changes nothing and resets nobody. */
export function sameSchedule(a: Schedule, b: Schedule): boolean {
  return a.start === b.start && (a.end || a.start) === (b.end || b.start)
    && (a.startTime ?? '') === (b.startTime ?? '') && (a.endTime ?? '') === (b.endTime ?? '');
}

/** What's wrong with a new schedule, or null when it can be saved (Edit Venture's rules). */
export function scheduleError(next: Schedule, multi: boolean): string | null {
  if (!next.start || nightsBetween(next.start, next.end) === null) return multi ? 'Pick the first and last day.' : 'Pick the new date.';
  if (multi && endsNextDay(next)) return 'Choose a later end date or switch to a single evening.';
  return null;
}

/**
 * Whether the Planner can still change the date: a fixed or locked date, until the Venture starts
 * (D7). Dates locked from the retired travel tools' windows keep their own Unlock path.
 */
export function canChangeDate(trip: Trip, now = Date.now()): boolean {
  const chosen = chosenDate(trip);
  if (!chosen || chosen.fromWindowId) return false;
  const start = instantOf(`${chosen.start}T${chosen.startTime || '00:00'}`, ventureTimeZone(trip));
  return start !== null && now < start;
}

/**
 * Whether **Let back in** still helps (CREW-08): until the start, or through the first day when the
 * date has no start time, as the server's last chance to RSVP does.
 */
export function canLetBackIn(trip: Trip, now = Date.now()): boolean {
  const chosen = chosenDate(trip);
  const last = chosen ? instantOf(`${chosen.start}T${chosen.startTime || '23:59'}`, ventureTimeZone(trip)) : null;
  return last !== null && now < last;
}

/**
 * Whether **Change the RSVP date** is offered (CREW-08): an account's Venture with a date and an
 * **RSVP by**, until its last chance to RSVP. Before the first invitation, **Invite your Crew** asks
 * for the date instead. Too close to the start to pick a day, the start is the only later deadline.
 */
export function canChangeRsvpBy(trip: Trip, now = Date.now()): boolean {
  if (!trip.groupToken || !trip.rsvpBy || trip.cancelledAt || !canLetBackIn(trip, now)) return false;
  const { start, startTime } = chosenDate(trip)!;
  return !rsvpByChoice(trip, now)!.atStart || trip.rsvpBy !== lastRsvpTime(start, startTime);
}

/**
 * The Venture with a new **RSVP by** and the same date, so no answer resets. The Crew is told with
 * **Let your Crew know**, unless other news is already waiting: its message carries the deadline.
 */
export function withRsvpBy(trip: Trip, rsvpBy: string, invited: boolean): Trip {
  return { ...trip, rsvpBy, unsharedChange: trip.unsharedChange ?? (invited ? { kind: 'rsvp' } : undefined) };
}

/** The Venture with its fixed or locked date moved to `next`. */
export function withSchedule(trip: Trip, next: Schedule): Trip {
  const chosen = chosenDate(trip);
  if (!chosen) return trip;
  return {
    ...trip,
    dateOptions: trip.dateOptions.map((d) => d.id === chosen.id
      ? { ...d, start: next.start, end: next.end || next.start, startTime: next.startTime || undefined, endTime: next.endTime || undefined, fixedDates: true }
      : d),
  };
}

/**
 * **Lock this date** (DATE-03): an open date decision with `next` as its locked date. Its status
 * becomes planning when it saves (`tripToRow`), in the same write as **RSVP by**. The proposal and
 * everyone's answers stay; the lock waits to be shared. `extra` keeps what **Review dates**' own
 * picker collected with the days, such as airfare. When `unanswered`, the date opens like a fixed
 * one (Dot, December 23, 2026): the server decides that again as it saves.
 */
export function withLock(trip: Trip, next: Schedule, rsvpBy: string | undefined, extra: Partial<DateOption> = {}, unanswered = false): Trip {
  const end = next.end || next.start;
  const nights = nightsBetween(next.start, end) ?? 0;
  const option: DateOption = {
    ...blankDateOption(), ...extra,
    label: nights ? `${nights} nights` : 'One day',
    start: next.start, end, startTime: next.startTime || undefined, endTime: next.endTime || undefined, fixedDates: true,
  };
  return {
    ...trip, dateOptions: [...trip.dateOptions, option], chosenDateId: option.id, rsvpBy,
    openAfterLock: (!!trip.availability && unanswered) || undefined,
    // When anyone can still join and the link was never set up, **Invite your Crew** does the sharing.
    unsharedChange: trip.availability && !(unanswered && !trip.maxCrewOptIns) ? { kind: 'locked' } : undefined, dateShared: undefined,
  };
}

/**
 * A date the Planner locked after someone answered, in an account. The chat has the link already, so
 * it's shared with **Share the date**, not **Invite your Crew** (DATE-03). Anyone with the link can RSVP.
 */
export function isLockedDate(trip: Trip): boolean {
  return !!trip.groupToken && !!trip.availability && !trip.openAfterLock && chosenDate(trip) !== null;
}

/**
 * Whether **Share the date** or **Let your Crew know** is waiting. A locked date whose **RSVP by**
 * has passed needs a new deadline first, which the share panel asks for.
 */
export function awaitsShare(trip: Trip): boolean {
  return !!trip.groupToken && !!trip.unsharedChange && (trip.unsharedChange.kind !== 'locked' || rsvpBySettled(trip));
}

/** After any share the Crew has the current dates; a locked date then reads **Shared** (DATE-03). */
export function withShared(trip: Trip): Trip {
  return { ...trip, unsharedChange: undefined, ...(isLockedDate(trip) && !trip.cancelledAt ? { dateShared: true } : {}) };
}

/**
 * Whether the Crew may already have this Venture's link: it was shared from this account (sharing
 * saves the card's theme) or someone has joined. Only then does a change need sharing.
 */
export function crewMayHaveLink(trip: Trip, crew: number): boolean {
  return !!trip.groupToken && (!!trip.cardTheme || crew > 0);
}

/** "Fri, Jan 22 – Sun, Jan 24", or one day, with its start time when it has one. */
export function scheduleText(s: Schedule, locale?: string): string {
  const time = s.startTime
    ? `, ${new Date(`2000-01-01T${s.startTime}:00Z`).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })}`
    : '';
  const first = `${shortDate(s.start, locale)}${time}`;
  return s.end && s.end !== s.start ? `${first} – ${shortDate(s.end, locale)}` : first;
}

/**
 * The short message shared with the link after a change (Dot, December 23): "Cabin weekend has a
 * new date: Fri, Jan 22 – Sun, Jan 24. Count you in? Respond by Wed, Dec 30." for a fixed or locked
 * date, and "Cabin weekend has new dates to choose from. Pick the ones that work for you by Wed,
 * Dec 30." for proposed dates, and "The RSVP date for Cabin weekend is now Wed, Dec 30. Count you
 * in?" for a new **RSVP by** alone (Claude's wording).
 */
export function changeMessage(trip: Trip, kind: 'date' | 'proposed' | 'rsvp', locale?: string): string {
  if (kind === 'date') {
    const s = scheduleOf(trip);
    const by = trip.rsvpBy ? ` Respond by ${shortDate(trip.rsvpBy, locale)}.` : '';
    return s ? `${trip.name} has a new date: ${scheduleText(s, locale)}. Count you in?${by}` : `${trip.name} has a new date.`;
  }
  if (kind === 'rsvp') return `The RSVP date for ${trip.name} is now ${shortDate(trip.rsvpBy!, locale)}. Count you in?`;
  const optInBy = trip.availability?.optInBy;
  const by = optInBy && /^\d{4}-\d{2}-\d{2}/.test(optInBy) ? ` by ${shortDate(optInBy, locale)}` : '';
  return `${trip.name} has new dates to choose from. Pick the ones that work for you${by}.`;
}
