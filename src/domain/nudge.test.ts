import { describe, expect, it } from 'vitest';
import type { CrewMember } from '../cloud/crew';
import { createTrip } from './factory';
import { nameList, nudgeFor } from './nudge';
import type { Trip } from './types';

const base = (patch: Partial<Trip> = {}): Trip => ({
  ...createTrip({
    name: 'Cabin weekend', destination: '', region: '', timeZone: 'America/Los_Angeles', currency: 'USD',
    budgetTotal: null, adults: 1, children: 0, flexibility: '', dateOptions: [],
  }), groupToken: 'g1', ...patch,
});
const asked = (optInBy: string): Trip['availability'] => ({
  earliestDeparture: '', latestReturn: '', preferredRanges: [], excludedRanges: [], lengthNights: 2, optInBy, proposedRanges: [{ start: '2027-01-15', end: '2027-01-18' }],
});
const voting = (optInBy = '2027-01-08T23:59', patch: Partial<Trip> = {}) => base({
  availability: asked(optInBy), ...patch,
});
const dated = (fixedDates: boolean, patch: Partial<Trip> = {}) => {
  const trip = createTrip({
    name: 'Cabin weekend', destination: '', region: '', timeZone: 'America/Los_Angeles', currency: 'USD', budgetTotal: null, adults: 1, children: 0, flexibility: '',
    dateOptions: [{ label: '', start: '2027-01-22', end: '2027-01-24', flightPerPerson: null, flightStatus: 'estimated', notes: '', fixedDates }],
  });
  return { ...trip, chosenDateId: trip.dateOptions[0].id, groupToken: 'g1', rsvpBy: '2027-01-08T23:59', ...(fixedDates ? {} : { availability: asked('2027-01-02T23:59') }), ...patch } as Trip;
};
const who = (name: string, rsvp: CrewMember['rsvp'] = null, answered = true): CrewMember =>
  ({ id: name, name, loggedIn: false, photoUrl: null, answered, days: [], rsvp });
// The day before the deadline, noon in the Venture's zone.
const NOW = Date.parse('2027-01-07T20:00:00Z');
const nudge = (trip: Trip, members: CrewMember[], now = NOW) => nudgeFor(trip, members, now, 'en-US');

describe('nudgeFor', () => {
  it('CREW-12: before the dates are set, one reminder goes to the whole group', () => {
    expect(nudge(voting(), [who('Sam'), who('Priya'), who('Kai', null, false)])).toEqual({
      key: 'dates:2027-01-08T23:59', title: '2 have answered', deadline: 'Tomorrow is the last day to pick dates.',
      messages: ['Have you picked your dates for Cabin weekend? You have until Fri, Jan 8.', 'Last call for Cabin weekend. Pick your dates by Fri, Jan 8.'],
    });
    expect(nudge(voting(), [who('Sam')])!.title).toBe('1 has answered');
    expect(nudge(voting(), [])!.title).toBe('No one has answered yet');
  });

  it('DATE-02: an answer from before the newest dates doesn’t count yet', () => {
    expect(nudge(voting(), [who('Sam'), { ...who('Priya'), outdated: true }])!.title).toBe('1 has answered');
  });

  it('CREW-12: it shows from two days before the deadline until it passes, by the Venture’s clock', () => {
    const at = (iso: string) => nudge(voting(), [], Date.parse(iso));
    // Jan 8, 11:59 PM in Los Angeles is Jan 9, 07:59 UTC.
    expect(at('2027-01-06T07:59:00Z')).toBeNull();
    expect(at('2027-01-06T08:00:00Z')!.deadline).toBe('Friday is the last day to pick dates.');
    expect(at('2027-01-08T07:59:00Z')!.deadline).toBe('Tomorrow is the last day to pick dates.');
    expect(at('2027-01-09T07:58:00Z')!.deadline).toBe('Today is the last day to pick dates.');
    expect(at('2027-01-09T07:59:00Z')).toBeNull();
  });

  it('CREW-12: before RSVP by, it names who hasn’t confirmed', () => {
    const n = nudge(dated(false), [who('Linda', 'in'), who('Sam'), who('Priya'), who('Kai', 'out')])!;
    expect(n.title).toBe('Sam and Priya haven’t confirmed');
    expect(n.deadline).toBe('Tomorrow is the last day to RSVP.');
    expect(n.messages).toEqual(['Can you make Cabin weekend? RSVP by Fri, Jan 8.', 'Last call for Cabin weekend. RSVP by Fri, Jan 8.']);
    expect(nudge(dated(false), [who('Sam')])!.title).toBe('Sam hasn’t confirmed');
  });

  it('CREW-12: a locked date everyone has answered needs no nudge; a fixed one still invites the rest', () => {
    const all = [who('Linda', 'in'), who('Kai', 'out')];
    expect(nudge(dated(false), all)).toBeNull();
    expect(nudge(dated(true), all)!.title).toBe('2 have answered');
  });

  it('CREW-12: nothing to nudge without a link, without a deadline, or once cancelled', () => {
    expect(nudge(voting(undefined, { groupToken: undefined }), [])).toBeNull();
    expect(nudge(voting(''), [])).toBeNull();
    expect(nudge(voting(undefined, { cancelledAt: '2027-01-06T00:00:00Z' }), [])).toBeNull();
  });

  it('CREW-12: long lists of names stay short', () => {
    expect(nameList(['Sam', 'Priya', 'Kai'])).toBe('Sam, Priya and Kai');
    expect(nameList(['Sam', 'Priya', 'Kai', 'Noa', 'Ray'])).toBe('Sam, Priya and 3 others');
  });
});
