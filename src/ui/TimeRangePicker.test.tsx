import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { formatLocalTime } from './common';
import { HALF_HOURS, shiftEnd, TimeRangePicker } from './TimeRangePicker';

afterEach(cleanup);

function Harness({ start = '', end = '' }: { start?: string; end?: string }) {
  const [times, setTimes] = useState({ startTime: start, endTime: end });
  return <>
    <TimeRangePicker {...times} onChange={setTimes} />
    <output data-testid="times">{`${times.startTime}|${times.endTime}`}</output>
  </>;
}
const saved = () => screen.getByTestId('times').textContent;
const select = (label: string) => screen.getByLabelText(label) as HTMLSelectElement;

describe('TimeRangePicker', () => {
  it('LAUNCH-02 keeps times collapsed behind Add times until the Planner asks for them', () => {
    render(<Harness />);
    expect(screen.queryByLabelText('Start time')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add times' }).getAttribute('aria-expanded')).toBe('false');
    expect(saved()).toBe('|');
  });

  it('LAUNCH-02 opening the times fills in 10 AM to 8 PM', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Add times' }));
    expect(saved()).toBe('10:00|20:00');
    expect(select('Start time').value).toBe('10:00');
    expect(select('End time').value).toBe('20:00');
    expect(screen.getByRole('button', { name: /^All day/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('LAUNCH-02 times are picked from half-hour lists, never typed', () => {
    render(<Harness start="10:00" end="20:00" />);
    expect(select('Start time').tagName).toBe('SELECT');
    expect(document.querySelector('input[type="time"]')).toBeNull();
    const values = Array.from(select('End time').options).map(o => o.value);
    expect(values).toEqual(['', ...HALF_HOURS]);
    expect(HALF_HOURS).toHaveLength(48);
    expect(select('End time').options[1].textContent).toBe(formatLocalTime('00:00'));
  });

  it('LAUNCH-02 presets set both times', () => {
    render(<Harness start="10:00" end="20:00" />);
    fireEvent.click(screen.getByRole('button', { name: /^Morning/ }));
    expect(saved()).toBe('09:00|12:00');
    fireEvent.click(screen.getByRole('button', { name: /^Afternoon/ }));
    expect(saved()).toBe('12:00|17:00');
    fireEvent.click(screen.getByRole('button', { name: /^Evening/ }));
    expect(saved()).toBe('18:00|22:00');
    expect(screen.getByRole('button', { name: /^Evening/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /^Morning/ }).getAttribute('aria-pressed')).toBe('false');
  });

  it('LAUNCH-02 Remove times clears both and collapses', () => {
    render(<Harness start="18:00" end="22:00" />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove times' }));
    expect(saved()).toBe('|');
    expect(screen.getByRole('button', { name: 'Add times' })).toBeTruthy();
  });

  it('LAUNCH-02 a start past a same-day end moves the end an hour later; a past-midnight end stays', () => {
    expect(shiftEnd('10:00', '21:00', '20:00')).toBe('22:00');
    expect(shiftEnd('10:00', '23:30', '20:00')).toBe('00:30');
    expect(shiftEnd('10:00', '12:00', '20:00')).toBe('20:00');
    expect(shiftEnd('21:00', '22:00', '01:00')).toBe('01:00');
    expect(shiftEnd('', '09:00', '')).toBe('');
    render(<Harness start="10:00" end="20:00" />);
    fireEvent.change(select('Start time'), { target: { value: '21:00' } });
    expect(saved()).toBe('21:00|22:00');
  });

  it('LAUNCH-02 keeps a saved time that is not on the half hour', () => {
    render(<Harness start="07:15" end="20:00" />);
    expect(select('Start time').value).toBe('07:15');
  });
});
