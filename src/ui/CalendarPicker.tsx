import { useState } from 'react';
import { dateWithYear } from '../domain/calendarDays';
import { heatOf } from '../domain/crewAnswer';
import { formatDate, todayISO } from './common';
import { HeatKeys } from './CrewCalendar';
import { MonthCalendar, useMonthWindow, type DayLook } from './MonthCalendar';

type CalendarMode = 'single' | 'range';

interface CalendarPickerProps {
  label: string;
  showLabel?: boolean;
  mode: CalendarMode;
  start: string;
  end?: string;
  startLabel?: string;
  endLabel?: string;
  /** The date being changed, ringed so it stays in view (Change the date, D7). */
  was?: { start: string; end: string };
  /** How many people can make each day they were asked about, shown under the date (D7's heat map). */
  counts?: { byDay: Map<string, number>; total: number };
  onChange: (start: string, end?: string) => void;
}

/**
 * Picks one day or a range on the shared month grid, starting at the selection's month (or this
 * month); see `useMonthWindow`. Past days can't be picked.
 */
export function CalendarPicker({ label, showLabel = true, mode, start, end = '', startLabel = 'Start', endLabel = 'End', was, counts, onChange }: CalendarPickerProps) {
  const today = todayISO();
  const [activePart, setActivePart] = useState<'start' | 'end'>(() => (mode === 'range' && start && !end ? 'end' : 'start'));
  const shown = useMonthWindow([start, end]);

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
    const before = !!was && day >= was.start && day <= (was.end || was.start);
    const count = counts?.byDay.get(day);
    return {
      kind: day < today ? 'past' : 'pick',
      label: `Select ${dateWithYear(day)}${before ? ' (current date)' : ''}${count === undefined ? '' : `, ${count} of ${counts!.total} can make it`}`,
      band: inRange && start !== end,
      solid: isStart || isEnd,
      was: before,
      // Over the counts, a picked day is ringed, as on Review dates, so it can't pass for a full one.
      ...(counts && (isStart || isEnd) ? { solid: false, current: true, pressed: true } : {}),
      ...(count === undefined ? {} : { sub: String(count), heat: heatOf(count, counts!.total) }),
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
        months={shown.months}
        look={look}
        onTap={selectDate}
        onMore={shown.onMore}
        onEarlier={shown.onEarlier}
      />
      {counts && <p className="crew-legend"><HeatKeys />{start && <span><span className="crew-key ringed" aria-hidden="true" />Your pick</span>}</p>}
    </div>
  );
}
