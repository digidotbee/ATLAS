import { boardEntries, type BoardEntry } from './board';
import { chosenDate } from './budget';
import { buildItinerary } from './itinerary';
import type { Trip } from './types';

const MAX_DAYS = 92;

/** Derive the board once, retaining whole-Venture items and entries outside a shortened trip. */
export function boardSchedule(trip: Trip, extraDays = 0) {
  const entries = boardEntries(trip);
  const itinerary = buildItinerary(trip);
  const fixed = chosenDate(trip);
  const preferred = trip.availability?.lengthNights ?? (/^1\s*day$/i.test(trip.availability?.idealDuration?.trim() ?? '') ? 0 : trip.constraints?.preferredNights);
  const relativeDays = Math.max(1, (preferred ?? 0) + 1,
    ...entries.map(d => (d.day ?? -1) + 1), ...Object.keys(trip.dayNotes).map(key => Number(key) + 1).filter(Number.isSafeInteger));
  const dayCount = itinerary?.days.length ?? Math.min(MAX_DAYS, Math.max(relativeDays, extraDays));
  const oneDay = dayCount === 1 && extraDays === 0 && (!!fixed || preferred === 0);
  const sections = new Map<number | null, BoardEntry[]>();
  const overflow: BoardEntry[] = [];
  for (const item of entries) {
    if (item.day !== null && item.day >= dayCount) {
      overflow.push(item);
      continue;
    }
    const items = sections.get(item.day) ?? [];
    items.push(item);
    sections.set(item.day, items);
  }
  return {
    itinerary, fixed, dayCount, oneDay, overflow, sections,
    empty: !entries.length,
    canAddDay: !fixed && !oneDay && dayCount < MAX_DAYS,
    showWhole: sections.has(null) || (!oneDay && (dayCount > 1 || !fixed)),
  };
}
