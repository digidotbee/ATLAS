import { useState } from 'react';
import { nightsBetween } from '../domain/budget';
import { blankDateOption } from '../domain/factory';
import type { DateOption } from '../domain/types';
import { Field, NumberInput } from './common';
import { CalendarPicker } from './CalendarPicker';
import type { TabProps } from './TripView';

/**
 * The Planner's own pick of the final dates, proposed or not. In an account it opens **Lock this
 * time** (`onLock`, DATE-03), so no lock skips **RSVP by**; a Venture saved only in this browser has
 * no Crew to ask and uses the dates at once.
 */
export function ManualDates({ trip, update, onLock }: TabProps & { onLock?: (picked: DateOption) => void }) {
  // A Venture proposed for some nights starts on a range; one day or evening, or no length, on a single day.
  const [single, setSingle] = useState(() => !(trip.availability?.lengthNights ?? 0));
  const [d, setD] = useState(blankDateOption);
  const n = nightsBetween(d.start, d.end);
  return (
    <div className="stack-sm">
      <label className="single-day-checkbox"><input type="checkbox" checked={single} onChange={() => {
        setSingle(!single);
        setD({ ...d, end: single ? '' : d.start, flightPerPerson: null });
      }} /><span>Single day / evening</span></label>
      <div className="grid-2">
        <CalendarPicker
          label="Venture dates"
          mode={single ? 'single' : 'range'}
          start={d.start}
          end={d.end}
          startLabel="Start date"
          endLabel="End date"
          onChange={(start, end = '') => setD({ ...d, start, end: single ? start : end })}
        />
        {!single && <Field label="Airfare per person (optional)">
          <NumberInput value={d.flightPerPerson} onChange={(v) => setD({ ...d, flightPerPerson: v })} aria-label="Manual airfare per person" />
        </Field>}
      </div>
      {!single && n !== null && <p className="small muted">{n} nights</p>}
      <button
        type="button"
        className="btn btn-small"
        disabled={n === null || (!single && n < 1)}
        onClick={() => {
          if (onLock) return onLock({ ...d, end: d.end || d.start });
          const opt = { ...d, fixedDates: true, label: single ? 'One day' : `${n} nights` };
          update((t) => ({ ...t, dateOptions: [...t.dateOptions, opt], chosenDateId: opt.id }));
          setD(blankDateOption());
        }}
      >
        {onLock ? 'Lock this time' : 'Use these dates'}
      </button>
    </div>
  );
}
