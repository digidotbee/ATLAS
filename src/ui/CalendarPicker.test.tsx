import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalendarPicker } from './CalendarPicker';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function selectName(iso: string) {
  const date = new Date(`${iso}T12:00:00Z`);
  return `Select ${date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}`;
}

describe('CalendarPicker', () => {
  it('completes a date range from its selected start', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 4, 10, 12));
    const onChange = vi.fn();
    const { container } = render(<CalendarPicker label="Possible date window" mode="range" start="2027-05-20" end="" onChange={onChange} />);

    expect(container.querySelector('.calendar-selection-range')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: selectName('2027-05-27') }));

    expect(onChange).toHaveBeenCalledWith('2027-05-20', '2027-05-27');
  });

  it('adjusts a range start without discarding its later end date', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 4, 10, 12));
    const onChange = vi.fn();
    render(<CalendarPicker label="Possible date window" mode="range" start="2027-05-20" end="2027-05-27" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: selectName('2027-05-18') }));

    expect(onChange).toHaveBeenCalledWith('2027-05-18', '2027-05-27');
  });

  it('opens on the selected month, with no scroll box of its own, and disables past days', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 4, 15, 12));
    const onChange = vi.fn();
    const { container, unmount } = render(<CalendarPicker label="Date" mode="single" start="2027-08-03" onChange={onChange} />);

    const titles = () => [...container.querySelectorAll('.mc-month-title')].map((h) => h.textContent);
    expect(titles()).toEqual(['August 2027', 'September 2027']);
    expect(container.querySelector('.mc-scroll')).toBeNull();
    expect(screen.getByRole('button', { name: selectName('2027-08-03') }).getAttribute('aria-pressed')).toBe('true');
    // Earlier months come back on request, never before this month.
    fireEvent.click(screen.getByRole('button', { name: 'Show earlier months' }));
    expect(titles()[0]).toBe('May 2027');
    expect(screen.queryByRole('button', { name: 'Show earlier months' })).toBeNull();
    expect(screen.getByRole('button', { name: selectName('2027-05-14') }).hasAttribute('disabled')).toBe(true);
    const today = screen.getByRole('button', { name: selectName('2027-05-15') });
    expect(today.className).toContain('today');
    fireEvent.click(today);
    expect(onChange).toHaveBeenCalledWith('2027-05-15');
    unmount();
  });

  it('shows two months, adds three on request, and draws a far selection without the months between', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 4, 15, 12));
    const { container, unmount } = render(<CalendarPicker label="Date" mode="single" start="" onChange={vi.fn()} />);
    expect(container.querySelectorAll('.mc-month')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Show more months' }));
    expect(container.querySelectorAll('.mc-month')).toHaveLength(5);
    unmount();

    const far = render(<CalendarPicker label="Range" mode="range" start="2031-06-02" end="2031-06-06" onChange={vi.fn()} />);
    expect(far.container.querySelectorAll('.mc-month')).toHaveLength(2);
    expect(screen.getByRole('button', { name: selectName('2031-06-02') }).getAttribute('aria-pressed')).toBe('true');
  });

  it('opens on today when nothing is selected', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 4, 15, 12));
    render(<CalendarPicker label="Date" mode="single" start="" onChange={vi.fn()} />);
    expect(screen.getByText('May 2027')).toBeTruthy();
    expect(screen.getByText('Select a date')).toBeTruthy();
  });

  it('never fills in today as the start: the first pick of an empty range is the start', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 4, 10, 12));
    const onChange = vi.fn();
    render(<CalendarPicker label="Range" mode="range" start="" end="" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: selectName('2027-05-27') }));

    expect(onChange).toHaveBeenCalledWith('2027-05-27', '');
  });

  it('DATE-03: over the counts, the picked day is ringed, so it differs from a day everyone can make', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 4, 10, 12));
    render(<CalendarPicker label="New date" mode="single" start="2027-05-21" onChange={() => {}}
      counts={{ byDay: new Map([['2027-05-20', 4], ['2027-05-21', 1]]), total: 4 }} />);
    const everyone = screen.getByRole('button', { name: `${selectName('2027-05-20')}, 4 of 4 can make it` });
    const picked = screen.getByRole('button', { name: `${selectName('2027-05-21')}, 1 of 4 can make it` });
    expect(everyone.className).toContain('heat-3');
    expect(everyone.className).not.toContain('current');
    expect(picked.className).toContain('current');
    expect(picked.className).not.toContain('solid');
    expect(picked.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Your pick')).toBeTruthy();
  });

  it('shows a past selection on its own month, as one band between solid ends', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 4, 15, 12));
    const { container } = render(<CalendarPicker label="Range" mode="range" start="2027-03-10" end="2027-03-20" onChange={vi.fn()} />);

    expect(container.querySelector('.mc-month-title')?.textContent).toBe('March 2027');
    const day = (iso: string) => screen.getByRole('button', { name: selectName(iso) });
    expect(day('2027-03-10').getAttribute('aria-pressed')).toBe('true');
    expect(day('2027-03-10').className).toContain('solid');
    expect(day('2027-03-20').className).toContain('solid');
    expect(day('2027-03-15').className).not.toContain('solid');
    expect(day('2027-03-15').parentElement?.className).toContain('band');
    expect(day('2027-03-09').parentElement?.className).not.toContain('band');
    // Past days stay unpickable.
    expect(day('2027-03-15').hasAttribute('disabled')).toBe(true);
  });
});
