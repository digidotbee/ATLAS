/**
 * Planner nudges (CREW-12): in the two days before **Pick your dates by** or **RSVP by**, the board
 * says who has answered and offers a reminder to send. ifcancan sends nothing itself (D4).
 */
import type { CrewMember } from '../cloud/crew';
import { chosenDate } from './budget';
import { isLockedDate } from './dateChange';
import { shortDate } from './share';
import { instantOf, ventureTimeZone, wallTimeAt } from './timeZone';
import type { Trip } from './types';

export interface Nudge {
  /** The deadline it's about: a new one brings the card back after **Not now**. */
  key: string;
  title: string;
  deadline: string;
  messages: string[];
}

/** "Sam", "Sam and Priya", "Sam, Priya and Kai", then "Sam, Priya and 3 others". */
export function nameList(names: string[]): string {
  if (names.length < 2) return names[0] ?? '';
  const shown = names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} others`] : names;
  return `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`;
}

/** "Friday is the last day to RSVP.", or today or tomorrow. */
function lastDay(wall: string, days: number, what: string, locale?: string): string {
  const when = days <= 0 ? 'Today' : days === 1 ? 'Tomorrow'
    : new Date(`${wall.slice(0, 10)}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'long', timeZone: 'UTC' });
  return `${when} is the last day to ${what}.`;
}

export function nudgeFor(trip: Trip, members: CrewMember[], now = Date.now(), locale?: string): Nudge | null {
  if (!trip.groupToken || trip.cancelledAt) return null;
  const dated = !!chosenDate(trip);
  const wall = dated ? trip.rsvpBy : trip.availability?.optInBy;
  if (!wall?.includes('T')) return null;
  const zone = ventureTimeZone(trip);
  const instant = instantOf(wall, zone);
  if (instant === null || instant <= now) return null;
  // Whole days, so it's there from the morning **Check in with your Crew** comes up in their calendar.
  const today = wallTimeAt(now, zone).slice(0, 10);
  const days = Math.round((Date.parse(wall.slice(0, 10)) - Date.parse(today)) / 86_400_000);
  if (days > 2) return null;
  const by = shortDate(wall, locale);
  const key = `${dated ? 'rsvp' : 'dates'}:${wall}`;
  if (!dated) {
    const n = members.filter((m) => m.answered && !m.outdated).length;
    return {
      key, title: n ? `${n} ${n === 1 ? 'has' : 'have'} answered` : 'No one has answered yet',
      deadline: lastDay(wall, days, 'pick dates', locale),
      messages: [
        `Have you picked your dates for ${trip.name}? You have until ${by}.`,
        `Last call for ${trip.name}. Pick your dates by ${by}.`,
      ],
    };
  }
  const pending = members.filter((m) => !m.rsvp);
  // Everyone who offered days has confirmed, so there's nobody to chase.
  if (isLockedDate(trip) && !pending.length) return null;
  const n = members.filter((m) => m.rsvp).length;
  return {
    key,
    title: pending.length ? `${nameList(pending.map((m) => m.name))} ${pending.length === 1 ? 'hasn’t' : 'haven’t'} confirmed`
      : n ? `${n} ${n === 1 ? 'has' : 'have'} answered` : 'No one has answered yet',
    deadline: lastDay(wall, days, 'RSVP', locale),
    messages: [`Can you make ${trip.name}? RSVP by ${by}.`, `Last call for ${trip.name}. RSVP by ${by}.`],
  };
}
