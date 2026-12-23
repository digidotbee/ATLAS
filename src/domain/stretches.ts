/**
 * Best stretches on **Review dates** (DATE-01, D5, PRD *Date Lock-In*). With a length set, every
 * stretch of that many days that fits inside one proposed run is ranked by how many people can make
 * every day of it, then by how many can make part of it, then earliest first. Each person counts
 * once per stretch. Days are plain dates in the Venture time zone.
 */

import { addDays } from './calendarDays';
import { answerLabel, daysLabel, daysOfRuns, type Run } from './crewAnswer';

/** A member as Review dates reads them: an answer with no days is **None of these work**. */
export interface StretchMember { id: string; name: string; answered: boolean; days: string[] }

export interface Stretch {
  start: string;
  end: string;
  days: string[];
  /** How many people can make every day of it. */
  all: number;
  /** How many people can make some days of it but not all. */
  part: number;
  /** The one day every partial answer picked, when they all picked the same single day; otherwise null. */
  partDay: string | null;
  /** Everyone who can make at least one day of it, all of it first, with the days in a few words. */
  who: { id: string; name: string; label: string; all: boolean }[];
}

/** The number of days a length covers: **One day or evening** is one day, N nights are N + 1. */
export function stretchDays(lengthNights: number): number {
  return Math.max(0, Math.floor(lengthNights)) + 1;
}

type Answers = (StretchMember & { set: Set<string> })[];
const answersOf = (members: StretchMember[]): Answers =>
  members.filter((m) => m.answered && m.days.length > 0).map((m) => ({ ...m, set: new Set(m.days) }));

function countStretch(start: string, size: number, answers: Answers): Stretch {
  const days = Array.from({ length: size }, (_, i) => addDays(start, i));
  const who: Stretch['who'] = [];
  const partSets: string[] = [];
  let all = 0;
  let part = 0;
  for (const m of answers) {
    const can = days.filter((d) => m.set.has(d));
    if (can.length === 0) continue;
    const every = can.length === size;
    if (every) all += 1;
    else { part += 1; partSets.push(can.join(',')); }
    who.push({ id: m.id, name: m.name, all: every, label: every ? 'Every day works' : answerLabel(can, days) });
  }
  who.sort((a, b) => Number(b.all) - Number(a.all));
  const one = partSets.length > 0 && !partSets[0].includes(',') && partSets.every((s) => s === partSets[0]);
  return { start, end: days[size - 1], days, all, part, partDay: one ? partSets[0] : null, who };
}

/** Who can make any run of days the Planner picks, such as the one about to be locked (DATE-03). */
export function stretchOf(run: Run, members: StretchMember[]): Stretch {
  return countStretch(run.start, daysOfRuns([run]).length, answersOf(members));
}

/** Every stretch of the length inside the proposed runs, best first. */
export function rankStretches(runs: Run[], lengthNights: number, members: StretchMember[]): Stretch[] {
  const size = stretchDays(lengthNights);
  const answers = answersOf(members);
  const out: Stretch[] = [];
  for (const run of runs) {
    for (let start = run.start; addDays(start, size - 1) <= run.end; start = addDays(start, 1)) {
      out.push(countStretch(start, size, answers));
    }
  }
  return out.sort((a, b) => b.all - a.all || b.part - a.part || a.start.localeCompare(b.start));
}

/**
 * A stretch in a few words: **4 for all 3 days · 1 for Saturday only** when every partial answer
 * picked the same single day, **N for part** otherwise, **N can make it** for a one-day length.
 */
export function stretchSummary(s: Stretch): string {
  if (s.all === 0 && s.part === 0) return 'No one yet';
  if (s.days.length === 1) return `${s.all} can make it`;
  const allPart = s.all > 0 ? `${s.all} for ${s.days.length === 2 ? 'both days' : `all ${s.days.length} days`}` : null;
  const partPart = s.part === 0 ? null
    : s.partDay ? `${s.part} for ${daysLabel([s.partDay], s.days)} only`
    : `${s.part} for part`;
  return [allPart, partPart].filter(Boolean).join(' · ');
}
