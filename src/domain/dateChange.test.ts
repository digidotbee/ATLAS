import { describe, expect, it } from 'vitest';
import { canChangeDate, canChangeRsvpBy, canLetBackIn, changeMessage, crewMayHaveLink, sameSchedule, scheduleError, scheduleOf, withRsvpBy, withSchedule } from './dateChange';
import { createTrip } from './factory';
import type { Trip } from './types';

function weekend(patch: Partial<Trip> = {}): Trip {
  const trip = createTrip({
    name: 'Cabin weekend', destination: '', region: '', timeZone: 'America/Los_Angeles', currency: 'USD',
    budgetTotal: null, adults: 4, children: 0, flexibility: '',
    dateOptions: [{ label: 'Cabin weekend', start: '2027-01-15', end: '2027-01-17', flightPerPerson: null, flightStatus: 'estimated', notes: '', fixedDates: true }],
  });
  return { ...trip, chosenDateId: trip.dateOptions[0].id, groupToken: 'g1', ...patch };
}

describe('Change the date (D7)', () => {
  it('DATE-03 moves the fixed date to the new days and times, keeping everything else', () => {
    const trip = weekend();
    const moved = withSchedule(trip, { start: '2027-01-22', end: '2027-01-24', startTime: '16:00' });
    expect(scheduleOf(moved)).toEqual({ start: '2027-01-22', end: '2027-01-24', startTime: '16:00', endTime: undefined });
    expect(moved.dateOptions).toHaveLength(1);
    expect(moved.chosenDateId).toBe(trip.chosenDateId);
    expect(moved.name).toBe('Cabin weekend');
  });

  it('DATE-03 treats the same days and times as no change, and any new day or time as a change', () => {
    const was = scheduleOf(weekend())!;
    expect(sameSchedule(was, { start: '2027-01-15', end: '2027-01-17' })).toBe(true);
    expect(sameSchedule(was, { start: '2027-01-15', end: '2027-01-18' })).toBe(false);
    expect(sameSchedule(was, { ...was, startTime: '16:00' })).toBe(false);
  });

  it('DATE-03 asks for both days of a range, and refuses an evening that ends before it starts on one day', () => {
    expect(scheduleError({ start: '2027-01-22', end: '' }, true)).toBe('Pick the first and last day.');
    expect(scheduleError({ start: '', end: '' }, false)).toBe('Pick the new date.');
    expect(scheduleError({ start: '2027-01-22', end: '2027-01-22', startTime: '21:00', endTime: '18:00' }, true))
      .toBe('Choose a later end date or switch to a single evening.');
    expect(scheduleError({ start: '2027-01-22', end: '2027-01-22', startTime: '21:00', endTime: '01:00' }, false)).toBeNull();
  });

  it('DATE-03 offers Change the date until the Venture starts, in its time zone', () => {
    const trip = weekend();
    // 2027-01-15 00:00 in Los Angeles is 08:00 UTC.
    expect(canChangeDate(trip, Date.parse('2027-01-15T07:59:00Z'))).toBe(true);
    expect(canChangeDate(trip, Date.parse('2027-01-15T08:00:00Z'))).toBe(false);
    expect(canChangeDate({ ...trip, chosenDateId: null }, Date.parse('2026-12-23T00:00:00Z'))).toBe(false);
  });

  it('CREW-08 offers Let back in until the start, or through the first day without a start time', () => {
    const at = (iso: string) => Date.parse(iso);
    // 2027-01-15 23:59 in Los Angeles is 07:59 UTC the next day.
    expect(canLetBackIn(weekend(), at('2027-01-16T07:58:00Z'))).toBe(true);
    expect(canLetBackIn(weekend(), at('2027-01-16T07:59:00Z'))).toBe(false);
    const dinner = withSchedule(weekend(), { start: '2027-01-15', end: '2027-01-15', startTime: '19:00' });
    expect(canLetBackIn(dinner, at('2027-01-16T02:59:00Z'))).toBe(true);
    expect(canLetBackIn(dinner, at('2027-01-16T03:00:00Z'))).toBe(false);
  });

  it('CREW-08 offers Change the RSVP date from the first invitation until the last chance to RSVP', () => {
    const at = (iso: string) => Date.parse(iso);
    const trip = weekend({ rsvpBy: '2026-12-28T23:59' });
    expect(canChangeRsvpBy(trip, at('2026-12-23T20:00:00Z'))).toBe(true);
    // Passed, and three days or less before the start: the start is still a later deadline.
    expect(canChangeRsvpBy(trip, at('2027-01-14T20:00:00Z'))).toBe(true);
    expect(canChangeRsvpBy({ ...trip, rsvpBy: '2027-01-15T23:59' }, at('2027-01-14T20:00:00Z'))).toBe(false);
    expect(canChangeRsvpBy(trip, at('2027-01-16T08:00:00Z'))).toBe(false);
    expect(canChangeRsvpBy(weekend(), at('2026-12-23T20:00:00Z'))).toBe(false);
    expect(canChangeRsvpBy({ ...trip, cancelledAt: '2026-12-22T00:00:00Z' }, at('2026-12-23T20:00:00Z'))).toBe(false);
  });

  it('CREW-08 a new RSVP by keeps the date, and never hides news still waiting to be shared', () => {
    const trip = weekend({ rsvpBy: '2026-12-28T23:59' });
    const moved = withRsvpBy(trip, '2027-01-02T23:59', true);
    expect([moved.dateOptions, moved.unsharedChange]).toEqual([trip.dateOptions, { kind: 'rsvp' }]);
    expect(changeMessage(moved, 'rsvp', 'en-US')).toBe('The RSVP date for Cabin weekend is now Sat, Jan 2. Count you in?');
    expect(withRsvpBy(trip, '2027-01-02T23:59', false).unsharedChange).toBeUndefined();
    expect(withRsvpBy({ ...trip, unsharedChange: { kind: 'locked' } }, '2027-01-02T23:59', true).unsharedChange).toEqual({ kind: 'locked' });
  });

  it('DATE-03 asks to share only when the Crew may have the link: shared before, or someone joined', () => {
    expect(crewMayHaveLink(weekend(), 0)).toBe(false);
    expect(crewMayHaveLink(weekend({ cardTheme: 'storm' }), 0)).toBe(true);
    expect(crewMayHaveLink(weekend(), 2)).toBe(true);
    expect(crewMayHaveLink(weekend({ groupToken: undefined, cardTheme: 'storm' }), 2)).toBe(false);
  });

  it('DATE-03 shares a short message with the new dates and RSVP by (Dot, December 23)', () => {
    const moved = withSchedule(weekend({ rsvpBy: '2026-12-30T23:59' }), { start: '2027-01-22', end: '2027-01-24' });
    expect(changeMessage(moved, 'date', 'en-US'))
      .toBe('Cabin weekend has a new date: Fri, Jan 22 – Sun, Jan 24. Count you in? Respond by Wed, Dec 30.');
    const dinner = withSchedule(weekend({ name: 'Holiday dinner', rsvpBy: '2026-12-30T23:59' }), { start: '2027-01-22', end: '2027-01-22', startTime: '19:00' });
    expect(changeMessage(dinner, 'date', 'en-US'))
      .toBe('Holiday dinner has a new date: Fri, Jan 22, 7:00 PM. Count you in? Respond by Wed, Dec 30.');
  });

  it('LAUNCH-03 shares new proposed dates with the Opt in by day', () => {
    const open: Trip = {
      ...weekend(), chosenDateId: null,
      availability: { earliestDeparture: '2027-02-05', latestReturn: '2027-02-14', preferredRanges: [], excludedRanges: [], optInBy: '2026-12-30T18:00' },
    };
    expect(changeMessage(open, 'proposed', 'en-US'))
      .toBe('Cabin weekend has new dates to choose from. Pick the ones that work for you by Wed, Dec 30.');
  });
});
