import { useState } from 'react';
import { dateWithYear, isIsoDay, monthOfDay, monthSpan, monthsFrom } from '../domain/calendarDays';
import { formatDate, todayISO } from './common';
import { MonthCalendar, type DayLook } from './MonthCalendar';

type CalendarMode = 'single' | 'range';

interface CalendarPickerProps {
  label: string;
  showLabel?: boolean;
  mode: CalendarMode;
  start: string;
  end?: string;
  startLabel?: string;
  endLabel?: string;
  onChange: (start: string, end?: string) => void;
}

/** Months shown at first, and added by **Show more months**. */
const FIRST_MONTHS = 13;
const MORE_MONTHS = 12;

/**
 * Picks one day or a range on the shared month grid. Months scroll, starting with this month (or
 * an earlier month that holds the selection, which opens in view). Past days can't be picked.
 */
export function CalendarPicker({ label, showLabel = true, mode, start, end = '', startLabel = 'Start', endLabel = 'End', onChange }: CalendarPickerProps) {
  const today = todayISO();
  const [activePart, setActivePart] = useState<'start' | 'end'>(() => (mode === 'range' && start && !end ? 'end' : 'start'));
  const [count, setCount] = useState(FIRST_MONTHS);
  const thisMonth = monthOfDay(today);
  const first = isIsoDay(start) && monthOfDay(start) < thisMonth ? monthOfDay(start) : thisMonth;
  // Always reach the month of the last chosen day, however far ahead it is.
  const last = [start, end].filter(isIsoDay).sort().pop();
  const months = monthsFrom(first, Math.max(count, last ? monthSpan(first, monthOfDay(last)) : 0));

  function selectDate(value: string) {
    if (value < today) return;
    if (mode === 'single') {
      onChange(value);
    } else if (activePart === 'start' || !start) {
      const nextEnd = end && value <= end ? end : '';
      onChange(value, nextEnd);
      setActivePart(nextEnd ? 'start' : 'end');
    } else if (value < start) {
      onChange(value, '');
      setActivePart('end');
    } else {
      onChange(start, value);
      setActivePart('start');
    }
  }

  const look = (day: string): DayLook => {
    const isStart = day === start;
    const isEnd = mode === 'range' && day === end;
    const inRange = mode === 'range' && Boolean(start && end && day >= start && day <= end);
    return {
      kind: day < today ? 'past' : 'pick',
      label: `Select ${dateWithYear(day)}`,
      band: inRange && start !== end,
      solid: isStart || isEnd,
    };
  };

  return (
    <div className="calendar-picker" role="group" aria-label={label}>
      {showLabel && (
        <div className="calendar-picker-head">
          <strong className="field-label">{label}</strong>
        </div>
      )}
      <div className={`calendar-selection${mode === 'range' ? ' calendar-selection-range' : ''}`} aria-live="polite">
        {mode === 'single' ? (
          <span>{start ? formatDate(start, { month: 'long', day: 'numeric', year: 'numeric' }) : 'Select a date'}</span>
        ) : (
          <>
            <button type="button" className={`calendar-selection-part ${activePart === 'start' ? 'active' : ''}`} aria-pressed={activePart === 'start'} onClick={() => setActivePart('start')}>
              <b>{startLabel}</b>
              {start ? formatDate(start, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select a date'}
            </button>
            <button type="button" className={`calendar-selection-part ${activePart === 'end' ? 'active' : ''}`} aria-pressed={activePart === 'end'} onClick={() => setActivePart('end')}>
              <b>{endLabel}</b>
              {end ? formatDate(end, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select a date'}
            </button>
          </>
        )}
      </div>
      <MonthCalendar
        months={months}
        look={look}
        onTap={selectDate}
        scrollTo={isIsoDay(start) ? start : today}
        onMore={() => setCount((c) => c + MORE_MONTHS)}
      />
    </div>
  );
}
