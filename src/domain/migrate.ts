import { migrateBoard } from './board';
import { nightsBetween, withBudgetTotal } from './budget';
import type { AtlasData, FamilyProfile, Trip } from './types';

/** A stored "trip date" longer than this was almost certainly an availability range (pre-v1.3). */
export const LEGACY_AVAILABILITY_NIGHTS = 28;

/**
 * v1.3 compatibility: separates availability from trip dates without deleting anything.
 * - v1.2 windowStart/windowEnd become the availability window.
 * - Legacy date options longer than 28 nights are marked legacyAvailability, folded into the availability
 *   window, and un-chosen so no costs are projected over the whole range.
 * Idempotent; does not touch updatedAt (so it never causes a sync conflict).
 */
export function migrateTrip(t: Trip): Trip {
  if (t.availability) return t;
  const long = t.dateOptions.filter((d) => !d.fixedDates && (nightsBetween(d.start, d.end) ?? 0) > LEGACY_AVAILABILITY_NIGHTS);
  let earliest = t.windowStart || '';
  let latest = t.windowEnd || '';
  for (const d of long) {
    if (!earliest || d.start < earliest) earliest = d.start;
    if (!latest || d.end > latest) latest = d.end;
  }
  if (!earliest || !latest) return t;
  const longIds = new Set(long.map((d) => d.id));
  return {
    ...t,
    availability: { earliestDeparture: earliest, latestReturn: latest, preferredRanges: [], excludedRanges: [] },
    constraints: t.constraints ?? { departureAirport: '', minNights: null, preferredNights: null, maxNights: null },
    dateOptions: t.dateOptions.map((d) => (longIds.has(d.id) ? { ...d, legacyAvailability: true } : d)),
    chosenDateId: t.chosenDateId && longIds.has(t.chosenDateId) ? null : t.chosenDateId,
  };
}

/**
 * Children's details are no longer collected: drop the old "Children's ages" value and the
 * answer to the removed "What will make it great for the kids?" question from saved Ventures,
 * so they stop being stored or synced. Counts of adults and children are kept.
 * Idempotent; does not touch updatedAt (so it never causes a sync conflict).
 */
export function dropChildDetails(t: Trip): Trip {
  const travelers = t.travelers as Trip['travelers'] & { childAges?: unknown };
  const hasAges = 'childAges' in travelers;
  const hasKids = Object.prototype.hasOwnProperty.call(t.answers ?? {}, 'kids');
  if (!hasAges && !hasKids) return t;
  const { childAges: _ages, ...keptTravelers } = travelers;
  const { kids: _kids, ...keptAnswers } = t.answers ?? {};
  return { ...t, travelers: keptTravelers, answers: keptAnswers };
}

/**
 * A new Venture starts with one adult (LAUNCH-04, PRD v0.69). Every profile used to be saved with
 * 2 adults and 2 children, whether or not anyone chose them, so that exact pair becomes 1 and 0.
 * Any other counts were typed in and stay. The mark makes this happen once, so 2 and 2 can be
 * chosen again. Saved Ventures keep their counts. Does not touch updatedAt.
 */
export function oneAdultDefault(p: FamilyProfile): FamilyProfile {
  if (p.startsAtOneAdult) return p;
  const untouched = p.defaultAdults === 2 && p.defaultChildren === 2;
  return { ...p, ...(untouched ? { defaultAdults: 1, defaultChildren: 0 } : {}), startsAtOneAdult: true };
}

export function migrateData(d: AtlasData): AtlasData {
  return { ...d, profile: oneAdultDefault(d.profile), trips: d.trips.map((t) => withBudgetTotal(migrateBoard(dropChildDetails(migrateTrip(t))))) };
}
