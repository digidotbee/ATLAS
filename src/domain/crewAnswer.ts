/**
 * The Crew's availability answer (CREW-06, Dot December 17, 2026): tap the first and last day to
 * select a range of proposed days, tap a selected day to clear just that day, and taps outside the
 * selection start another range or day (a single day is two taps on it). **Available every day**
 * selects every proposed day. Days are plain dates in the Venture time zone.
 */

import { addDays } from './calendarDays';

export interface Run { start: string; end: string }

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

const dayName = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' });

/** The unbroken runs of consecutive days in a sorted list of days. */
export function runsOfDays(days: string[]): Run[] {
  const runs: Run[] = [];
  for (const d of [...days].sort()) {
    const last = runs[runs.length - 1];
    if (last && addDays(last.end, 1) === d) last.end = d;
    else runs.push({ start: d, end: d });
  }
  return runs;
}

/**
 * A member's latest answer in a few words for **Who** (CREW-09), such as **Saturday works**.
 * Weekday names when every proposed day falls within one week, short dates otherwise.
 */
export function answerLabel(days: string[], proposed: string[]): string {
  if (days.length === 0) return 'None of these work';
  if (proposed.length > 1 && proposed.every((d) => days.includes(d))) return 'Every day works';
  return `${daysLabel(days, proposed)} ${days.length === 1 ? 'works' : 'work'}`;
}

/**
 * Some of the proposed days in a few words, such as **Saturday** or **Friday–Sunday**: weekday
 * names when every proposed day falls within one week, short dates otherwise.
 */
export function daysLabel(days: string[], proposed: string[]): string {
  const sorted = [...proposed].sort();
  const oneWeek = sorted.length > 0 && sorted[sorted.length - 1] <= addDays(sorted[0], 6);
  const name = (iso: string) => oneWeek ? dayName(iso, { weekday: 'long' }) : dayName(iso, { month: 'short', day: 'numeric' });
  const runs = runsOfDays(days).map(({ start, end }) => {
    if (start === end) return name(start);
    if (!oneWeek && start.slice(0, 7) === end.slice(0, 7)) return `${name(start)}–${Number(end.slice(8))}`;
    return `${name(start)}–${name(end)}`;
  });
  return runs.length > 3 ? `${runs.slice(0, 3).join(', ')} +${runs.length - 3} more` : runs.join(', ');
}

/** How many people an answer covers, and how many a list of them does. */
export const partyOf = (m: { party?: number }): number => m.party ?? 1;
export const peopleIn = (members: { party?: number }[]): number => members.reduce((n, m) => n + partyOf(m), 0);

/** How many people can make each proposed day (Review dates' counts per day). */
export function countsByDay(answers: { days: string[]; party?: number }[], proposed: string[]): Map<string, number> {
  const counts = new Map(proposed.map((d) => [d, 0]));
  for (const m of answers) for (const d of m.days) if (counts.has(d)) counts.set(d, (counts.get(d) ?? 0) + partyOf(m));
  return counts;
}

/** How full a day's count reads, from 0 (none) to 3 (most of the Crew): the heat map's three fills. */
export function heatOf(count: number, total: number): 0 | 1 | 2 | 3 {
  return count <= 0 || total <= 0 ? 0 : count / total <= 1 / 3 ? 1 : count / total <= 2 / 3 ? 2 : 3;
}

/** Why a full Venture takes no one else, as the invitation and **Who** say it (CREW-04). */
export const allSpotsFilled = (limit: number): string =>
  limit === 1 ? 'The only spot is filled.' : `All ${limit} spots are filled.`;
