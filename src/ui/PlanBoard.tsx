import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, NotebookPen, Plus, UsersRound } from 'lucide-react';
import { boardEntries, type BoardAction } from '../domain/board';
import { chosenDate, peopleLine, travelerCount } from '../domain/budget';
import { buildItinerary } from '../domain/itinerary';
import { FOLLOW_UP_QUESTIONS } from '../domain/questions';
import type { Trip } from '../domain/types';
import { useStore } from '../state/store';
import { BoardComposer } from './BoardComposer';
import { BudgetPill } from './BudgetTab';
import { DecisionCard } from './DecisionCard';
import { InviteCrew } from './InviteCrew';
import { useCrewRoster } from './useCrewRoster';
import { VentureGear } from './GearList';
import { LegPanel } from './LegPanel';
import { Field, formatDate, NumberInput } from './common';
import { lengthLabel, proposedRuns } from '../domain/proposal';
import { compactRuns, timeRemaining } from '../domain/coverText';
import { instantOf, ventureTimeZone } from '../domain/timeZone';
import { href } from './router';
import { SyncBadge } from './SyncBadge';
import { TripMenu } from './TripList';
import type { TabProps } from './TripView';
import { VentureDetails } from './VentureDetails';
import { whenText } from './VentureCard';

function duration(trip: Trip, days: number) {
  const date = chosenDate(trip);
  // Duration first (FLOW-02): the proposal's length, or an older Venture's free-text note.
  if (!date) return lengthLabel(trip.availability?.lengthNights) || trip.availability?.idealDuration || 'Dates to decide';
  if (days > 1) return days === 2 ? '1 night' : (days - 1) + ' nights';
  if (date.startTime && date.endTime) {
    const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
    const total = (toMinutes(date.endTime) - toMinutes(date.startTime) + 1440) % 1440;
    const hours = Math.floor(total / 60);
    if (total) return [hours && (hours === 1 ? '1 hour' : hours + ' hours'), total % 60 && (total % 60) + ' min'].filter(Boolean).join(' ');
  }
  return 'One day';
}

/**
 * **Add adults and children** (LAUNCH-04, PRD v0.41): the optional planning headcount, collapsed.
 * It includes the Planner and people attending without a response. Leaving it closed blocks
 * nothing, and it never changes **Max crew opt-ins** or RSVPs.
 */
/** The clock, once a minute, for the time left to opt in. */
function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/**
 * While the date is open (PRD v0.42): the proposed dates without the launch year, a dashed
 * pill that opens Review dates (**Decide which day and time** for a Venture of one day or evening,
 * **Decide which dates** otherwise; PRD v0.43), and the time left to opt in.
 */
function OpenDates({ trip, oneDay }: { trip: Trip; oneDay: boolean }) {
  const now = useMinuteClock();
  const runs = compactRuns(proposedRuns(trip.availability), Number(trip.createdAt.slice(0, 4)));
  const optInBy = trip.availability?.optInBy;
  const instant = optInBy?.includes('T') ? instantOf(optInBy, ventureTimeZone(trip)) : null;
  const left = instant === null ? null : timeRemaining(instant - now);
  return <>
    <a className="budget-pill unset board-decide" href={href({ page: 'trip', id: trip.id, tab: 'dates' })}>
      {oneDay ? 'Decide which day and time' : 'Decide which dates'}{runs ? ` · ${runs}` : ''}
    </a>
    {instant !== null && <p className="board-optin">{left ? 'Remaining time to opt in: ' + left : 'Opting in has closed.'}</p>}
  </>;
}

function Headcount({ trip, update }: TabProps) {
  const [expanded, setExpanded] = useState(false);
  const { adults, children } = trip.travelers;
  const set = (patch: { adults?: number; children?: number }) =>
    update(t => ({ ...t, planningHeadcount: undefined, headcountSet: true, travelers: { ...t.travelers, ...patch } }));
  return (
    <div className="board-brief board-headcount">
      <button type="button" className="board-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <UsersRound size={17} aria-hidden />{expanded ? 'Close adults and children' : 'Add adults and children'}
      </button>
      {expanded && <div className="stack-sm">
        <p className="muted small">Optional. Include yourself and anyone coming who won’t answer the invitation. This helps with the budget and doesn’t change who can join.</p>
        <div className="detail-pair">
          <Field label="Adults"><NumberInput value={adults} min={1} onChange={v => set({ adults: v !== null && v >= 1 ? Math.round(v) : 1 })} aria-label="Adults" /></Field>
          <Field label="Children"><NumberInput value={children} min={0} onChange={v => set({ children: v !== null && v >= 0 ? Math.round(v) : 0 })} aria-label="Children" /></Field>
        </div>
      </div>}
    </div>
  );
}

function Brief({ trip, update }: TabProps) {
  const [expanded, setExpanded] = useState(false);
  const earlier = FOLLOW_UP_QUESTIONS.filter(q => q.id !== 'purpose' && q.id !== 'avoid' && trip.answers[q.id]?.trim());
  const answer = (key: string, value: string) => update(t => ({ ...t, answers: { ...t.answers, [key]: value } }));
  const hasBrief = !!(trip.answers.purpose || trip.answers.avoid || trip.notes || earlier.length);
  return (
    <div className="board-brief">
      <button type="button" className="board-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <NotebookPen size={17} aria-hidden />{expanded ? 'Close brief' : hasBrief ? 'Venture brief' : 'Add a brief'}
      </button>
      {hasBrief && !trip.briefShared && <p className="board-local">Private draft · Only you can see these notes.</p>}
      {!expanded && <>
        {trip.answers.purpose && <p className="board-text">{trip.answers.purpose}</p>}
        {trip.answers.avoid && <p className="board-text"><strong>Please avoid</strong> · {trip.answers.avoid}</p>}
        {trip.notes && <p className="board-text">{trip.notes}</p>}
      </>}
      {expanded && <div className="stack-sm">
        <p className="muted small">These three lines are optional. {trip.briefShared
          ? 'The Crew will see them when sharing is connected. Viewers won’t.'
          : 'Review these notes before sharing them with the Crew. Viewers won’t see them.'}</p>
        <Field label="What should it feel like?"><input value={trip.answers.purpose ?? ''} onChange={e => answer('purpose', e.target.value)} /></Field>
        <Field label="Anything to avoid?"><input placeholder="For example, no seafood" value={trip.answers.avoid ?? ''} onChange={e => answer('avoid', e.target.value)} /></Field>
        <Field label="Notes for the Crew"><textarea rows={2} placeholder="What to bring, step-free access or a quiet spot" value={trip.notes} onChange={e => {
          const notes = e.target.value;
          update(t => ({ ...t, notes }));
        }} /></Field>
        {!trip.briefShared && <button type="button" className="board-link" onClick={() => update(t => ({ ...t, briefShared: true }))}>Share with crew</button>}
        <p className="board-local">Preview only. No messages are sent.</p>
        {earlier.length > 0 && <details>
          <summary>Earlier planning notes · Planner only</summary>
          {earlier.map(q => <p key={q.id}><strong>{q.question}</strong> {trip.answers[q.id]}</p>)}
        </details>}
      </div>}
    </div>
  );
}

export function PlanBoard({ trip, update, editing }: TabProps & { editing: boolean }) {
  const { dispatchBoard } = useStore();
  const entries = boardEntries(trip);
  const { inAccount, members } = useCrewRoster(trip);
  const filled = inAccount && members ? members.length : null;
  const who = peopleLine(trip, filled);
  const place = [trip.destination !== trip.name && trip.destination, trip.region].filter(Boolean).join(' · ');
  const itinerary = buildItinerary(trip);
  const fixed = chosenDate(trip);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState('');
  const board = useRef<HTMLElement>(null);
  const [gearOpen, setGearOpen] = useState(false);
  function showGear() {
    setGearOpen(true);
    if (gearOpen) {
      const target = board.current?.querySelector<HTMLButtonElement>('.gear .board-toggle');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start' });
    }
  }
  const [revealId, setRevealId] = useState<string>();
  useEffect(() => {
    if (!revealId) return;
    const card = Array.from(board.current?.querySelectorAll<HTMLElement>('[data-decision]') ?? [])
      .find(el => el.dataset.decision === revealId);
    card?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: 'nearest' });
    setRevealId(undefined);
  }, [revealId]);
  const preferred = trip.availability?.lengthNights ?? (/^1\s*day$/i.test(trip.availability?.idealDuration?.trim() ?? '') ? 0 : trip.constraints?.preferredNights);
  const relativeDays = Math.max(1, (preferred ?? 0) + 1,
    ...entries.map(d => (d.day ?? -1) + 1), ...Object.keys(trip.dayNotes).map(key => Number(key) + 1).filter(Number.isSafeInteger));
  const [extraDays, setExtraDays] = useState(0);
  const days = itinerary
    ? itinerary.days.map(d => formatDate(d.date, { weekday: 'long', month: 'short', day: 'numeric' }))
    : Array.from({ length: Math.min(92, Math.max(relativeDays, extraDays)) }, (_, i) => 'Day ' + (i + 1));
  const overnight = days.length > 1;
  // A single day or evening has no day structure (Dot, December 17, 2026): one list, no Add a day,
  // and Whole Venture only if something already sits there.
  const oneDay = days.length === 1 && extraDays === 0 && (fixed ? true : preferred === 0);
  const overflow = entries.filter(e => e.day !== null && e.day >= days.length);
  const keyOf = (day: number | null) => String(day ?? 'whole');
  function reveal(day: number | null) { setOpen(previous => ({ ...previous, [keyOf(day)]: true })); }

  function send(action: BoardAction) {
    dispatchBoard(trip.id, action);
    if (action.type === 'create') {
      reveal(action.decision.day);
      setRevealId(action.decision.id);
      setMessage(action.decision.mode === 'direct' ? 'Added to the itinerary.' : 'Open for ideas. Saved on your board.');
    } else if (action.type === 'move') {
      reveal(action.day);
      setRevealId(action.id);
      setMessage('Moved to ' + (action.day === null ? 'Whole Venture' : days[action.day]));
    } else if (action.type === 'lock') {
      setMessage('Locked in. Itinerary updated.');
    } else setMessage('');
  }
  function section(day: number | null) {
    const items = entries.filter(d => d.day === day);
    const count = items.filter(e => !!e.chosen).length;
    const pending = items.filter(e => !e.chosen && (!e.options.length || e.options.some(c => c.status !== 'rejected'))).length;
    const key = keyOf(day);
    const description = day === null ? 'Whole Venture' : days[day];
    const flat = oneDay && day === 0;
    const expanded = flat || (open[key] ?? (day === 0 || (day === null && items.length > 0)));
    const info = day === null ? undefined : itinerary?.days[day];
    const note = trip.dayNotes[key];
    return (
      <section className={flat ? 'board-day flat' : 'board-day'} key={key} aria-label={flat && !fixed ? 'One day or evening' : description}>
        {!flat && <h2>
          <button type="button" className="board-toggle" aria-expanded={expanded}
            onClick={() => setOpen(s => ({ ...s, [key]: !expanded }))}>
            <span>{description}</span>
            <small>{items.length ? pending + ' open · ' + count + ' decided'
              : day === null ? 'Across days' : itinerary && days.length > 1 ? 'Day ' + (day + 1) : ''}</small>
            <ChevronDown size={18} aria-hidden />
          </button>
        </h2>}
        <div className="board-stack" hidden={!expanded}>
          {items.map(entry => <DecisionCard key={entry.id} {...{ entry, trip, days, send }} />)}
          <BoardComposer day={day} onGear={showGear} offerGear={day === 0 && !trip.gear?.length && !gearOpen} hasPotluck={items.some(item => item.foodStyle === 'potluck')} overnight={overnight} empty={day === 0 && !entries.length} onSave={send} />
          {day !== null && (note || items.length > 0 || days.length > 1) && (
            <details className="board-notes">
              <summary>{note ? 'Day notes' : 'Add a day note'}</summary>
              <textarea aria-label={'Notes for ' + description} rows={2} value={note ?? ''} onChange={e => {
                const value = e.target.value;
                update(t => ({ ...t, dayNotes: { ...t.dayNotes, [key]: value } }));
              }} />
            </details>
          )}
          {!!info?.legs.length && <details className="board-notes">
            <summary>Travel time and costs · Planner only</summary>
            {info.legs.map(leg => <LegPanel key={leg.key} leg={leg} currency={trip.currency} people={travelerCount(trip)}
              onChange={patch => update(t => ({ ...t, moves: { ...t.moves, [leg.key]: { ...(t.moves?.[leg.key] ?? leg.move), ...patch } } }))} />)}
          </details>}
        </div>
      </section>
    );
  }

  return (
    <main ref={board} className="page narrow plan-board">
      <a className="board-link" href={href({ page: 'all' })}><ChevronLeft size={16} aria-hidden />All Ventures</a>
      {/* The view is the Plan Board, so its label sits above the cover, beside the Venture's menu. */}
      <div className="board-meta board-heading">
        <span className="board-label">Plan Board</span>
        {!editing && <TripMenu t={trip} workspace />}
      </div>
      {/* The cover is the Venture card the Crew receives, with Invite your Crew at its top (CREW-07). */}
      <header className="board-cover">
        {editing ? <VentureDetails {...{ trip, update }} /> : <>
        <h1 className="board-title">{trip.name}</h1>
        <InviteCrew trip={trip} update={update}>
          {place && <p>{place}</p>}
          <strong>{duration(trip, days.length)}{who && ` · ${who}`}</strong>
          {fixed || !trip.availability ? <p>{whenText(trip, 'board')}</p> : <OpenDates trip={trip} oneDay={oneDay} />}
          <div className="board-actions">
            <BudgetPill trip={trip} active={false} />
            <a className="board-link" href={href({ page: 'trip', id: trip.id, tab: 'setup' })}>Edit Venture</a>
            {!fixed && <a className="board-link" href={href({page:'trip', id:trip.id, tab:'dates'})}>Review dates</a>}
          </div>
        </InviteCrew>
        </>}
      </header>
      {!editing && <Headcount trip={trip} update={update} />}
      <Brief trip={trip} update={update} />
      {(gearOpen || !!trip.gear?.length) && <VentureGear trip={trip} update={update}
        expanded={gearOpen} toggle={() => setGearOpen(!gearOpen)} />}
      {!fixed && <p className="board-local">{oneDay ? 'Your ideas will follow the date you choose.' : 'Plan by day while dates are open. Your ideas will follow the dates you choose.'}</p>}
      {!!itinerary?.doubleBooked.length && <p className="banner banner-warn">Stays overlap on {itinerary.doubleBooked.map(i => days[i]).join(', ')}. Check the arrival day and number of nights.</p>}
      {!!itinerary?.baseMismatches.length && <p className="banner banner-warn">Check travel time for {itinerary.baseMismatches.map(m => m.item.name).join(', ')}. The stay is in a different town.</p>}
      {overflow.length > 0 && <section className="board-stack" aria-label="Review placement">
        <p role="status">These items fall outside the new dates. Move them to a day or the whole Venture.</p>
        {overflow.map(entry => <DecisionCard key={entry.id} {...{ entry, trip, days, send }} />)}
      </section>}
      {days.map((_, i) => section(i))}
      {!fixed && !oneDay && days.length < 92 && <button type="button" className="board-link" onClick={() => {
        setExtraDays(days.length + 1); reveal(days.length);
      }}><Plus size={16} aria-hidden />Add a day</button>}
      {(entries.some(e => e.day === null) || (!oneDay && (days.length > 1 || !fixed))) && section(null)}
      <div className="board-meta">
        <SyncBadge tripId={trip.id} />
        <span role="status" className="muted small">{message}</span>
      </div>
    </main>
  );
}
