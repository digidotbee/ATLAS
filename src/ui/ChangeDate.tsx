import { useEffect, useRef, useState, type FormEvent } from 'react';
import { crewMayHaveLink, sameSchedule, scheduleError, scheduleOf, scheduleText, withSchedule, type Schedule } from '../domain/dateChange';
import { endsNextDay } from '../domain/newTrip';
import { rsvpByChoice, rsvpByFor, shortDate } from '../domain/share';
import type { Trip } from '../domain/types';
import { useStoreActions } from '../state/store';
import { CalendarPicker } from './CalendarPicker';
import { Field, formatLocalTime } from './common';
import { TimeRangePicker } from './TimeRangePicker';

interface Props {
  trip: Trip;
  /** How many people are in the Crew, and how many of them have RSVPed to the current date. */
  crew: number;
  answered: number;
  /** Closes the panel; `saved` is true once a new date is saved. */
  onClose: (saved: boolean) => void;
}

/**
 * **Change the date** (D7, DATE-03): one panel with the new dates and times, the date being changed
 * ringed on the calendar, and a new **RSVP by** under CREW-08's rules when the Crew may have the
 * link. **Save new date** saves the dates and the deadline together; the database sends every RSVP
 * back to pending in the same save, and a second tap changes nothing more. Then **Let your Crew
 * know** follows on the Plan Board.
 */
export function ChangeDate({ trip, crew, answered, onClose }: Props) {
  const { saveChange } = useStoreActions();
  const was = scheduleOf(trip)!;
  const [multi, setMulti] = useState(was.start !== was.end);
  const [start, setStart] = useState(was.start);
  const [end, setEnd] = useState(was.end);
  const [startTime, setStartTime] = useState(was.startTime ?? '');
  const [endTime, setEndTime] = useState(was.endTime ?? '');
  const [draftDay, setDraftDay] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const next: Schedule = { start, end: multi ? end : start, startTime: startTime || undefined, endTime: endTime || undefined };
  const complete = scheduleError(next, multi) === null;
  const changed = complete && !sameSchedule(next, was);
  const moved = withSchedule(trip, next);
  const invited = crewMayHaveLink(trip, crew);
  const choice = invited && complete ? rsvpByChoice(moved) : null;
  const rsvpDay = draftDay ?? choice?.suggested ?? '';
  const rsvpBy = choice ? rsvpByFor(moved, rsvpDay) : null;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const problem = scheduleError(next, multi);
    if (problem) return setError(problem);
    if (!changed) return onClose(false);
    if (invited && !rsvpBy) {
      return setError(choice ? `Pick an RSVP by day from ${shortDate(choice.today)} to ${shortDate(choice.latest)}.` : 'Pick the new date.');
    }
    setError('');
    setSaving(true);
    try {
      await saveChange(trip, (t) => ({
        ...withSchedule(t, next),
        // A Venture nobody has been sent asks for RSVP by when it's first shared (CREW-08).
        rsvpBy: invited ? rsvpBy ?? undefined : undefined,
        unsharedChange: invited ? { kind: 'date' } : t.unsharedChange,
      }));
      onClose(true);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <form className="change-date stack-sm" aria-labelledby={`change-date-${trip.id}`} onSubmit={(e) => void save(e)}
      onKeyDown={(e) => { if (e.key === 'Escape' && !saving) onClose(false); }}>
      <h2 id={`change-date-${trip.id}`} ref={heading} tabIndex={-1}>Change the date</h2>
      {changed
        ? <p className="change-date-when"><strong>{scheduleText(next)}</strong><br /><span className="board-local">Was {scheduleText(was)}</span></p>
        : <p className="board-local">Now {scheduleText(was)}. Pick the new date on the calendar.</p>}
      <label className="single-day-checkbox">
        <input type="checkbox" checked={!multi} onChange={(e) => {
          setMulti(!e.target.checked);
          if (!e.target.checked && end < start) setEnd(start);
        }} />
        <span>Single day / evening</span>
      </label>
      <CalendarPicker
        label="New date"
        showLabel={false}
        mode={multi ? 'range' : 'single'}
        start={start}
        end={multi ? end : ''}
        startLabel="Start date"
        endLabel="End date"
        was={was}
        onChange={(day, last = '') => {
          setStart(day);
          setEnd(multi ? last : day);
          setDraftDay(null);
          setError('');
        }}
      />
      <TimeRangePicker startTime={startTime} endTime={endTime} onChange={(t) => { setStartTime(t.startTime); setEndTime(t.endTime); }} />
      {!multi && endsNextDay(next) && <p className="board-local" role="status">Ends {formatLocalTime(endTime)} the next day.</p>}
      {choice && (choice.atStart
        ? <p className="board-local">Your Crew can respond until it starts, {shortDate(choice.suggested)}.</p>
        : <Field label="RSVP by" hint="Seven days from today unless you change it, and no later than three days before the Venture starts.">
          <input type="date" value={rsvpDay} min={choice.today} max={choice.latest} onChange={(e) => setDraftDay(e.target.value)} />
        </Field>)}
      {changed && answered > 0 && (
        <p className="board-local change-date-warning">
          {answered === 1 ? '1 person has answered.' : `${answered} people have answered.`} When you save, everyone is asked to RSVP again.
        </p>
      )}
      {error && <p className="board-local" role="alert">{error}</p>}
      <div className="board-actions">
        <button className="btn btn-primary btn-small" type="submit" disabled={saving} aria-busy={saving}>Save new date</button>
        <button className="btn btn-ghost btn-small" type="button" disabled={saving} onClick={() => onClose(false)}>Cancel</button>
      </div>
    </form>
  );
}
