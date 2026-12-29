/**
 * Best stretches on **Review dates** (DATE-01, D5, PRD *Date Lock-In*). With a length set, every
 * stretch of that many days that fits inside one proposed run is ranked by how many people can make
 * every day of it, then by how many can make part of it, then earliest first. Each person counts
 * once per stretch. Days are plain dates in the Venture time zone.
 */

import { addDays } from './calendarDays';
import { answerLabel, daysLabel, daysOfRuns, partyOf, peopleIn, type Run } from './crewAnswer';

/** A member as Review dates reads them: an answer with no days is **None of these work**. */
export interface StretchMember { id: string; name: string; answered: boolean; days: string[]; party?: number }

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
  who: { id: string; name: string; party: number; label: string; all: boolean }[];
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
    if (every) all += partyOf(m);
    else { part += partyOf(m); partSets.push(can.join(',')); }
    who.push({ id: m.id, name: m.name, party: partyOf(m), all: every, label: every ? 'Every day works' : answerLabel(can, days) });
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

type Score = Pick<Stretch, 'start' | 'end' | 'all' | 'part'>;
const compareScores = (a: Score, b: Score) => b.all - a.all || b.part - a.part || a.start.localeCompare(b.start);

/** Score nonempty stretches without making a list of names or formatting dates for each one. */
function* stretchScores(runs: Run[], size: number, answers: Answers): Generator<Score> {
  if (!answers.length) return;
  for (const run of runs) {
    const days = daysOfRuns([run]);
    if (days.length < size) continue;
    // One count per answer. Start fresh after a gap, then add the new day and drop the one that left.
    const counts = answers.map(() => 0);
    for (let end = 0; end < days.length; end++) {
      const start = end - size + 1;
      let all = 0;
      let part = 0;
      for (let i = 0; i < answers.length; i++) {
        const answer = answers[i];
        if (answer.set.has(days[end])) counts[i]++;
        if (start > 0 && answer.set.has(days[start - 1])) counts[i]--;
        if (counts[i] === size) all += partyOf(answer);
        else if (counts[i] > 0) part += partyOf(answer);
      }
      if (start >= 0 && all + part > 0) yield { start: days[start], end: days[end], all, part };
    }
  }
}

/** Review can list past stretches. Choose the best one still to come even if it isn't listed. */
export function reviewStretches(runs: Run[], lengthNights: number, members: StretchMember[], today: string) {
  const answers = answersOf(members);
  const size = stretchDays(lengthNights);
  const top: Score[] = [];
  let next: Score | null = null;
  for (const score of stretchScores(runs, size, answers)) {
    top.push(score);
    top.sort(compareScores);
    if (top.length > 3) top.pop();
    if (score.start >= today && (!next || compareScores(score, next) < 0)) next = score;
  }
  return {
    top: top.map((s) => countStretch(s.start, size, answers)),
    chosen: next ? { start: next.start, end: next.end } : null,
  };
}

/**
 * What tapping a proposed day on **Review dates** chooses to lock (DATE-03): the stretch of the
 * length starting that day, moved earlier when it would run past the end of the proposed run. Null
 * when the day isn't proposed, its run is too short, or the stretch would start before `today`.
 */
export function stretchAt(runs: Run[], lengthNights: number, day: string, today: string): Run | null {
  const size = stretchDays(lengthNights);
  const run = runs.find((r) => r.start <= day && day <= r.end);
  if (!run) return null;
  const latest = addDays(run.end, 1 - size);
  const start = day < latest ? day : latest;
  return start < run.start || start < today ? null : { start, end: addDays(start, size - 1) };
}

/**
 * The day or stretch most people can make, for the Plan Board (**Tue, Dec 29 works for all 3**);
 * single days without a length. Null until someone can make all of one still to come.
 */
export function leadingStretch(runs: Run[], lengthNights: number | null | undefined, members: StretchMember[], today: string): Stretch | null {
  const answers = answersOf(members);
  const size = stretchDays(lengthNights ?? 0);
  let best: Score | null = null;
  for (const score of stretchScores(runs, size, answers)) {
    if (score.start < today || !score.all) continue;
    if (!best || compareScores(score, best) < 0) best = score;
  }
  return best ? countStretch(best.start, size, answers) : null;
}

/** Who a stretch works for, of everyone who answered: **works for all 3**, **works for 2 of 3**, or the one name. */
export function worksFor(s: Stretch, members: StretchMember[]): string {
  const answered = peopleIn(members.filter((m) => m.answered));
  if (answered === 1) return `works for ${s.who[0].name}`;
  return s.all < answered ? `works for ${s.all} of ${answered}` : answered === 2 ? 'works for both' : `works for all ${answered}`;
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
