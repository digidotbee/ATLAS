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

  it('starts at this month, marks the selected day, and disables past days', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 4, 15, 12));
    const onChange = vi.fn();
    const { container } = render(<CalendarPicker label="Date" mode="single" start="2027-08-03" onChange={onChange} />);

    const titles = [...container.querySelectorAll('.mc-month-title')].map((h) => h.textContent);
    expect(titles[0]).toBe('May 2027');
    expect(titles).toContain('August 2027');
    expect(screen.queryByText('April 2027')).toBeNull();
    expect(screen.getByRole('button', { name: selectName('2027-08-03') }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: selectName('2027-05-14') }).hasAttribute('disabled')).toBe(true);
    const today = screen.getByRole('button', { name: selectName('2027-05-15') });
    expect(today.hasAttribute('disabled')).toBe(false);
    expect(today.className).toContain('today');
    fireEvent.click(today);
    expect(onChange).toHaveBeenCalledWith('2027-05-15');
  });

  it('shows a year of months, adds more on request, and always reaches the selection', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 4, 15, 12));
    const { container, unmount } = render(<CalendarPicker label="Date" mode="single" start="" onChange={vi.fn()} />);
    expect(container.querySelectorAll('.mc-month')).toHaveLength(13);
    fireEvent.click(screen.getByRole('button', { name: 'Show more months' }));
    expect(container.querySelectorAll('.mc-month')).toHaveLength(25);
    unmount();

    render(<CalendarPicker label="Date" mode="single" start="2030-02-14" onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: selectName('2030-02-14') }).getAttribute('aria-pressed')).toBe('true');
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
