import { describe, expect, it } from 'vitest';
import { daysOfRuns, tapDay, weeksToShow } from './crewAnswer';

// The PRD example: June 4-14, 2027, with June 9 struck out.
const runs = [{ start: '2027-06-04', end: '2027-06-08' }, { start: '2027-06-10', end: '2027-06-14' }];
const proposed = daysOfRuns(runs);

describe('The Crew availability calendar', () => {
  it('CREW-06 shows only the weeks of June that hold proposed days', () => {
    const [june] = weeksToShow(proposed);
    expect(june.month).toBe('2027-06');
    expect(june.weeks.map((w) => w.filter(Boolean)[0])).toEqual(['2027-06-01', '2027-06-06', '2027-06-13']);
  });

  it('CREW-06 the first and last tap select a range, skipping a struck day; a second tap clears one day', () => {
    let a = tapDay({ selected: [], pending: null }, '2027-06-07', proposed);
    expect(a.pending).toBe('2027-06-07');
    a = tapDay(a, '2027-06-11', proposed);
    expect(a.selected).toEqual(['2027-06-07', '2027-06-08', '2027-06-10', '2027-06-11']);
    a = tapDay(a, '2027-06-08', proposed);
    expect(a.selected).toEqual(['2027-06-07', '2027-06-10', '2027-06-11']);
    // Taps outside the selection add another range, or a single day with two taps.
    a = tapDay(tapDay(a, '2027-06-14', proposed), '2027-06-14', proposed);
    expect(a.selected).toEqual(['2027-06-07', '2027-06-10', '2027-06-11', '2027-06-14']);
  });

  it('CREW-06 Available every day, then June 12, saves June 4-8, 10, 11, 13 and 14', () => {
    const a = tapDay({ selected: proposed, pending: null }, '2027-06-12', proposed);
    expect(a.selected).toEqual(['2027-06-04', '2027-06-05', '2027-06-06', '2027-06-07', '2027-06-08', '2027-06-10', '2027-06-11', '2027-06-13', '2027-06-14']);
  });
});
