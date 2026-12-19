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

export interface RsvpByChoice {
  /** The date the field offers first: seven days from today, kept within the latest allowed. */
  suggested: string;
  /** The latest date allowed: three days before the Venture starts. */
  latest: string;
  /** Today, in the Venture time zone. */
  today: string;
  /** True when the Venture starts too soon for a day to pick: the deadline is the start itself. */
  atStart: boolean;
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
  return { today, latest, atStart, suggested: atStart ? dated.start : week < latest ? week : latest };
}

/**
 * The saved **RSVP by** for a picked date, as a wall time in the Venture time zone: the end of that
 * day, or the Venture's start when it starts too soon to pick one (Claude's reading of "the
 * deadline is the start"). Null when the date is outside what CREW-08 allows.
 */
export function rsvpByFor(trip: Trip, day: string, now = Date.now()): string | null {
  const choice = rsvpByChoice(trip, now);
  const dated = datedSchedule(trip);
  if (!choice || !dated) return null;
  if (choice.atStart) return `${dated.start}T${dated.startTime || '00:00'}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < choice.today || day > choice.latest) return null;
  return `${day}T23:59`;
}

/** Whether a saved **RSVP by** is still a valid deadline (not passed, and not after the start). */
export function rsvpBySettled(trip: Trip, now = Date.now()): boolean {
  if (!trip.rsvpBy) return false;
  const dated = datedSchedule(trip);
  const zone = ventureTimeZone(trip);
  const deadline = instantOf(trip.rsvpBy, zone);
  const start = dated ? instantOf(`${dated.start}T${dated.startTime || '00:00'}`, zone) : null;
  return deadline !== null && start !== null && deadline > now && deadline <= start;
}

/**
 * The short message the share menu and **Copy invite** send, without the link (LAUNCH-06, PRD
 * v0.51): the card beside the link carries the dates and the deadline. A title that already ends
 * in punctuation is followed by the question as its own sentence.
 */
export function shareMessage(trip: Trip): string {
  const ask = datedSchedule(trip) ? 'count you in?' : 'which dates work for you?';
  const title = trip.name.trim();
  return /[.!?:]$/.test(title) ? `${title} ${ask[0].toUpperCase()}${ask.slice(1)}` : `${title}: ${ask}`;
}

/** The email's message, without the link: mail shows no card, so it keeps the dates and deadline. */
export function inviteMessage(trip: Trip, locale?: string): string {
  const dated = datedSchedule(trip);
  if (dated) {
    const dates = dated.end && dated.end !== dated.start
      ? `${shortDate(dated.start, locale)} – ${shortDate(dated.end, locale)}`
      : shortDate(dated.start, locale);
    const by = trip.rsvpBy ? ` by ${shortDate(trip.rsvpBy, locale)}` : '';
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
