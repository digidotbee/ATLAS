/**
 * M3 part 1: what **Invite your Crew** shares (LAUNCH-06) and the fixed-date **RSVP by** it asks
 * for the first time (CREW-08's rule, PRD *Date Lock-In*).
 *
 * Chats show the Venture card beside the link, so the shared message is short: the title and one
 * question (PRD v0.51). Email shows no card, so it keeps the dates and the deadline. Dates are
 * written in the Planner's own locale, as wall dates in the Venture time zone.
 */
import { addDays, chosenDate } from './budget';
import { instantOf, ventureTimeZone, wallTimeAt } from './timeZone';
import type { Trip } from './types';

/** "Fri, Dec 11" for a wall date (YYYY-MM-DD), in `locale`'s order. */
export function shortDate(day: string, locale?: string): string {
  return new Date(`${day.slice(0, 10)}T12:00:00Z`).toLocaleDateString(locale, {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
  });
}

/** The Venture's fixed or locked dates, if it has them. */
export function datedSchedule(trip: Trip): { start: string; end: string; startTime?: string } | null {
  const chosen = chosenDate(trip);
  return chosen ? { start: chosen.start, end: chosen.end || chosen.start, startTime: chosen.startTime } : null;
}

/** A fixed or locked date asks for **RSVP by**; an open date asks for **Opt in by** instead. */
export function needsRsvpBy(trip: Trip): boolean {
  return datedSchedule(trip) !== null;
}

/**
 * The latest clock time a Venture can take RSVPs: its start time or, when it has none, the end of
 * its first day. A date without a time means that whole day, not midnight as it begins.
 */
export function lastRsvpTime(start: string, startTime?: string): string {
  return `${start.slice(0, 10)}T${startTime || '23:59'}`;
}

export interface RsvpByChoice {
  /** The date the field offers first: seven days from today, kept within the latest allowed. */
  suggested: string;
  /** The latest date allowed: three days before the Venture starts. */
  latest: string;
  /** Today, in the Venture time zone. */
  today: string;
  /** True when the Venture starts too soon for a day to pick: the deadline is the start itself. */
  atStart: boolean;
  /** False when the Venture has no start time, so that deadline is the end of its first day. */
  timed: boolean;
}

/**
 * The **RSVP by** choice for a dated Venture, read in its time zone: seven days later by default,
 * never later than three days before the start, and the start itself when that comes sooner.
 */
export function rsvpByChoice(trip: Trip, now = Date.now()): RsvpByChoice | null {
  const dated = datedSchedule(trip);
  if (!dated) return null;
  const today = wallTimeAt(now, ventureTimeZone(trip)).slice(0, 10);
  const latest = addDays(dated.start, -3);
  const atStart = latest < today;
  const week = addDays(today, 7);
  return { today, latest, atStart, timed: !!dated.startTime, suggested: atStart ? dated.start : week < latest ? week : latest };
}

/**
 * The saved **RSVP by** for a picked date, as a wall time in the Venture time zone: the end of that
 * day, or the Venture's start when it starts too soon to pick one (Claude's reading of "the
 * deadline is the start"; without a start time, the end of the first day). Null when the date is outside what CREW-08 allows.
 */
export function rsvpByFor(trip: Trip, day: string, now = Date.now()): string | null {
  const choice = rsvpByChoice(trip, now);
  const dated = datedSchedule(trip);
  if (!choice || !dated) return null;
  if (choice.atStart) return lastRsvpTime(dated.start, dated.startTime);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < choice.today || day > choice.latest) return null;
  return `${day}T23:59`;
}

/** Whether a saved **RSVP by** is still a valid deadline (not passed, and not after the start). */
export function rsvpBySettled(trip: Trip, now = Date.now()): boolean {
  if (!trip.rsvpBy) return false;
  const dated = datedSchedule(trip);
  const zone = ventureTimeZone(trip);
  const deadline = instantOf(trip.rsvpBy, zone);
  const last = dated ? instantOf(lastRsvpTime(dated.start, dated.startTime), zone) : null;
  return deadline !== null && last !== null && deadline > now && deadline <= last;
}

/**
 * Why the link no longer takes RSVPs, or null while it still can: the Venture has started, or
 * **RSVP by** passed before it did. Share is off then, so the panel says why.
 */
export function rsvpClosedReason(trip: Trip, now = Date.now()): string | null {
  const dated = datedSchedule(trip);
  if (!dated || !trip.rsvpBy || rsvpBySettled(trip, now)) return null;
  const zone = ventureTimeZone(trip);
  const last = instantOf(lastRsvpTime(dated.start, dated.startTime), zone);
  if (last !== null && last <= now) return 'This Venture has started, so its link no longer takes answers.';
  const deadline = instantOf(trip.rsvpBy, zone);
  return deadline !== null && deadline <= now ? `RSVP by was ${shortDate(trip.rsvpBy)}, so the link no longer takes answers.` : null;
}

/**
 * The email's message, without the link: mail shows no card, so it keeps the dates and deadline.
 * Chats get only the link (PRD v0.54): the preview shows the title, the dates and the deadline.
 */
export function inviteMessage(trip: Trip, locale?: string): string {
  const dated = datedSchedule(trip);
  if (dated) {
    const dates = dated.end && dated.end !== dated.start
      ? `${shortDate(dated.start, locale)} – ${shortDate(dated.end, locale)}`
      : shortDate(dated.start, locale);
    const by = trip.rsvpBy ? ` by ${shortDate(trip.rsvpBy, locale)}` : '';
    // A date the Crew voted on is set, not proposed (DATE-03), as its card says.
    if (trip.availability) return `The ${dated.end && dated.end !== dated.start ? 'dates are' : 'date is'} set for ${trip.name}: ${dates}.${by ? ` RSVP${by}.` : ''}`;
    return `${trip.name} is on: ${dates}. Count you in? Respond${by}.`;
  }
  const optInBy = trip.availability?.optInBy;
  const by = optInBy && /^\d{4}-\d{2}-\d{2}/.test(optInBy) ? ` by ${shortDate(optInBy, locale)}` : '';
  return `${trip.name}? Pick the dates that work for you${by}.`;
}

/** Month first ("Dec 11") or day first ("11 Dec") in `locale`, saved for the card (CREW-07). */
export function dateOrderOf(locale?: string): 'month_first' | 'day_first' {
  const parts = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' })
    .formatToParts(new Date(Date.UTC(2026, 11, 11)));
  const month = parts.findIndex((p) => p.type === 'month');
  const day = parts.findIndex((p) => p.type === 'day');
  return month < day ? 'month_first' : 'day_first';
}
