import { describe, expect, it } from 'vitest';
import { addDays, addMonths, monthSpan, monthWeeks, monthsFrom } from './calendarDays';

describe('calendar day helpers', () => {
  it('adds days across month and year ends in plain dates', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('counts months forward across years', () => {
    expect(addMonths('2026-11', 3)).toBe('2027-02');
    expect(monthsFrom('2026-12', 3)).toEqual(['2026-12', '2027-01', '2027-02']);
    expect(monthSpan('2026-12', '2027-02')).toBe(3);
    expect(monthSpan('2027-02', '2026-12')).toBe(0);
  });

  it('lays a month out as Sunday-first weeks, optionally only the weeks that hold given days', () => {
    const weeks = monthWeeks('2027-05');
    expect(weeks).toHaveLength(6);
    expect(weeks[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(weeks[0][6]).toBe('2027-05-01');
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(monthWeeks('2027-05', new Set(['2027-05-12']))).toEqual([weeks[2]]);
  });
});
