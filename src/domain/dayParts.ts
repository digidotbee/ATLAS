/**
 * Time inside a day (BOARD-06; Dot, December 28, 2026): a part of the day, or an exact HH:mm in the
 * Venture's time zone. An exact time falls in the part that holds it, so a day divides both ways.
 */
export const DAY_PARTS = ['morning', 'afternoon', 'evening'] as const;
export type DayPart = (typeof DAY_PARTS)[number];

export const PART_LABELS: Record<DayPart, string> = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' };

const isPart = (when: string): when is DayPart => (DAY_PARTS as readonly string[]).includes(when);
export const isClock = (when: string | null | undefined): when is string => !!when && /^([01]\d|2[0-3]):[0-5]\d$/.test(when);
/** Whether a saved value is one this app writes. */
export const validWhen = (when: unknown): boolean => typeof when === 'string' && (isPart(when) || isClock(when));

/** The part of the day a time falls in: afternoon from noon, evening from 5 PM. */
export function partOf(when: string | null | undefined): DayPart | null {
  if (!when) return null;
  if (isPart(when)) return when;
  if (!isClock(when)) return null;
  return when < '12:00' ? 'morning' : when < '17:00' ? 'afternoon' : 'evening';
}

/**
 * A day's items by part, in order, leaving out empty parts. Exact times lead each part, earliest first.
 * What has no time comes last under `null`.
 */
export function byPart<T>(items: T[], whenOf: (item: T) => string | null | undefined): { part: DayPart | null; items: T[] }[] {
  const clock = (item: T) => (isClock(whenOf(item)) ? whenOf(item)! : '~');
  return [...DAY_PARTS, null]
    .map((part) => ({
      part,
      items: items.filter((i) => partOf(whenOf(i)) === part).sort((a, b) => (clock(a) < clock(b) ? -1 : clock(a) > clock(b) ? 1 : 0)),
    }))
    .filter((group) => group.items.length > 0);
}

/**
 * Whether a day shows its parts under headings. It stays one list, still in order, until the Planner puts
 * something in a part of the day (Dot, December 28, 2026): an exact time or someone's idea doesn't divide it.
 */
export const dividesDay = (planned: (string | null | undefined)[]): boolean => planned.some((when) => !!when && isPart(when));
