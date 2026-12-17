import { describe, expect, it } from 'vitest';
import { compactRange, compactRuns, timeRemaining } from './coverText';

describe('Board cover wording', () => {
  it('LAUNCH-03 drops the year inside the launch year and adds it otherwise', () => {
    expect(compactRange({ start: '2026-12-18', end: '2026-12-22' }, 2026)).toBe('Dec 18 – 22');
    expect(compactRange({ start: '2026-06-28', end: '2026-07-02' }, 2026)).toBe('Jun 28 – Jul 2');
    expect(compactRange({ start: '2026-12-24', end: '2026-12-24' }, 2026)).toBe('Dec 24');
    expect(compactRange({ start: '2027-01-08', end: '2027-01-10' }, 2026)).toBe('Jan 8 – 10, 2027');
    expect(compactRange({ start: '2026-12-30', end: '2027-01-02' }, 2026)).toBe('Dec 30, 2026 – Jan 2, 2027');
    expect(compactRuns([{ start: '2026-12-18', end: '2026-12-20' }, { start: '2026-12-22', end: '2026-12-22' }], 2026)).toBe('Dec 18 – 20 · Dec 22');
  });

  it('LAUNCH-03 the time left to opt in', () => {
    const minute = 60_000, hour = 60 * minute, day = 24 * hour;
    expect(timeRemaining(2 * day + 5 * hour + 3 * minute)).toBe('2 days, 5 hours');
    expect(timeRemaining(day)).toBe('1 day');
    expect(timeRemaining(5 * hour + 12 * minute)).toBe('5 hours, 12 minutes');
    expect(timeRemaining(hour)).toBe('1 hour');
    expect(timeRemaining(12 * minute)).toBe('12 minutes');
    expect(timeRemaining(10_000)).toBe('1 minute');
    expect(timeRemaining(0)).toBeNull();
  });
});
