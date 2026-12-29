import { describe, expect, it } from 'vitest';
import { peopleLine } from './budgetDisplay';
import { createTrip } from './factory';
import { answerLabel, countsByDay, daysOfRuns, tapDay, weeksToShow } from './crewAnswer';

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

describe('Who and Review dates', () => {
  const weekend = daysOfRuns([{ start: '2027-06-04', end: '2027-06-06' }]);
  it('CREW-09 a name sits beside a short answer: Saturday works', () => {
    expect(answerLabel(['2027-06-05'], weekend)).toBe('Saturday works');
    expect(answerLabel(['2027-06-04', '2027-06-05'], weekend)).toBe('Friday–Saturday work');
    expect(answerLabel(weekend, weekend)).toBe('Every day works');
    expect(answerLabel([], weekend)).toBe('None of these work');
  });

  it('CREW-09 longer proposals use short dates and runs', () => {
    expect(answerLabel(['2027-06-04', '2027-06-05', '2027-06-06', '2027-06-14'], proposed)).toBe('Jun 4–6, Jun 14 work');
  });

  it('CREW-05 Review dates counts each member once on every day they can make', () => {
    const counts = countsByDay([{ days: ['2027-06-05'] }, { days: ['2027-06-05', '2027-06-06'] }, { days: [] }], weekend);
    expect([...counts.values()]).toEqual([0, 2, 1]);
    const three = countsByDay([{ days: ['2027-06-05'], party: 3 }, { days: ['2027-06-05', '2027-06-06'] }], weekend);
    expect([...three.values()]).toEqual([0, 4, 1]);
  });
});

describe('Who a Venture card counts', () => {
  const base = createTrip({ name: 'Cabin weekend', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '', dateOptions: [] });
  it('CREW-05 shows spots filled, and the planning headcount only once the Planner sets it', () => {
    expect(peopleLine(base, null)).toBe('');
    expect(peopleLine({ ...base, maxCrewOptIns: 6 }, 2)).toBe('2 of 6 spots filled');
    expect(peopleLine({ ...base, maxCrewOptIns: 6, headcountSet: true }, 2)).toBe('2 of 6 spots filled · 4 people');
    expect(peopleLine({ ...base, planningHeadcount: 1 }, null)).toBe('1 person');
  });
});
