import { useMemo, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, Check, ChevronRight, MapPin, Pencil, UsersRound } from 'lucide-react';
import { chosenDate, nightsBetween, travelerCount } from '../domain/budget';
import { endsNextDay } from '../domain/newTrip';
import { timeZoneOptions, ventureTimeZone } from '../domain/timeZone';
import { BudgetPill } from './BudgetTab';
import { Field } from './common';
import { href } from './router';
import type { TabProps } from './TripView';
import { whenText } from './VentureCard';

type Part = 'place' | 'schedule' | 'crew';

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

function Editor({ trip, update, part, close }: TabProps & { part: Part; close: () => void }) {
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
  const fixed = date && !trip.availability && !date.fromWindowId;
  const [start, setStart] = useState(date?.start ?? '');
  const [end, setEnd] = useState(date?.end ?? '');
  const [multi, setMulti] = useState(start !== end);
  const [startTime, setStartTime] = useState(date?.startTime ?? '');
  const [endTime, setEndTime] = useState(date?.endTime ?? '');
  const [error, setError] = useState('');
  const times = { start, end: multi ? end : start, startTime: startTime || undefined, endTime: endTime || undefined };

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
      if (fixed && nightsBetween(times.start, times.end) === null) return setError('Check the start and end dates.');
      if (fixed && multi && endsNextDay(times)) return setError('Choose a later end date or switch to a single evening.');
      update(t => ({ ...t, timeZone: zone,
        dateOptions: t.dateOptions.map(d => fixed && d.id === date.id && d.id === t.chosenDateId
          ? { ...d, ...times, fixedDates: true } : d) }));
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
        <details open={!!trip.region}>
          <summary>More about the area</summary>
          <Field label="Area (optional)"><input value={region} onChange={e => setRegion(e.target.value)} /></Field>
        </details>
      </>}
      {part === 'crew' && <>
        <h2>How many people are you planning for?</h2>
        <Field label="People" hint="Include yourself. This estimate helps with the budget and doesn’t change RSVPs.">
          <input autoFocus type="number" aria-label="Planning headcount" inputMode="numeric" required min={1} max={2147483647}
            step={1} value={people} onChange={e => setPeople(e.target.value)} />
        </Field>
      </>}
      {part === 'schedule' && <>
        {fixed ? <>
          <div className="detail-pair">
            <Field label={multi ? 'Start date' : 'Date'}><input autoFocus type="date" required value={start} onChange={e => setStart(e.target.value)} /></Field>
            {multi && <Field label="End date"><input type="date" required min={start} value={end} onChange={e => setEnd(e.target.value)} /></Field>}
          </div>
          <label className="board-line"><input type="checkbox" checked={multi} onChange={e => {
            setMulti(e.target.checked);
            if (end < start) setEnd(start);
          }} />More than one day</label>
          <div className="detail-pair">
            <Field label="Starts"><input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} /></Field>
            <Field label="Ends"><input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} /></Field>
          </div>
          {!multi && endsNextDay(times) && <p className="small">Ends the next day.</p>}
        </> : <a className="board-link" href={href({ page: 'trip', id: trip.id, tab: 'dates' })}>Review dates</a>}
        {editingZone ? <ZonePicker zone={zone} change={setZone} /> :
          <button type="button" className="board-link" onClick={() => setEditingZone(true)}>Change time zone · {zone.replaceAll('_', ' ')}</button>}
      </>}
      {error && <p role="alert">{error}</p>}
      <div className="board-actions">
        <button className="btn btn-primary" type="submit">Save changes</button>
        <button className="btn btn-ghost" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

export function VentureDetails({ trip, update }: TabProps) {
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
    <section className="venture-details" aria-label="Venture details">
      <div className="board-meta">
        <span className="board-label">Venture details</span>
        {!part && <a className="board-link" href={href({ page: 'trip', id: trip.id, tab: 'plan' })}><Check size={17} aria-hidden />Done</a>}
      </div>
      <div className="detail-name">
        <h1>{trip.name}</h1>
        {!part && <button type="button" className="board-tool" {...open('place', 'Rename Venture')}><Pencil size={17} aria-hidden /></button>}
      </div>
      {part ? <Editor {...{ trip, update, part }} close={() => {
        setPart(null);
        requestAnimationFrame(() => trigger.current?.focus());
      }} /> : <>
        {details.map(({ key, icon: Icon, text, label }) => (
          <button key={key} type="button" className="detail-row" {...open(key, label)} aria-label={label + ' · ' + text}>
            <Icon size={18} aria-hidden /><span>{text}</span><ChevronRight size={16} aria-hidden />
          </button>
        ))}
        <div className="board-actions"><BudgetPill trip={trip} active={false} /></div>
      </>}
    </section>
  );
}
