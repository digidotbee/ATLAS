/**
 * The Crew's availability answer (CREW-06, Dot December 17, 2026): tap the first and last day to
 * select a range of proposed days, tap a selected day to clear just that day, and taps outside the
 * selection start another range or day (a single day is two taps on it). **Available every day**
 * selects every proposed day. Days are plain dates in the Venture time zone.
 */

export interface Run { start: string; end: string }

const addDays = (iso: string, n: number): string => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Every proposed day, in order. */
export function daysOfRuns(runs: Run[]): string[] {
  const out: string[] = [];
  for (const run of runs) for (let d = run.start; d <= run.end; d = addDays(d, 1)) out.push(d);
  return out;
}

export interface Answer { selected: string[]; pending: string | null }

/** One tap on a proposed day. */
export function tapDay(answer: Answer, day: string, proposed: string[]): Answer {
  const selected = new Set(answer.selected);
  if (answer.pending) {
    const [a, b] = answer.pending <= day ? [answer.pending, day] : [day, answer.pending];
    for (const d of proposed) if (d >= a && d <= b) selected.add(d);
    return { selected: [...selected].sort(), pending: null };
  }
  if (selected.has(day)) {
    selected.delete(day);
    return { selected: [...selected].sort(), pending: null };
  }
  return { selected: answer.selected, pending: day };
}

/** The Sunday-first weeks, by month, that hold at least one proposed day. */
export function weeksToShow(proposed: string[]): { month: string; weeks: (string | null)[][] }[] {
  const months = [...new Set(proposed.map((d) => d.slice(0, 7)))];
  const has = new Set(proposed);
  return months.map((month) => {
    const [y, m] = month.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: (string | null)[] = [
      ...new Array<string | null>(first.getUTCDay()).fill(null),
      ...Array.from({ length: last }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`),
    ];
    while (cells.length % 7) cells.push(null);
    const weeks: (string | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      const week = cells.slice(i, i + 7);
      if (week.some((d) => d && has.has(d))) weeks.push(week);
    }
    return { month, weeks };
  });
}
