import { useId, useRef, useState, type FormEvent } from 'react';
import { CalendarClock, ChevronDown } from 'lucide-react';
import type { CrewMember } from '../cloud/crew';
import { crewMayHaveLink, withRsvpBy } from '../domain/dateChange';
import { peopleIn } from '../domain/crewAnswer';
import { rsvpByChoice, rsvpByFor, rsvpBySettled, shortDate } from '../domain/share';
import type { Trip } from '../domain/types';
import { useStoreActions } from '../state/store';
import { Reveal } from './Reveal';
import { RsvpByField } from './RsvpByField';

interface Props {
  trip: Trip;
  /** The Crew, people who didn't respond in time left out. */
  members: CrewMember[];
  /** How many people the earlier **RSVP by** already closed out. */
  missed: number;
  /** After a save; `step` is true when **Let your Crew know** has just appeared for it. */
  onSaved: (step: boolean) => void;
}

/**
 * **Change the RSVP date** (CREW-08; Dot, December 30, 2026): a new **RSVP by** on a launched
 * Venture whose own date stays put, so nobody's answer resets. It can move earlier or later, and
 * after it has passed a new day opens RSVPs again.
 */
export function ChangeRsvpDate({ trip, members, missed, onSaved }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    row.current?.focus();
  };
  return (
    <div className="board-brief">
      <button ref={row} type="button" className="list-row" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <CalendarClock size={18} aria-hidden />Change the RSVP date<small>{shortDate(trip.rsvpBy!)}</small><ChevronDown size={18} aria-hidden />
      </button>
      <Reveal id={id} open={open} lazy>
        <RsvpDateForm {...{ trip, members, missed }} onCancel={close} onSaved={(step) => {
          if (step) setOpen(false);
          else close();
          onSaved(step);
        }} />
      </Reveal>
    </div>
  );
}

function RsvpDateForm({ trip, members, missed, onCancel, onSaved }: Props & { onCancel: () => void }) {
  const { saveChange } = useStoreActions();
  const [day, setDay] = useState(trip.rsvpBy!.slice(0, 10));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const choice = rsvpByChoice(trip)!;
  const passed = !rsvpBySettled(trip);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const rsvpBy = rsvpByFor(trip, day);
    if (!rsvpBy) return setError(`Pick a day from ${shortDate(choice.today)} to ${shortDate(choice.latest)}.`);
    if (rsvpBy === trip.rsvpBy) return onCancel();
    setError('');
    setSaving(true);
    const invited = crewMayHaveLink(trip, peopleIn(members) + missed);
    try {
      await saveChange(trip, (t) => withRsvpBy(t, rsvpBy, invited));
      onSaved(invited && !trip.unsharedChange);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <form className="stack-sm" aria-label="Change the RSVP date" noValidate onSubmit={(e) => void save(e)}
      onKeyDown={(e) => { if (e.key === 'Escape' && !saving) onCancel(); }}>
      {passed && <p className="board-local">RSVPs closed {shortDate(trip.rsvpBy!)}. {choice.atStart ? 'Saving opens' : 'A new day opens'} them again.</p>}
      <RsvpByField choice={choice} day={day} onChange={(d) => { setDay(d); setError(''); }}
        hint={`Up to ${shortDate(choice.latest)}, three days before the Venture starts.`} />
      {missed > 0 && <p className="board-local">
        {missed === 1 ? '1 person' : `${missed} people`} didn’t respond in time. To let them RSVP, tap <strong>Let back in</strong> on <strong>Who</strong>.
      </p>}
      {error && <p className="board-local" role="alert">{error}</p>}
      <div className="board-actions">
        <button className="btn btn-primary btn-small" type="submit" disabled={saving} aria-busy={saving}>Save RSVP date</button>
        <button className="btn btn-ghost btn-small" type="button" disabled={saving} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
