import { boardEntries, createDecision, reduceBoard } from '../domain/board';
import { describe, expect, it } from 'vitest';
import { createTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { proposalAvailability } from '../domain/proposal';
import { chosenDate } from '../domain/budget';
import { instantOf } from '../domain/timeZone';
import { briefFrom, importRow, proposedRunsOf, rowToTrip, tripToRow, type VentureRow } from './ventures';

function fixedEvening(): Trip {
  return createTrip({
    name: 'Supper club',
    destination: 'Oakland',
    region: 'CA',
    timeZone: 'America/Los_Angeles',
    currency: 'USD',
    budgetTotal: 600,
    adults: 4,
    children: 0,
    flexibility: '',
    dateOptions: [
      { label: 'Supper club', start: '2027-03-06', end: '2027-03-06', startTime: '19:00', endTime: '23:30', flightPerPerson: null, flightStatus: 'estimated', notes: '' },
    ],
  });
}

function dateDecision(): Trip {
  const trip = createTrip({
    name: 'Coast weekend',
    destination: 'Big Sur',
    region: '',
    timeZone: 'Asia/Tokyo',
    currency: 'EUR',
    budgetTotal: null,
    budgetBasis: 'perPerson',
    budgetPerPerson: 150.5,
    adults: 3,
    children: 1,
    flexibility: 'Any weekend',
    dateOptions: [],
  });
  trip.availability = {
    earliestDeparture: '2027-05-01T09:00',
    latestReturn: '2027-05-31',
    preferredRanges: [],
    excludedRanges: [],
    optInBy: '2027-04-15T18:00',
    idealDuration: '1 weekend',
  };
  return trip;
}

/** What the server would send back for a row this client wrote. */
function asRead(trip: Trip): VentureRow {
  const row = tripToRow(trip);
  const group = row.budget_amount === null ? null : row.budget_basis === 'per_person' ? row.budget_amount * row.planning_headcount : row.budget_amount;
  return {
    ...JSON.parse(JSON.stringify(row)),
    budget_amount: row.budget_amount === null ? null : row.budget_amount.toFixed(2),
    cushion_pct: row.cushion_pct.toFixed(2),
    group_budget: group === null ? null : group.toFixed(2),
    launched_at: '2027-01-02T03:04:05Z',
    created_at: trip.createdAt,
    updated_at: trip.updatedAt,
  } as VentureRow;
}

describe('M1 Ventures as server rows', () => {
  it('keeps the board and its decisions together through an account save and reload', () => {
    const direct = reduceBoard(fixedEvening(), createDecision('food', 0, '', 'Picnic', true));
    const trip = reduceBoard(direct, createDecision('activities', 0, '', '', false));
    const row = asRead(trip);
    expect(row.planning_data.decisions).toEqual(trip.decisions);
    const restored = rowToTrip(row);
    expect(boardEntries(restored)).toEqual(boardEntries(trip));
    expect(boardEntries(restored)[0].chosen?.name).toBe('Picnic');
    expect(boardEntries(restored)[1].options).toEqual([]);
  });

  it('keeps a changed planning estimate separate from household counts and recomputes the per-person total', () => {
    const trip: Trip = { ...fixedEvening(), planningHeadcount: 6, budgetBasis: 'perPerson', budgetPerPerson: 15 };
    const row = asRead(trip);
    expect(row.planning_headcount).toBe(6);
    expect(row.planning_data).not.toHaveProperty('planningHeadcount');
    expect(row.planning_data.travelers).toEqual({ adults: 4, children: 0 });
    expect(rowToTrip(row)).toMatchObject({ planningHeadcount: 6, budgetTotal: 90 });
  });

  it('M1 maps a fixed Venture to its columns', () => {
    const row = tripToRow(fixedEvening());
    expect(row).toMatchObject({
      title: 'Supper club',
      destination: 'Oakland',
      region: 'CA',
      time_zone: 'America/Los_Angeles',
      schedule_mode: 'fixed',
      status: 'planning',
      schedule_start_date: '2027-03-06',
      schedule_end_date: '2027-03-06',
      schedule_start_time: '19:00',
      schedule_end_time: '23:30',
      opt_in_by: null,
      window_earliest: null,
      ideal_length: '',
      planning_headcount: 4,
      budget_amount: 600,
      budget_basis: 'total',
      currency: 'USD',
      cushion_pct: 10,
    });
  });

  it('M1 keeps the column fields out of planning_data and everything else in it', () => {
    const trip = fixedEvening();
    const data = tripToRow(trip).planning_data as unknown as Record<string, unknown>;
    for (const key of ['id', 'name', 'destination', 'region', 'timeZone', 'currency', 'budgetTotal', 'budgetBasis', 'contingencyPct', 'createdAt', 'updatedAt']) {
      expect(data).not.toHaveProperty(key);
    }
    expect(data.dateOptions).toEqual(trip.dateOptions);
    expect(data.travelers).toEqual({ adults: 4, children: 0 });
    expect(data.chosenDateId).toBe(trip.chosenDateId);
  });

  it('M1 maps a Date Decision: voting, the window as dates, Opt in by as an exact moment, ideal length as typed', () => {
    const row = tripToRow(dateDecision());
    expect(row).toMatchObject({
      schedule_mode: 'decision',
      status: 'voting',
      schedule_start_date: null,
      window_earliest: '2027-05-01',
      window_latest: '2027-05-31',
      // 6 PM in Tokyo (UTC+9) is 9 AM UTC (D10).
      opt_in_by: '2027-04-15T09:00:00.000Z',
      ideal_length: '1 weekend',
      planning_headcount: 4,
      budget_amount: 150.5,
      budget_basis: 'per_person',
    });
  });

  it('LAUNCH-04 saves Max crew opt-ins in its own column and reads it back', () => {
    const trip = { ...dateDecision(), maxCrewOptIns: 6 };
    const row = tripToRow(trip);
    expect(row.max_opt_ins).toBe(6);
    expect(row.planning_data).not.toHaveProperty('maxCrewOptIns');
    expect(rowToTrip(asRead(trip)).maxCrewOptIns).toBe(6);
    expect(tripToRow(dateDecision()).max_opt_ins).toBeNull();
  });

  it('CREW-08 saves a fixed date\'s RSVP by as a moment, never after the start, and keeps the card settings', () => {
    const trip: Trip = { ...fixedEvening(), rsvpBy: '2027-03-01T23:59', cardTheme: 'daylight', cardDateFormat: 'day_first' };
    const row = tripToRow(trip);
    expect(row.rsvp_by).toBe(new Date(instantOf('2027-03-01T23:59', trip.timeZone!)!).toISOString());
    expect(row.card_theme).toBe('daylight');
    expect(row.card_date_format).toBe('day_first');
    const late = tripToRow({ ...trip, rsvpBy: '2099-01-01T00:00' });
    const start = chosenDate(trip)!;
    expect(late.rsvp_by).toBe(new Date(instantOf(`${start.start}T${start.startTime || '00:00'}`, trip.timeZone!)!).toISOString());
    expect(tripToRow({ ...dateDecision(), rsvpBy: '2027-03-01T23:59' }).rsvp_by).toBeNull();
    expect(rowToTrip(asRead(trip))).toMatchObject({ rsvpBy: '2027-03-01T23:59', cardTheme: 'daylight', cardDateFormat: 'day_first' });
  });

  it('LAUNCH-03 saves the length as length_nights and the proposed dates as unbroken runs', () => {
    const trip = dateDecision();
    trip.availability = proposalAvailability(
      { ranges: [{ start: '2027-06-04', end: '2027-06-14' }], struck: ['2027-06-09'] }, 0, '2027-05-01T18:00');
    const row = tripToRow(trip);
    expect(row).toMatchObject({ length_nights: 0, ideal_length: '', window_earliest: '2027-06-04', window_latest: '2027-06-14' });
    expect(proposedRunsOf(trip)).toEqual([{ start: '2027-06-04', end: '2027-06-08' }, { start: '2027-06-10', end: '2027-06-14' }]);
    expect(rowToTrip(asRead(trip)).availability).toEqual(trip.availability);
    // A Venture saved before M2 keeps its free-text length and no length_nights.
    expect(tripToRow(dateDecision())).toMatchObject({ length_nights: null, ideal_length: '1 weekend' });
    // A fixed date asks the Crew about no proposed dates.
    expect(proposedRunsOf(fixedEvening())).toEqual([]);
  });

  it('M1 BUDGET-01 reads the group target from group_budget and keeps the per-person entry', () => {
    const back = rowToTrip(asRead(dateDecision()));
    expect(back.budgetBasis).toBe('perPerson');
    expect(back.budgetPerPerson).toBe(150.5);
    expect(back.budgetTotal).toBe(602);
    const total = rowToTrip(asRead(fixedEvening()));
    expect(total.budgetTotal).toBe(600);
    expect(total.budgetPerPerson).toBeUndefined();
  });

  it('M1 round-trips every field the planning tabs use', () => {
    for (const trip of [fixedEvening(), dateDecision()]) {
      expect(rowToTrip(asRead(trip))).toEqual({ ...trip, budgetTotal: trip.budgetBasis === 'perPerson' ? 602 : trip.budgetTotal });
    }
  });

  it('M1 never sends values the row would refuse', () => {
    const trip = { ...fixedEvening(), contingencyPct: 140, budgetTotal: 0, travelers: { adults: 0, children: 0 } };
    trip.dateOptions = [{ ...trip.dateOptions[0], start: '2027-03-06', end: '2027-03-01', startTime: '7pm' }];
    const row = tripToRow(trip);
    expect(row.cushion_pct).toBe(100);
    expect(row.budget_amount).toBeNull();
    expect(row.planning_headcount).toBe(1);
    expect(row.schedule_end_date).toBeNull();
    expect(row.schedule_start_time).toBeNull();
  });

  it('M1 refuses a row whose planning data is damaged instead of repairing it', () => {
    const row = asRead(fixedEvening());
    expect(() => rowToTrip({ ...row, planning_data: {} as VentureRow['planning_data'] })).toThrow(/no dateOptions list/);
  });
});

describe('M1 part 3: a browser Venture as an imported row (D9, plan 5.5)', () => {
  function shaped(): Trip {
    return {
      ...fixedEvening(),
      notes: 'Bring the good knives',
      answers: {
        purpose: 'Slow and warm',
        avoid: 'Loud bars',
        pace: 'Balanced',
        mustDo: 'Oysters',
        season: '',
        kids: 'Nap at 2',
      },
    };
  }

  it('M1 turns Shape it answers into a draft brief that only the Planner sees', () => {
    expect(briefFrom(shaped())).toEqual({
      brief_feel: 'Slow and warm',
      brief_avoid: 'Loud bars',
      brief_notes: 'Notes: Bring the good knives\nPace: Balanced\nMust-dos: Oysters',
      brief_shared: false,
    });
  });

  it('M1 never imports a kids answer or saved ages', () => {
    const trip = shaped();
    (trip.travelers as Trip['travelers'] & { childAges?: number[] }).childAges = [4, 7];
    const row = importRow(trip, 'planner-1', '2026-12-12T00:00:00.000Z');
    const json = JSON.stringify(row);
    expect(json).not.toContain('Nap at 2');
    expect(json).not.toContain('childAges');
    expect(row.planning_data.answers).not.toHaveProperty('kids');
  });

  it('BOARD-08 / BOARD-09 imports the plan and gear but keeps even a formerly shared brief private', () => {
    const trip = reduceBoard(shaped(), createDecision('food', 0, 'Who’s bringing what?', 'Salsa', true, 'potluck'));
    trip.gear = [{ id: 'a', name: 'Bowls', kind: 'shared', quantity: 2, revision: 1, claims: [{ memberId: 'planner', count: 1 }] }];
    expect(trip.briefShared).toBe(true);
    const row = importRow(trip, 'planner-1', '2026-12-12T00:00:00.000Z');
    expect(row.brief_shared).toBe(false);
    const reopened = rowToTrip({ ...asRead(trip), id: 'server-id', planning_data: row.planning_data });
    expect(reopened.briefShared).toBe(false);
    expect(reopened.answers.purpose).toBe('Slow and warm');
    expect(reopened.answers).not.toHaveProperty('kids');
    expect(reopened.gear).toEqual(trip.gear);
    expect(boardEntries(reopened)[0]).toMatchObject({ foodStyle: 'potluck', chosen: { name: 'Salsa' } });
    expect(trip.briefShared).toBe(true);
  });

  it('M1 keeps the browser ID as legacy_local_id, lets the server pick the row ID, and arrives launched', () => {
    const trip = shaped();
    const row = importRow(trip, 'planner-1', '2026-12-12T00:00:00.000Z');
    expect(row).not.toHaveProperty('id');
    expect(row).toMatchObject({ legacy_local_id: trip.id, planner_id: 'planner-1', launched_at: '2026-12-12T00:00:00.000Z', title: 'Supper club' });
  });
});
