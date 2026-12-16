/**
 * M2 part 2: the Planner's proposed dates (D5, LAUNCH-03, PRD v0.41).
 *
 * The Planner proposes one or more date ranges and can strike single days out of them. The
 * proposed days are the ranges' days minus the struck ones; each unbroken run of proposed days is
 * one `candidate_windows` row. The proposal spans at most 92 days, first proposed day to last,
 * and with a length set, at least one run must hold a stretch of that length.
 */
import type { Availability, DateRange } from './types';

/** The proposal spans at most this many days, first proposed day to last (D5). */
export const MAX_PROPOSAL_DAYS = 92;

/** The Planner's proposal as drawn: the ranges, and the single days struck out of them. */
export interface Proposal {
  ranges: DateRange[];
  struck: string[];
}

const DAY_MS = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function toTime(iso: string): number {
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

function toIso(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/** The day after `iso`. */
export function nextDay(iso: string): string {
  return toIso(toTime(iso) + DAY_MS);
}

/** Days from `a` to `b`, counting both. */
export function daysInclusive(a: string, b: string): number {
  return Math.round((toTime(b) - toTime(a)) / DAY_MS) + 1;
}

/** Every day from `start` to `end`, both included. An end before the start gives the start only. */
export function daysOf(range: DateRange): string[] {
  if (!ISO_DATE.test(range.start)) return [];
  const end = ISO_DATE.test(range.end) && range.end >= range.start ? range.end : range.start;
  const days: string[] = [];
  for (let day = range.start; day <= end; day = nextDay(day)) days.push(day);
  return days;
}

/** The proposed days, in order: every range's days minus the struck ones. */
export function proposedDays(proposal: Proposal): string[] {
  const struck = new Set(proposal.struck);
  const days = new Set(proposal.ranges.flatMap(daysOf).filter((day) => !struck.has(day)));
  return [...days].sort();
}

/** Unbroken runs of the given days, which must be sorted and unique. */
export function runsOf(days: string[]): DateRange[] {
  const runs: DateRange[] = [];
  for (const day of days) {
    const last = runs[runs.length - 1];
    if (last && nextDay(last.end) === day) last.end = day;
    else runs.push({ start: day, end: day });
  }
  return runs;
}

/** Struck days that still sit inside a range, so the calendar can show them struck out. */
export function struckDays(proposal: Proposal): string[] {
  const inRanges = new Set(proposal.ranges.flatMap(daysOf));
  return [...new Set(proposal.struck)].filter((day) => inRanges.has(day)).sort();
}

/** Adds a range. Its days are proposed again even if they were struck before. */
export function addRange(proposal: Proposal, range: DateRange): Proposal {
  const [start, end] = range.end < range.start ? [range.end, range.start] : [range.start, range.end];
  const added = new Set(daysOf({ start, end }));
  return { ranges: [...proposal.ranges, { start, end }], struck: proposal.struck.filter((day) => !added.has(day)) };
}

/** Strikes a proposed day out, or proposes a struck day again. */
export function toggleDay(proposal: Proposal, day: string): Proposal {
  return proposal.struck.includes(day)
    ? { ...proposal, struck: proposal.struck.filter((d) => d !== day) }
    : { ...proposal, struck: [...proposal.struck, day].sort() };
}

/** Removes a run of proposed days: its days are struck, and ranges left with no proposed day go. */
export function removeRun(proposal: Proposal, run: DateRange): Proposal {
  const struck = new Set([...proposal.struck, ...daysOf(run)]);
  const ranges = proposal.ranges.filter((range) => daysOf(range).some((day) => !struck.has(day)));
  const inRanges = new Set(ranges.flatMap(daysOf));
  return { ranges, struck: [...struck].filter((day) => inRanges.has(day)).sort() };
}

/** **One day or evening**, **1 night** or **N nights** (D5). Empty when no length is set. */
export function lengthLabel(nights: number | null | undefined): string {
  if (nights === null || nights === undefined) return '';
  if (nights === 0) return 'One day or evening';
  return nights === 1 ? '1 night' : `${nights} nights`;
}

/** Problems that block launching a proposal (LAUNCH-03). */
export function proposalErrors(proposal: Proposal, lengthNights: number | null): string[] {
  const days = proposedDays(proposal);
  if (days.length === 0) return ['Propose at least one day.'];
  const errors: string[] = [];
  const span = daysInclusive(days[0], days[days.length - 1]);
  if (span > MAX_PROPOSAL_DAYS) {
    errors.push(`Proposed dates can span at most ${MAX_PROPOSAL_DAYS} days. These span ${span}.`);
  }
  if (lengthNights !== null) {
    const needed = lengthNights + 1;
    const longest = Math.max(...runsOf(days).map((run) => daysInclusive(run.start, run.end)));
    if (longest < needed) {
      errors.push(`For ${lengthLabel(lengthNights)}, propose at least ${needed} days in a row.`);
    }
  }
  return errors;
}

/**
 * The saved availability for a proposal. The outer span and the days left out of it keep the
 * board's existing date tools working on the same days the Crew is asked about.
 */
export function proposalAvailability(
  proposal: Proposal,
  lengthNights: number | null,
  optInBy: string,
): Availability {
  const days = proposedDays(proposal);
  const runs = runsOf(days);
  const gaps: DateRange[] = [];
  for (let i = 1; i < runs.length; i++) {
    gaps.push({ start: nextDay(runs[i - 1].end), end: toIso(toTime(runs[i].start) - DAY_MS) });
  }
  return {
    earliestDeparture: days[0] ?? '',
    latestReturn: days[days.length - 1] ?? '',
    preferredRanges: [],
    excludedRanges: gaps,
    optInBy,
    proposedRanges: proposal.ranges.map((r) => ({ ...r })),
    struckDays: struckDays(proposal),
    lengthNights,
  };
}

/** The proposal behind saved availability, or null for a Venture saved before M2. */
export function proposalOf(availability: Availability | undefined): Proposal | null {
  if (!availability?.proposedRanges) return null;
  return { ranges: availability.proposedRanges, struck: availability.struckDays ?? [] };
}

/** The unbroken runs of proposed days a Venture asks its Crew about, in order. */
export function proposedRuns(availability: Availability | undefined): DateRange[] {
  const proposal = proposalOf(availability);
  if (proposal) return runsOf(proposedDays(proposal));
  if (!availability?.earliestDeparture || !availability.latestReturn) return [];
  return [{ start: availability.earliestDeparture, end: availability.latestReturn }];
}
