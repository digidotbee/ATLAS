import { useEffect, useRef, useState, type FormEvent } from 'react';
import { crewMayHaveLink, sameSchedule, scheduleError, scheduleOf, scheduleText, withRsvpBy, withSchedule, type Schedule } from '../domain/dateChange';
import type { CrewMember } from '../cloud/crew';
import { countsByDay, daysOfRuns, peopleIn } from '../domain/crewAnswer';
import { endsNextDay } from '../domain/newTrip';
import { proposedRuns } from '../domain/proposal';
import { rsvpByChoice, rsvpByFor, shortDate } from '../domain/share';
import type { Trip } from '../domain/types';
import { useStoreActions } from '../state/store';
import { CalendarPicker } from './CalendarPicker';
import { formatLocalTime } from './common';
import { RsvpByField } from './RsvpByField';
import { TimeRangePicker } from './TimeRangePicker';

interface Props {
  trip: Trip;
  /** The Crew: how many there are, who has RSVPed to the current date, and the days they offered. */
  members: CrewMember[];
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
export function ChangeDate({ trip, members, onClose }: Props) {
  const crew = peopleIn(members);
  const answered = members.filter((m) => m.rsvp !== null).length;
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
  // A Venture that had proposed dates shows who can make each of those days; any day can be picked.
  const proposed = daysOfRuns(proposedRuns(trip.availability));
  const counts = proposed.length > 0 && members.some((m) => m.answered)
    ? { byDay: countsByDay(members, proposed), total: crew } : undefined;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const next: Schedule = { start, end: multi ? end : start, startTime: startTime || undefined, endTime: endTime || undefined };
  const complete = scheduleError(next, multi) === null;
  const changed = complete && !sameSchedule(next, was);
  const moved = withSchedule(trip, next);
  const invited = crewMayHaveLink(trip, crew);
  const choice = invited && complete ? rsvpByChoice(moved) : null;
  // Until the date itself changes, the field holds the **RSVP by** the Crew has now.
  const rsvpDay = draftDay ?? (changed ? undefined : trip.rsvpBy?.slice(0, 10)) ?? choice?.suggested ?? '';
  const rsvpBy = choice ? rsvpByFor(moved, rsvpDay) : null;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const problem = scheduleError(next, multi);
    if (problem) return setError(problem);
    // Nothing touched, or the day the Crew already has.
    if (!changed && (draftDay === null || rsvpBy === trip.rsvpBy)) return onClose(false);
    if (invited && !rsvpBy) {
      return setError(choice ? `Pick an RSVP by day from ${shortDate(choice.today)} to ${shortDate(choice.latest)}.` : 'Pick the new date.');
    }
    setError('');
    setSaving(true);
    try {
      // A new RSVP by alone keeps everyone's answers (CREW-08).
      if (!changed) await saveChange(trip, (t) => withRsvpBy(t, rsvpBy!, invited));
      else await saveChange(trip, (t) => ({
        ...withSchedule(t, next),
        // A Venture nobody has been sent asks for RSVP by when it's first shared (CREW-08).
        rsvpBy: invited ? rsvpBy ?? undefined : undefined,
        // A locked date the Crew never got is still sent as **Share the date**, not as a change.
        unsharedChange: t.unsharedChange?.kind === 'locked' ? { kind: 'locked' } : invited ? { kind: 'date' } : t.unsharedChange,
        dateShared: undefined,
      }));
      onClose(true);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <form className="change-date proposed-dates stack-sm" aria-labelledby={`change-date-${trip.id}`} onSubmit={(e) => void save(e)}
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
        counts={counts}
        onChange={(day, last = '') => {
          setStart(day);
          setEnd(multi ? last : day);
          setDraftDay(null);
          setError('');
        }}
      />
      <TimeRangePicker startTime={startTime} endTime={endTime} onChange={(t) => { setStartTime(t.startTime); setEndTime(t.endTime); }} />
      {!multi && endsNextDay(next) && <p className="board-local" role="status">Ends {formatLocalTime(endTime)} the next day.</p>}
      {choice && (changed || !choice.atStart) && <RsvpByField choice={choice} day={rsvpDay} onChange={setDraftDay} />}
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
