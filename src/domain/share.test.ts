import { describe, expect, it } from 'vitest';
import { createTrip } from './factory';
import { proposalAvailability } from './proposal';
import { dateOrderOf, inviteMessage, rsvpByChoice, rsvpByFor, rsvpBySettled, rsvpClosedReason } from './share';
import { instantOf } from './timeZone';
import type { Trip } from './types';

function fixed(start: string, end = start, startTime?: string): Trip {
  return createTrip({
    name: 'Cabin weekend', destination: '', region: '', timeZone: 'America/Los_Angeles', currency: 'USD',
    budgetTotal: null, adults: 4, children: 0, flexibility: '',
    dateOptions: [{ label: '', start, end, startTime, flightPerPerson: null, flightStatus: 'estimated', notes: '' }],
  });
}
// Saturday, December 12, 2026, noon in Los Angeles.
const now = instantOf('2026-12-12T12:00', 'America/Los_Angeles')!;

describe('Invite your Crew message and RSVP by', () => {
  it('LAUNCH-06 the email for an open date asks the Crew to pick dates by Opt in by, without the link', () => {
    const trip = fixed('2027-01-22');
    trip.dateOptions = [];
    trip.chosenDateId = null;
    trip.availability = proposalAvailability({ ranges: [{ start: '2027-06-04', end: '2027-06-14' }], struck: [] }, 2, '2026-12-11T18:00');
    expect(inviteMessage(trip, 'en-US')).toBe('Cabin weekend? Pick the dates that work for you by Fri, Dec 11.');
  });
  it('LAUNCH-06 the email for a fixed date says when it is and the RSVP by deadline', () => {
    const trip = { ...fixed('2027-01-22', '2027-01-24'), rsvpBy: '2026-12-19T23:59' };
    expect(inviteMessage(trip, 'en-US')).toBe('Cabin weekend is on: Fri, Jan 22 – Sun, Jan 24. Count you in? Respond by Sat, Dec 19.');
  });
  it('CREW-08 RSVP by defaults to seven days later in the Venture time zone', () => {
    expect(rsvpByChoice(fixed('2027-01-22'), now)).toEqual({ today: '2026-12-12', latest: '2027-01-19', suggested: '2026-12-19', atStart: false, timed: false });
    expect(rsvpByFor(fixed('2027-01-22'), '2026-12-19', now)).toBe('2026-12-19T23:59');
  });
  it('CREW-08 RSVP by is no later than three days before the start', () => {
    const trip = fixed('2026-12-17');
    expect(rsvpByChoice(trip, now)?.suggested).toBe('2026-12-14');
    expect(rsvpByFor(trip, '2026-12-15', now)).toBeNull();
    expect(rsvpByFor(trip, '2026-12-11', now)).toBeNull();
    expect(rsvpByFor(trip, '2026-12-14', now)).toBe('2026-12-14T23:59');
  });
  it('CREW-08 when the Venture starts too soon, the start is the deadline', () => {
    const trip = fixed('2026-12-14', '2026-12-14', '19:00');
    expect(rsvpByChoice(trip, now)?.atStart).toBe(true);
    expect(rsvpByFor(trip, '', now)).toBe('2026-12-14T19:00');
    expect(rsvpBySettled({ ...trip, rsvpBy: '2026-12-14T19:00' }, now)).toBe(true);
    expect(rsvpBySettled({ ...trip, rsvpBy: '2026-12-11T23:59' }, now)).toBe(false);
  });
  it('CREW-08 a Venture today with no start time takes RSVPs until the day ends', () => {
    const trip = fixed('2026-12-12');
    const rsvpBy = rsvpByFor(trip, '', now)!;
    expect(rsvpBy).toBe('2026-12-12T23:59');
    expect(rsvpBySettled({ ...trip, rsvpBy }, now)).toBe(true);
    expect(rsvpClosedReason({ ...trip, rsvpBy }, now)).toBeNull();
    const nextDay = instantOf('2026-12-13T00:00', 'America/Los_Angeles')!;
    expect(rsvpBySettled({ ...trip, rsvpBy }, nextDay)).toBe(false);
  });
  it('CREW-08 says why the link is closed: the Venture started, or RSVP by passed', () => {
    expect(rsvpClosedReason({ ...fixed('2026-12-12', '2026-12-12', '09:00'), rsvpBy: '2026-12-12T09:00' }, now)).toMatch(/has started/);
    expect(rsvpClosedReason({ ...fixed('2026-12-14', '2026-12-14', '19:00'), rsvpBy: '2026-12-11T23:59' }, now)).toMatch(/^RSVP by was .*11/);
  });
  it('CREW-07 saves the Planner\'s date order for the card', () => {
    expect(dateOrderOf('en-US')).toBe('month_first');
    expect(dateOrderOf('en-GB')).toBe('day_first');
  });
});
