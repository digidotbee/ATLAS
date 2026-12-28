import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { CrewMember } from '../cloud/crew';
import { canChangeDate, scheduleError, scheduleText, withLock, type Schedule } from '../domain/dateChange';
import { endsNextDay } from '../domain/newTrip';
import { rsvpByChoice, rsvpByFor, shortDate } from '../domain/share';
import { stretchOf, stretchSummary } from '../domain/stretches';
import type { DateOption, Trip } from '../domain/types';
import { useStoreActions } from '../state/store';
import { formatLocalTime } from './common';
import { RsvpByField } from './RsvpByField';
import { TimeRangePicker } from './TimeRangePicker';

/** The days to lock, from a best stretch or the Planner's own pick (with its airfare, if any). */
export type Locking = Partial<DateOption> & { start: string; end: string };

/** The button names the dates it locks: **Lock Tue, Dec 29** (Dot, December 23, 2026). */
export const lockLabel = (d: { start: string; end: string }) => `Lock ${scheduleText({ start: d.start, end: d.end })}`;

/**
 * **Lock this date** (DATE-03, CREW-08): the chosen dates with who can make them, optional times
 * (adding one later counts as a new date and asks everyone again) and **RSVP by**, already filled
 * in. Saving puts the dates, the deadline and the move to planning in the account together; the
 * screen moves on only once they're saved, and a failed save changes nothing.
 */
export function LockDate({ trip, picked, members, onClose }: {
  trip: Trip;
  picked: Locking;
  /** The Crew, or null while it loads. */
  members: CrewMember[] | null;
  /** Closes the panel; `saved` is true once the account has the lock. */
  onClose: (saved: boolean) => void;
}) {
  const { saveChange, refreshCloud } = useStoreActions();
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [draftDay, setDraftDay] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const multi = picked.start !== picked.end;
  const next: Schedule = { start: picked.start, end: picked.end, startTime: startTime || undefined, endTime: endTime || undefined };
  const locked = withLock(trip, next, undefined, picked);
  const choice = rsvpByChoice(locked)!;
  const rsvpDay = draftDay ?? choice.suggested;
  const answers = members?.length ?? 0;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const problem = scheduleError(next, multi);
    if (problem) return setError(problem);
    if (!canChangeDate(locked)) {
      return setError(startTime ? 'That start time has passed. Pick a later one.' : 'This starts today. Add a start time so your Crew can respond before it.');
    }
    const rsvpBy = rsvpByFor(locked, rsvpDay);
    if (!rsvpBy) return setError(`Pick an RSVP by day from ${shortDate(choice.today)} to ${shortDate(choice.latest)}.`);
    setError('');
    setSaving(true);
    try {
      await saveChange(trip, (t) => withLock(t, next, rsvpBy, picked, members !== null && answers === 0));
      // Someone may have answered since this page loaded; the account knows.
      await refreshCloud();
      onClose(true);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <form className="card lock-date stack-sm" aria-labelledby={`lock-date-${trip.id}`} onSubmit={(e) => void save(e)}
      onKeyDown={(e) => { if (e.key === 'Escape' && !saving) onClose(false); }}>
      <h2 id={`lock-date-${trip.id}`} ref={heading} tabIndex={-1}>{multi ? 'Lock these dates' : 'Lock this date'}</h2>
      <p className="lock-date-when">
        <strong>{scheduleText(next)}</strong>
        {members && answers > 0 && <><br /><span className="muted small">{stretchSummary(stretchOf(picked, members))}</span></>}
      </p>
      <TimeRangePicker startTime={startTime} endTime={endTime} onChange={(t) => { setStartTime(t.startTime); setEndTime(t.endTime); setError(''); }} />
      {!multi && endsNextDay(next) && <p className="muted small" role="status">Ends {formatLocalTime(endTime)} the next day.</p>}
      <RsvpByField choice={choice} day={rsvpDay} onChange={(day) => { setDraftDay(day); setError(''); }} />
      {members && trip.availability && <p className="muted small">{answers === 0
        ? 'No one has answered yet, so people can still join from your link and RSVP to this date.'
        : `Locking closes voting. ${answers === 1 ? 'The 1 person who answered is' : `The ${answers} people who answered are`} asked to RSVP. Anyone else with your link can RSVP too, while there are spots.`}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button className="btn btn-primary btn-small" type="submit" disabled={saving} aria-busy={saving}>{lockLabel(next)}</button>
        <button className="btn btn-ghost btn-small" type="button" disabled={saving} onClick={() => onClose(false)}>Cancel</button>
      </div>
    </form>
  );
}
