import { describe, expect, it } from 'vitest';
import {
  addRange,
  lengthLabel,
  MAX_PROPOSAL_DAYS,
  proposalAvailability,
  proposalErrors,
  proposalOf,
  proposedDays,
  proposedRuns,
  removeRun,
  runsOf,
  struckDays,
  toggleDay,
  type Proposal,
} from './proposal';

// The PRD's example: June 4–14, 2027, with June 9 struck out.
const june: Proposal = { ranges: [{ start: '2027-06-04', end: '2027-06-14' }], struck: ['2027-06-09'] };

describe('proposed dates (D5)', () => {
  it('LAUNCH-03 a struck day splits a range into two runs', () => {
    expect(proposedDays(june)).toHaveLength(10);
    expect(runsOf(proposedDays(june))).toEqual([
      { start: '2027-06-04', end: '2027-06-08' },
      { start: '2027-06-10', end: '2027-06-14' },
    ]);
    expect(struckDays(june)).toEqual(['2027-06-09']);
  });

  it('LAUNCH-03 the Planner can propose more than one range, and overlapping ranges merge', () => {
    const two = addRange(addRange({ ranges: [], struck: [] }, { start: '2027-06-04', end: '2027-06-06' }), { start: '2027-06-20', end: '2027-06-18' });
    expect(two.ranges).toEqual([{ start: '2027-06-04', end: '2027-06-06' }, { start: '2027-06-18', end: '2027-06-20' }]);
    const merged = addRange(two, { start: '2027-06-06', end: '2027-06-17' });
    expect(runsOf(proposedDays(merged))).toEqual([{ start: '2027-06-04', end: '2027-06-20' }]);
  });

  it('LAUNCH-03 striking toggles, and adding a range again proposes struck days', () => {
    const struck = toggleDay(june, '2027-06-05');
    expect(struckDays(struck)).toEqual(['2027-06-05', '2027-06-09']);
    expect(struckDays(toggleDay(struck, '2027-06-05'))).toEqual(['2027-06-09']);
    expect(struckDays(addRange(june, { start: '2027-06-09', end: '2027-06-09' }))).toEqual([]);
  });

  it('LAUNCH-03 removing a run keeps the rest of the proposal', () => {
    const left = removeRun(june, { start: '2027-06-04', end: '2027-06-08' });
    expect(runsOf(proposedDays(left))).toEqual([{ start: '2027-06-10', end: '2027-06-14' }]);
    expect(proposedDays(removeRun(left, { start: '2027-06-10', end: '2027-06-14' }))).toEqual([]);
    expect(removeRun(left, { start: '2027-06-10', end: '2027-06-14' }).ranges).toEqual([]);
  });

  it('LAUNCH-03 launch needs at least one proposed day', () => {
    expect(proposalErrors({ ranges: [], struck: [] }, null)).toEqual(['Propose at least one day.']);
    expect(proposalErrors({ ranges: [{ start: '2027-06-04', end: '2027-06-04' }], struck: ['2027-06-04'] }, null)).toEqual(['Propose at least one day.']);
    expect(proposalErrors(june, null)).toEqual([]);
  });

  it(`LAUNCH-03 the proposal spans at most ${MAX_PROPOSAL_DAYS} days, first proposed day to last`, () => {
    const ok = { ranges: [{ start: '2027-01-01', end: '2027-01-01' }, { start: '2027-04-02', end: '2027-04-02' }], struck: [] };
    expect(proposalErrors(ok, null)).toEqual([]); // Jan 1 to Apr 2, 2027 is 92 days
    const long = { ranges: [{ start: '2027-01-01', end: '2027-01-01' }, { start: '2027-04-03', end: '2027-04-03' }], struck: [] };
    expect(proposalErrors(long, null)).toEqual(['Proposed dates can span at most 92 days. These span 93.']);
  });

  it('LAUNCH-03 with a length set, one unbroken run must hold a stretch of that length', () => {
    expect(proposalErrors(june, 0)).toEqual([]);
    expect(proposalErrors(june, 4)).toEqual([]); // 4 nights need 5 days: June 4–8
    expect(proposalErrors(june, 5)).toEqual(['For 5 nights, propose at least 6 days in a row.']);
  });

  it('LAUNCH-03 names the length: One day or evening, or N nights', () => {
    expect(lengthLabel(null)).toBe('');
    expect(lengthLabel(0)).toBe('One day or evening');
    expect(lengthLabel(1)).toBe('1 night');
    expect(lengthLabel(3)).toBe('3 nights');
  });

  it('LAUNCH-03 saves the outer span and the gaps, so older date tools read the same days', () => {
    const two = addRange(june, { start: '2027-06-20', end: '2027-06-21' });
    const availability = proposalAvailability(two, 2, '2027-05-01T18:00');
    expect(availability).toMatchObject({
      earliestDeparture: '2027-06-04',
      latestReturn: '2027-06-21',
      excludedRanges: [{ start: '2027-06-09', end: '2027-06-09' }, { start: '2027-06-15', end: '2027-06-19' }],
      struckDays: ['2027-06-09'],
      lengthNights: 2,
      optInBy: '2027-05-01T18:00',
    });
    expect(proposalOf(availability)).toEqual({ ranges: two.ranges, struck: ['2027-06-09'] });
    expect(proposedRuns(availability)).toHaveLength(3);
  });

  it('reads a Venture saved before M2 as one window', () => {
    const older = { earliestDeparture: '2027-05-21', latestReturn: '2027-07-30', preferredRanges: [], excludedRanges: [], idealDuration: '1 weekend' };
    expect(proposalOf(older)).toBeNull();
    expect(proposedRuns(older)).toEqual([{ start: '2027-05-21', end: '2027-07-30' }]);
  });
});
