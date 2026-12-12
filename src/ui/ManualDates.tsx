import { useState } from 'react';
import { nightsBetween } from '../domain/budget';
import { blankDateOption } from '../domain/factory';
import { Field, NumberInput } from './common';
import { CalendarPicker } from './CalendarPicker';
import type { TabProps } from './TripView';

export function ManualDates({ update }: TabProps) {
  const [single, setSingle] = useState(true);
  const [d, setD] = useState(blankDateOption);
  const n = nightsBetween(d.start, d.end);
  return (
    <div className="stack-sm">
      <label><input type="checkbox" checked={single} onChange={() => {
        setSingle(!single);
        setD({ ...d, end: single ? '' : d.start, flightPerPerson: null });
      }} /> Single day / evening</label>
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
          const opt = { ...d, fixedDates: true, label: single ? 'One day' : `${n} nights` };
          update((t) => ({ ...t, dateOptions: [...t.dateOptions, opt], chosenDateId: opt.id }));
          setD(blankDateOption());
        }}
      >
        Use these dates
      </button>
    </div>
  );
}
