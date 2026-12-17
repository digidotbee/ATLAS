/**
 * Board cover wording (PRD v0.42, Dot December 17, 2026): compact date ranges that show the
 * year only when it isn't the launch year, and the time left to opt in.
 */
import type { DateRange } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m: MONTHS[m - 1], d };
}

/**
 * "Jun 18 – 22", "Jun 28 – Jul 2" or "Jun 18" within the launch year; "Jun 18 – 22, 2027"
 * in a later year; "Dec 30, 2026 – Jan 2, 2027" across years.
 */
export function compactRange(range: DateRange, launchYear: number): string {
  const a = parts(range.start);
  const b = parts(range.end);
  if (a.y !== b.y) return `${a.m} ${a.d}, ${a.y} – ${b.m} ${b.d}, ${b.y}`;
  const year = a.y === launchYear ? '' : `, ${a.y}`;
  if (range.start === range.end) return `${a.m} ${a.d}${year}`;
  return a.m === b.m ? `${a.m} ${a.d} – ${b.d}${year}` : `${a.m} ${a.d} – ${b.m} ${b.d}${year}`;
}

/** Proposed runs on one line, each with the year only when it needs one. */
export function compactRuns(runs: DateRange[], launchYear: number): string {
  return runs.map((run) => compactRange(run, launchYear)).join(' · ');
}

const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "2 days, 5 hours", "5 hours, 12 minutes", "12 minutes", or null once the time has passed. */
export function timeRemaining(ms: number): string | null {
  if (ms <= 0) return null;
  const minutes = Math.max(1, Math.floor(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return hours ? `${unit(days, 'day')}, ${unit(hours, 'hour')}` : unit(days, 'day');
  if (hours > 0) return mins ? `${unit(hours, 'hour')}, ${unit(mins, 'minute')}` : unit(hours, 'hour');
  return unit(mins, 'minute');
}
