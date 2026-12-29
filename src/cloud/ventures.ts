/**
 * M1 part 2: a browser Venture as a `public.ventures` row, and back.
 *
 * Implementation plan 5.3 and the handoff's *Next task*. The row's own columns hold what the
 * server needs to know: title, destination, region, time zone, schedule, the budget entry, basis,
 * currency and cushion, and the planning headcount. Everything else the Plan Board uses
 * goes into `planning_data`, a Planner-only JSON object that M5 replaces with plans, decisions and
 * options.
 *
 * The schedule and Date Decision columns (`schedule_*`, `window_*`, `opt_in_by`, `ideal_length`,
 * `schedule_mode`, `status`) mirror the browser's date options and availability, which stay in
 * `planning_data` until M2 reworks D5. Reading a row back therefore never depends on those
 * mirrors, so nothing the board saved is lost in the round trip.
 *
 * The group budget target is read from the `group_budget` computed column, never stored
 * (plan 5.3, budget rule on the server), and matches BUDGET-01's `withBudgetTotal`.
 */
import { budgetBasisOf, chosenDate, enteredBudget, travelerCount, withBudgetTotal } from '../domain/budget';
import { migrateTrip, dropChildDetails } from '../domain/migrate';
import { instantOf, ventureTimeZone } from '../domain/timeZone';
import { proposedRuns } from '../domain/proposal';
import { lastRsvpTime } from '../domain/share';
import type { Trip } from '../domain/types';

/** The columns this client writes. `planner_id` comes from the session (`auth.uid()`). */
export interface VentureWrite {
  id: string;
  title: string;
  destination: string;
  region: string;
  time_zone: string;
  schedule_mode: 'fixed' | 'decision';
  status: 'voting' | 'planning';
  schedule_start_date: string | null;
  schedule_end_date: string | null;
  schedule_start_time: string | null;
  schedule_end_time: string | null;
  opt_in_by: string | null;
  window_earliest: string | null;
  window_latest: string | null;
  ideal_length: string;
  /** M2: the optional length; null when not set, 0 for **One day or evening** (D5). */
  length_nights: number | null;
  planning_headcount: number;
  /** **Max crew opt-ins** (LAUNCH-04); empty until the Planner sets it in **Invite your Crew**. */
  max_opt_ins: number | null;
  /** M3: **RSVP by** for a fixed or locked date (CREW-08); mirrors `planning_data`, like `opt_in_by`. */
  rsvp_by: string | null;
  /** M3: the card's date order, saved when the Planner shares (CREW-07). `card_theme` marks a shared Venture; its value no longer changes the card. */
  card_theme: 'storm' | 'daylight' | null;
  card_date_format: 'month_first' | 'day_first' | null;
  budget_amount: number | null;
  budget_basis: 'total' | 'per_person';
  currency: string;
  cushion_pct: number;
  /** The card's photo (PRD v0.92): its file in the venture-photos bucket, and where the window sits on it. */
  photo_path: string | null;
  photo_position: number | null;
  /** When the Planner cancelled (CREW-13). The server keeps its own time, and never lets go of it. */
  cancelled_at: string | null;
  planning_data: PlanningData;
}

/** A row as this client reads it back: the written columns plus the server's own. */
export interface VentureRow extends VentureWrite {
  group_budget: number | string | null;
  /** The group link's token (M2 part 3); only the Planner reads it. */
  group_token?: string;
  /** M4: locked before anyone answered, so new people still join by RSVP; the server sets it. */
  open_after_lock?: boolean;
  /** The saved version's ID: new on every change, whoever makes it (PRD v0.76). */
  revision?: string;
  launched_at: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * The columns `select` asks for. `group_budget` is a computed column, so it must be named.
 * `planner_id`, the dedicated brief columns and `legacy_local_id` are outside the current board read.
 */
export const VENTURE_COLUMNS =
  'id,title,destination,region,time_zone,schedule_mode,status,schedule_start_date,schedule_end_date,' +
  'schedule_start_time,schedule_end_time,opt_in_by,window_earliest,window_latest,ideal_length,length_nights,' +
  'planning_headcount,max_opt_ins,rsvp_by,card_theme,card_date_format,budget_amount,budget_basis,currency,cushion_pct,photo_path,photo_position,cancelled_at,planning_data,group_budget,group_token,open_after_lock,revision,' +
  'launched_at,created_at,updated_at';

/** Trip fields that live in their own columns, so `planning_data` leaves them out. */
const COLUMN_FIELDS = [
  'id',
  'name',
  'destination',
  'region',
  'timeZone',
  'currency',
  'budgetTotal',
  'budgetBasis',
  'budgetPerPerson',
  'planningHeadcount',
  'maxCrewOptIns',
  'groupToken',
  'openAfterLock',
  'revision',
  'photoPath',
  'photoPosition',
  'cancelledAt',
  'contingencyPct',
  'createdAt',
  'updatedAt',
] as const;

type ColumnField = (typeof COLUMN_FIELDS)[number];
export type PlanningData = Omit<Trip, ColumnField>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

function dateOrNull(value: string | undefined): string | null {
  const day = value?.slice(0, 10) ?? '';
  return DATE.test(day) ? day : null;
}

function timeOrNull(value: string | undefined): string | null {
  return value && TIME.test(value) ? value : null;
}

/** An end before its start would break the row's check, so it's left empty instead. */
function orderedPair(start: string | null, end: string | null): [string | null, string | null] {
  return start && end && end < start ? [start, null] : [start, end];
}

/** The Opt in by clock time, in the Venture's zone, as an exact moment (D10). */
function optInInstant(wallTime: string | undefined, zone: string): string | null {
  if (!wallTime) return null;
  const instant = instantOf(wallTime, zone);
  return instant === null ? null : new Date(instant).toISOString();
}

/**
 * **RSVP by** as an exact moment, kept no later than the start (without a start time, the end of the
 * first day), so an earlier start saved in **Edit Venture** can't break the row's check.
 */
function rsvpInstant(wallTime: string | undefined, startDay: string, startTime: string | undefined, zone: string): string | null {
  const deadline = optInInstant(wallTime, zone);
  const last = optInInstant(lastRsvpTime(startDay, startTime), zone);
  if (deadline === null || last === null) return null;
  return deadline > last ? last : deadline;
}

function lengthNightsOf(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 91 ? value : null;
}

/** The unbroken runs of proposed days a Venture asks about, for `set_proposed_dates` (D5). */
export function proposedRunsOf(trip: Trip): { start: string; end: string }[] {
  return trip.availability && !chosenDate(trip) ? proposedRuns(trip.availability) : [];
}

export function tripToRow(input: Trip): VentureWrite {
  const trip = withBudgetTotal(input);
  const zone = ventureTimeZone(trip);
  const chosen = chosenDate(trip);
  const availability = trip.availability;
  const [scheduleStart, scheduleEnd] = orderedPair(dateOrNull(chosen?.start), dateOrNull(chosen?.end));
  const [windowEarliest, windowLatest] = orderedPair(
    dateOrNull(availability?.earliestDeparture),
    dateOrNull(availability?.latestReturn),
  );
  const amount = enteredBudget(trip);
  const planningData = Object.fromEntries(
    Object.entries(trip).filter(([key]) => !(COLUMN_FIELDS as readonly string[]).includes(key)),
  ) as PlanningData;
  return {
    id: trip.id,
    title: trip.name,
    destination: trip.destination,
    region: trip.region,
    time_zone: zone,
    schedule_mode: availability ? 'decision' : 'fixed',
    // The date phase: a date-decision Venture is voting until a date is chosen.
    status: availability && !chosen ? 'voting' : 'planning',
    schedule_start_date: scheduleStart,
    schedule_end_date: scheduleEnd,
    schedule_start_time: timeOrNull(chosen?.startTime),
    schedule_end_time: timeOrNull(chosen?.endTime),
    opt_in_by: optInInstant(availability?.optInBy, zone),
    window_earliest: windowEarliest,
    window_latest: windowLatest,
    // The wizard's free text, as typed (handoff: M2 adds length_nights).
    ideal_length: availability?.idealDuration ?? '',
    length_nights: lengthNightsOf(availability?.lengthNights),
    planning_headcount: Math.max(1, travelerCount(trip)),
    max_opt_ins: trip.maxCrewOptIns && trip.maxCrewOptIns >= 1 ? Math.round(trip.maxCrewOptIns) : null,
    rsvp_by: chosen ? rsvpInstant(trip.rsvpBy, chosen.start, chosen.startTime, zone) : null,
    card_theme: trip.cardTheme ?? null,
    card_date_format: trip.cardDateFormat ?? null,
    budget_amount: amount !== null && amount > 0 ? amount : null,
    budget_basis: budgetBasisOf(trip) === 'perPerson' ? 'per_person' : 'total',
    currency: trip.currency,
    cushion_pct: Math.min(100, Math.max(0, trip.contingencyPct)),
    photo_path: trip.photoPath ?? null,
    photo_position: trip.photoPath ? trip.photoPosition ?? 50 : null,
    cancelled_at: trip.cancelledAt ?? null,
    planning_data: planningData,
  };
}

function numberOrNull(value: number | string | null): number | null {
  if (value === null) return null;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) throw new Error(`The server sent a budget that isn't a number: "${String(value)}".`);
  return n;
}

/**
 * The browser Venture for a row. Board data comes from `planning_data`; the
 * columns win for the fields they own. Throws when `planning_data` is missing what every
 * Venture has, so damaged data is noticed instead of repaired silently.
 */
export function rowToTrip(row: VentureRow): Trip {
  const data = row.planning_data as Partial<PlanningData>;
  for (const key of ['dateOptions', 'candidates'] as const) {
    if (!Array.isArray(data[key])) throw new Error(`Venture "${row.title}" from your account has no ${key} list.`);
  }
  if (typeof data.travelers !== 'object' || data.travelers === null) {
    throw new Error(`Venture "${row.title}" from your account has no headcount.`);
  }
  const perPerson = row.budget_basis === 'per_person';
  const amount = numberOrNull(row.budget_amount);
  const trip: Trip = {
    ...(data as PlanningData),
    id: row.id,
    name: row.title,
    destination: row.destination,
    region: row.region,
    timeZone: row.time_zone,
    // Older rows derive the same count from the original household. A Planner
    // can now revise the estimate without guessing anyone's age or RSVP status.
    planningHeadcount: row.planning_headcount === data.travelers.adults + data.travelers.children
      ? undefined : row.planning_headcount,
    ...(row.max_opt_ins ? { maxCrewOptIns: row.max_opt_ins } : {}),
    ...(row.group_token ? { groupToken: row.group_token } : {}),
    ...(row.open_after_lock ? { openAfterLock: true } : {}),
    ...(row.revision ? { revision: row.revision } : {}),
    ...(row.photo_path ? { photoPath: row.photo_path, photoPosition: row.photo_position ?? 50 } : {}),
    ...(row.cancelled_at ? { cancelledAt: row.cancelled_at } : {}),
    currency: row.currency,
    budgetTotal: numberOrNull(row.group_budget),
    budgetBasis: perPerson ? 'perPerson' : 'total',
    ...(perPerson ? { budgetPerPerson: amount } : {}),
    contingencyPct: Number(row.cushion_pct),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  return withBudgetTotal(dropChildDetails(migrateTrip(trip)));
}

// ---- M1 part 3: importing Ventures saved in this browser (D9, plan 5.5) ----

/** The Venture brief columns (BOARD-08). An imported brief is a Planner-only draft. */
export interface VentureBrief {
  brief_feel: string;
  brief_avoid: string;
  brief_notes: string;
  brief_shared: false;
}

/** A browser Venture as a new, launched row in the Planner's account. */
export interface VentureImport extends Omit<VentureWrite, 'id'>, VentureBrief {
  planner_id: string;
  legacy_local_id: string;
  launched_at: string;
}

/**
 * The Shape it answers that become labeled lines in the brief's notes, in this order (plan 5.5).
 * `purpose` becomes the feel line and `avoid` the avoid line. `kids` is never imported.
 */
const BRIEF_NOTE_LINES: [answer: string, label: string][] = [
  ['pace', 'Pace'],
  ['bases', 'Bases'],
  ['lodging', 'Where to stay'],
  ['transport', 'Getting around'],
  ['mustDo', 'Must-dos'],
  ['food', 'Food'],
  ['season', 'Weather and season'],
];

/** Shape it answers as a draft brief that only the Planner sees until **Share with crew**. */
export function briefFrom(trip: Pick<Trip, 'answers' | 'notes'>): VentureBrief {
  const answer = (id: string) => (trip.answers?.[id] ?? '').trim();
  const lines: string[] = [];
  if (trip.notes?.trim()) lines.push(`Notes: ${trip.notes.trim()}`);
  for (const [id, label] of BRIEF_NOTE_LINES) {
    if (answer(id)) lines.push(`${label}: ${answer(id)}`);
  }
  return { brief_feel: answer('purpose'), brief_avoid: answer('avoid'), brief_notes: lines.join('\n'), brief_shared: false };
}

/**
 * The row an import writes. It gets a new server ID, because a browser's Venture IDs can't be
 * trusted to be unused across accounts; the browser ID goes in `legacy_local_id`, which is unique
 * per Planner, so importing the same Venture twice changes nothing. Children's details never
 * leave the browser: the kids answer and any saved ages are dropped before mapping.
 */
export function importRow(input: Trip, plannerId: string, importedAt: string): VentureImport {
  const trip = dropChildDetails(migrateTrip(input));
  // A backup can name another Venture's photo, whose file stays with that Venture.
  // The board reads planning_data. Keep its draft visibility aligned with brief_shared on import.
  const { id: _browserId, ...row } = tripToRow({ ...trip, briefShared: false, photoPath: undefined });
  return { ...row, ...briefFrom(trip), planner_id: plannerId, legacy_local_id: input.id, launched_at: importedAt };
}
