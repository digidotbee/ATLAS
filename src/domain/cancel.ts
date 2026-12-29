import { boardEntries, entryWhen } from './board';
import { chosenDate } from './budget';
import type { CrewPlanItem } from '../cloud/crew';
import type { Candidate, Trip } from './types';

/** What the Planner marked **Booked**, which only they can cancel with whoever took the booking (CREW-13). */
export const bookings = (trip: Trip): Candidate[] => trip.candidates.filter((c) => c.status === 'selected' && c.booked);

/** Whether **Cancel Venture** is offered: it has a link its Crew may hold, and it isn't over (CREW-13). */
export function canCancel(trip: Trip, today: string): boolean {
  const date = chosenDate(trip);
  return !!trip.groupToken && !trip.cancelledAt && !(date && (date.end || date.start) < today);
}

/** A cancelled Venture (D22), its Crew still to be told. The card stops showing its photo (`cardFieldsOf`). */
export function withCancel(trip: Trip, at = new Date().toISOString()): Trip {
  return trip.cancelledAt ? trip : {
    ...trip, cancelledAt: at, unsharedChange: { kind: 'cancelled' },
  };
}

/** The two messages the Planner picks from in **Let your Crew know**. */
export const cancelMessages = (trip: Trip): [string, string] =>
  [`Sorry, ${trip.name} is cancelled.`, `${trip.name} is cancelled. Let’s find another time.`];

/** The plan as it stood, for the Planner to read back. */
export function planAsItStood(trip: Trip): (CrewPlanItem & { booked?: boolean })[] {
  return boardEntries(trip).flatMap((e) => {
    const when = entryWhen(e);
    return e.chosen ? [{ day: e.day, name: e.chosen.name, ...(when?.includes(':') ? { time: when } : when ? { part: when } : {}), ...(e.chosen.booked ? { booked: true } : {}) }] : [];
  });
}
