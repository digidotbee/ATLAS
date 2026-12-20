/**
 * Plain-date helpers shared by every calendar (the shared month grid, December 2026). Days are
 * `YYYY-MM-DD` strings and months are `YYYY-MM`; all arithmetic is in UTC so a day never shifts
 * with the device's time zone.
 */

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export const isIsoDay = (value: string): boolean => ISO_DAY.test(value);

/** `YYYY-MM-DD` for a year, a zero-based month and a day of the month. */
export function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** The day `n` days after (or before) `iso`. */
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The `YYYY-MM` month a day falls in. */
export const monthOfDay = (iso: string): string => iso.slice(0, 7);

/** The month `n` months after `month`. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** `count` months in a row, starting with `first`. */
export function monthsFrom(first: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(first, i));
}

/** How many months from `first` through `last`, counting both (0 when `last` is earlier). */
export function monthSpan(first: string, last: string): number {
  const [fy, fm] = first.split('-').map(Number);
  const [ly, lm] = last.split('-').map(Number);
  return Math.max(0, (ly - fy) * 12 + (lm - fm) + 1);
}

/**
 * One month as Sunday-first weeks: each week holds seven cells, `null` before the first and after
 * the last day. With `onlyWeeksWith`, only the weeks holding one of those days remain.
 */
export function monthWeeks(month: string, onlyWeeksWith?: ReadonlySet<string>): (string | null)[][] {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...new Array<string | null>(first).fill(null),
    ...Array.from({ length: last }, (_, i) => isoDate(y, m - 1, i + 1)),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return onlyWeeksWith ? weeks.filter((w) => w.some((d) => d !== null && onlyWeeksWith.has(d))) : weeks;
}

/** Short weekday names, Sunday first, in the reader's language. */
export function weekdayNames(): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(2023, 0, i + 1)).toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' }),
  );
}

/** "Saturday, June 19, 2027". */
export function longDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** "June 19, 2027". */
export function dateWithYear(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** "June 2027". */
export function monthTitle(month: string): string {
  return new Date(`${month}-01T12:00:00Z`).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
}
