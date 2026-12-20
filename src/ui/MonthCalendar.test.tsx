import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MonthCalendar, type DayLook } from './MonthCalendar';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const picks = (chosen: string[] = []) => (day: string): DayLook => ({ kind: 'pick', label: day, solid: chosen.includes(day) });

describe('MonthCalendar', () => {
  it('is one Tab stop, and arrow, Home and End keys move between days', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2030, 5, 10, 12));
    render(<MonthCalendar label="Days" months={['2030-06']} look={picks(['2030-06-12'])} />);
    const day = (iso: string) => screen.getByRole('button', { name: iso });
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0).map((b) => b.getAttribute('aria-label'))).toEqual(['2030-06-12']);

    day('2030-06-12').focus();
    fireEvent.keyDown(day('2030-06-12'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(day('2030-06-13'));
    fireEvent.keyDown(day('2030-06-13'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(day('2030-06-20'));
    fireEvent.keyDown(day('2030-06-20'), { key: 'ArrowUp' });
    fireEvent.keyDown(day('2030-06-13'), { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(day('2030-06-12'));
    fireEvent.keyDown(day('2030-06-12'), { key: 'End' });
    expect(document.activeElement).toBe(day('2030-06-30'));
    fireEvent.keyDown(day('2030-06-30'), { key: 'Home' });
    expect(document.activeElement).toBe(day('2030-06-01'));
    expect(day('2030-06-01').tabIndex).toBe(0);
  });

  it('joins a range into one band per row, with ends where a week or the range stops', () => {
    const band = new Set(['2030-06-06', '2030-06-07', '2030-06-08', '2030-06-09', '2030-06-10']);
    const look = (day: string): DayLook => ({ kind: 'pick', label: day, band: band.has(day) });
    render(<MonthCalendar months={['2030-06']} look={look} />);
    const cell = (iso: string) => screen.getByRole('button', { name: iso }).parentElement?.className ?? '';
    expect(cell('2030-06-06')).toContain('band-start');
    expect(cell('2030-06-07')).not.toMatch(/band-(start|end)/);
    // June 8, 2030 is a Saturday: the band ends with the row and starts again on Sunday.
    expect(cell('2030-06-08')).toContain('band-end');
    expect(cell('2030-06-09')).toContain('band-start');
    expect(cell('2030-06-10')).toContain('band-end');
    expect(cell('2030-06-11')).not.toContain('band');
  });

  it('shows days that cannot be chosen as named, quieter, non-button days', () => {
    const look = (day: string): DayLook => (day === '2030-06-15' ? { kind: 'pick', label: 'open' } : { kind: 'quiet', label: `${day}, Not proposed` });
    render(<MonthCalendar months={['2030-06']} look={look} onlyWeeksWith={new Set(['2030-06-15'])} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('img', { name: '2030-06-14, Not proposed' }).className).toContain('quiet');
    // Only the week holding June 15 is drawn.
    expect(screen.queryByRole('img', { name: '2030-06-08, Not proposed' })).toBeNull();
  });

  it('gives every cell its own key, even a blank whose position reads like a date', () => {
    // August 2027 starts on a Sunday, so its first blank sits at position 31, after "2027-08-31".
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<MonthCalendar months={['2027-08']} look={picks()} />);
    expect(errors.mock.calls.filter((call) => String(call[0]).includes('same key'))).toEqual([]);
    errors.mockRestore();
  });
});
