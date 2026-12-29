import { useMemo, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, Check, ChevronRight, Globe, MapPin, Pencil, UsersRound } from 'lucide-react';
import type { CrewMember } from '../cloud/crew';
import { chosenDate, travelerCount } from '../domain/budget';
import { canCancel } from '../domain/cancel';
import { canChangeDate } from '../domain/dateChange';
import { timeZoneOptions, ventureTimeZone } from '../domain/timeZone';
import { BudgetPill } from './BudgetTab';
import { CancelVenture } from './CancelVenture';
import { Field, todayISO } from './common';
import { ChangeDate } from './ChangeDate';
import { Details, Reveal } from './Reveal';
import { go, href } from './router';
import type { TabProps } from './TripView';
import { whenText } from './VentureCard';

type Part = 'place' | 'schedule' | 'crew' | 'date';

function ZonePicker({ zone, change }: { zone: string; change: (v: string) => void }) {
  const options = useMemo(() => timeZoneOptions(zone), [zone]);
  return (
    <Field label="Time zone" hint="Clock times stay the same if you change the time zone.">
      <select value={zone} onChange={e => change(e.target.value)}>
        {options.map(({ zone: value, label }) => <option key={value} value={value}>{label}</option>)}
      </select>
    </Field>
  );
}

function Editor({ trip, update, part, close, changeDate }: TabProps & { part: Part; close: () => void; changeDate: () => void }) {
  const [name, setName] = useState(trip.name);
  // Launch falls back to the setting for an unnamed Venture. Avoid making the
  // Planner type it twice, while preserving a real place when the title changes.
  const shared = trip.destination === trip.name;
  const [place, setPlace] = useState(shared ? '' : trip.destination);
  const [keepSetting, setKeepSetting] = useState(false);
  const [region, setRegion] = useState(trip.region);
  const [people, setPeople] = useState(String(travelerCount(trip)));
  const [zone, setZone] = useState(ventureTimeZone(trip));
  const [editingZone, setEditingZone] = useState(false);
  const date = chosenDate(trip);
  const dated = !!date && !date.fromWindowId;
  const [error, setError] = useState('');
  function save(event: FormEvent) {
    event.preventDefault();
    if (part === 'place') {
      const title = name.trim();
      if (!title) return setError('Give your Venture a name.');
      const destination = place.trim() || (shared && (title === trip.name || keepSetting) ? trip.destination : '');
      update(t => ({ ...t, name: title, destination, region: region.trim(),
        dateOptions: t.dateOptions.map(d => d.fixedDates && d.label === t.name ? { ...d, label: title } : d) }));
    } else if (part === 'crew') {
      const count = Number(people);
      if (!Number.isSafeInteger(count) || count < 1 || count > 2147483647)
        return setError('Enter a whole number of people, including yourself.');
      update(t => ({ ...t, planningHeadcount: count, headcountSet: true }));
    } else {
      // The dates change only through Change the date, which resets RSVPs (D7).
      update(t => ({ ...t, timeZone: zone }));
    }
    close();
  }
  return (
    <form className="detail-edit stack-sm" onSubmit={save} onKeyDown={e => { if (e.key === 'Escape') close(); }}>
      {part === 'place' && <>
        <Field label="Venture name"><input autoFocus required value={name} onChange={e => setName(e.target.value)} /></Field>
        <Field label="Place (optional)"><input placeholder="A spot or a neighborhood" value={place} onChange={e => setPlace(e.target.value)} /></Field>
        {shared && !place.trim() && name.trim() !== trip.name &&
          <label className="board-line"><input type="checkbox" checked={keepSetting} onChange={e => setKeepSetting(e.target.checked)} />Keep “{trip.destination}” as the place</label>}
        <Details className="board-notes" defaultOpen={!!trip.region} summary="More about the area">
          <Field label="Area (optional)"><input value={region} onChange={e => setRegion(e.target.value)} /></Field>
        </Details>
      </>}
      {part === 'crew' && <>
        <Field label="How many people are you planning for?" hint="Include yourself. This estimate helps with the budget and doesn’t change RSVPs.">
          <input autoFocus type="number" aria-label="Planning headcount" inputMode="numeric" required min={1} max={2147483647}
            step={1} value={people} onChange={e => setPeople(e.target.value)} />
        </Field>
      </>}
      {part === 'schedule' && <div className="list-rows">
        {canChangeDate(trip)
          ? <button type="button" className="list-row" onClick={changeDate} aria-label={`Change the date · ${whenText(trip, 'board')}`}><CalendarDays size={18} aria-hidden />Change the date<small>{whenText(trip, 'board')}</small><ChevronRight size={18} aria-hidden /></button>
          : dated ? <p className="small">The date can’t change once the Venture has started.</p>
          : <a className="list-row" href={href({ page: 'trip', id: trip.id, tab: 'dates' })}><CalendarDays size={18} aria-hidden />Review dates<ChevronRight size={18} aria-hidden /></a>}
        <div>
          <Reveal open={editingZone} lazy><ZonePicker zone={zone} change={setZone} /></Reveal>
          <Reveal open={!editingZone} lazy><button type="button" className="list-row" onClick={() => setEditingZone(true)} aria-label={`Change time zone · ${zone.replaceAll('_', ' ')}`}><Globe size={18} aria-hidden />Change time zone<small>{zone.split('/').pop()!.replaceAll('_', ' ')}</small><ChevronRight size={18} aria-hidden /></button></Reveal>
        </div>
      </div>}
      {error && <p role="alert">{error}</p>}
      <div className="board-actions">
        <button className="btn btn-primary" type="submit">Save changes</button>
        <button className="btn btn-ghost" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

/** Edit Venture (PRD v0.49). `members` is the Crew, for Change the date. */
export function VentureDetails({ trip, update, members = [] }: TabProps & { members?: CrewMember[] }) {
  const [part, setPart] = useState<Part | null>(null);
  const returnLabel = useRef('');
  const trigger = useRef<HTMLButtonElement | null>(null);
  const count = travelerCount(trip);
  const place = [trip.destination !== trip.name && trip.destination, trip.region].filter(Boolean).join(' · ');
  function open(key: Part, label: string) {
    return {
      'aria-label': label,
      ref: (button: HTMLButtonElement | null) => {
        if (button && returnLabel.current === label) trigger.current = button;
      },
      onClick: () => { returnLabel.current = label; setPart(key); },
    };
  }
  const details = [
    { key: 'schedule', icon: CalendarDays, text: whenText(trip, 'board'), label: 'Edit schedule' },
    { key: 'place', icon: MapPin, text: place || 'Add a place', label: 'Edit place' },
    { key: 'crew', icon: UsersRound, text: 'Planning for ' + count + (count === 1 ? ' person' : ' people'), label: 'Edit planning headcount' },
  ] as const;
  return (
    <section className="venture-details" aria-label="Edit Venture">
      <div className="board-meta">
        <span className="board-label">Edit Venture</span>
        {!part && <a className="board-link" href={href({ page: 'trip', id: trip.id, tab: 'plan' })}><Check size={17} aria-hidden />Done</a>}
      </div>
      <div className="detail-name">
        <h1>{trip.name}</h1>
        {!part && <button type="button" className="board-tool" {...open('place', 'Rename Venture')}><Pencil size={17} aria-hidden /></button>}
      </div>
      {part === 'date' ? <ChangeDate trip={trip} members={members} onClose={(saved) => {
        // A new date is shared from the Plan Board, where Let your Crew know waits (D7).
        if (saved) go({ page: 'trip', id: trip.id, tab: 'plan' });
        else setPart('schedule');
      }} /> : part ? <Editor {...{ trip, update, part }} changeDate={() => setPart('date')} close={() => {
        setPart(null);
        requestAnimationFrame(() => trigger.current?.focus());
      }} /> : <div className="list-rows">
        {details.map(({ key, icon: Icon, text, label }) => (
          <button key={key} type="button" className="list-row" {...open(key, label)} aria-label={label + ' · ' + text}>
            <Icon size={18} aria-hidden /><span>{text}</span><ChevronRight size={18} aria-hidden />
          </button>
        ))}
        <BudgetPill trip={trip} />
      </div>}
      {!part && canCancel(trip, todayISO()) && <CancelVenture trip={trip} />}
    </section>
  );
}
