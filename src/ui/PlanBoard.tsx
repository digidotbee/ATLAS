import { useId, useRef, useState } from 'react';
import { CalendarCheck, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Lightbulb, NotebookPen, Plus, UsersRound } from 'lucide-react';
import { boardSchedule } from '../domain/boardSchedule';
import { keyOf, useBoardControls } from './useBoardControls';
import { entryWhen, planIdea } from '../domain/board';
import { byPart, dividesDay, PART_LABELS } from '../domain/dayParts';
import { chosenDate, travelerCount } from '../domain/budget';
import { peopleLine } from '../domain/budgetDisplay';
import { FOLLOW_UP_QUESTIONS } from '../domain/questions';
import { BoardComposer } from './BoardComposer';
import { BudgetPill } from './BudgetTab';
import type { CrewIdea } from '../cloud/crew';
import { CrewIdeaCard } from './CrewIdeaCard';
import { DecisionCard } from './DecisionCard';
import { InviteCrew } from './InviteCrew';
import { ChangeDate } from './ChangeDate';
import { LetCrewKnow } from './LetCrewKnow';
import { NudgeCard, useNudge } from './NudgeCard';
import { PlannerReminders } from './Reminders';
import { SpotRequests } from './SpotRequests';
import { canChangeDate } from '../domain/dateChange';
import { useCrewRoster } from './useCrewRoster';
import { VentureGear } from './GearList';
import { LegPanel } from './LegPanel';
import { Field, formatDate, NumberInput } from './common';
import { OptInCountdown } from './OptInCountdown';
import { href } from './router';
import { stretchName } from './BestStretches';
import { proposedRuns } from '../domain/proposal';
import { peopleIn } from '../domain/crewAnswer';
import { leadingStretch, worksFor } from '../domain/stretches';
import { ventureTimeZone, wallTimeAt } from '../domain/timeZone';
import { Details, Reveal } from './Reveal';
import { SyncBadge } from './SyncBadge';
import { TripMenu } from './TripList';
import type { Trip } from '../domain/types';
import type { TabProps } from './TripView';
import { VentureDetails } from './VentureDetails';

/**
 * **Add adults and children** (LAUNCH-04, PRD v0.41): the optional planning headcount, collapsed.
 * It includes the Planner and people attending without a response. Leaving it closed blocks
 * nothing, and it never changes **Max crew opt-ins** or RSVPs.
 */
/**
 * While the date is open (PRD v0.42): the proposed dates without the launch year, a dashed
 * pill that opens Review dates (**Decide which day and time** for a Venture of one day or evening,
 * **Decide which dates** otherwise; PRD v0.43), and the time left to opt in.
 */
function Headcount({ trip, update }: TabProps) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const { adults, children } = trip.travelers;
  const set = (patch: { adults?: number; children?: number }) =>
    update(t => ({ ...t, planningHeadcount: undefined, headcountSet: true, travelers: { ...t.travelers, ...patch } }));
  return (
    <div className="board-brief board-headcount">
      <button type="button" className="list-row" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
        <UsersRound size={18} aria-hidden />{expanded ? 'Close adults and children' : 'Add adults and children'}<ChevronDown size={18} aria-hidden />
      </button>
      <Reveal id={id} open={expanded}><div className="stack-sm">
        <p className="muted small">Optional. Include yourself and anyone coming who won’t answer the invitation. This helps with the budget and doesn’t change who can join.</p>
        <div className="detail-pair">
          <Field label="Adults"><NumberInput value={adults} min={1} onChange={v => set({ adults: v !== null && v >= 1 ? Math.round(v) : 1 })} aria-label="Adults" /></Field>
          <Field label="Children"><NumberInput value={children} min={0} onChange={v => set({ children: v !== null && v >= 0 ? Math.round(v) : 0 })} aria-label="Children" /></Field>
        </div>
      </div></Reveal>
    </div>
  );
}

function Brief({ trip, update }: TabProps) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const earlier = FOLLOW_UP_QUESTIONS.filter(q => q.id !== 'purpose' && q.id !== 'avoid' && trip.answers[q.id]?.trim());
  const answer = (key: string, value: string) => update(t => ({ ...t, answers: { ...t.answers, [key]: value } }));
  const hasBrief = !!(trip.answers.purpose || trip.answers.avoid || trip.notes || earlier.length);
  return (
    <div className="board-brief">
      <button type="button" className="list-row" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
        <NotebookPen size={18} aria-hidden />{expanded ? 'Close note' : hasBrief ? 'Venture note' : 'Add a note'}<ChevronDown size={18} aria-hidden />
      </button>
      {hasBrief && !trip.briefShared && <p className="board-local">Private draft · Only you can see these notes.</p>}
      {(trip.answers.purpose || trip.answers.avoid || trip.notes) && <Reveal open={!expanded}>
        {trip.answers.purpose && <p className="board-text">{trip.answers.purpose}</p>}
        {trip.answers.avoid && <p className="board-text"><strong>Please avoid</strong> · {trip.answers.avoid}</p>}
        {trip.notes && <p className="board-text">{trip.notes}</p>}
      </Reveal>}
      <Reveal id={id} open={expanded} lazy><div className="stack-sm">
        <p className="muted small">These three lines are optional. {trip.briefShared
          ? 'People who answer see them on the invitation, unless they can’t make it.'
          : 'Only you see these until you share them.'}</p>
        <Field label="What should it feel like?"><input value={trip.answers.purpose ?? ''} onChange={e => answer('purpose', e.target.value)} /></Field>
        <Field label="Anything to avoid?"><input placeholder="For example, no seafood" value={trip.answers.avoid ?? ''} onChange={e => answer('avoid', e.target.value)} /></Field>
        <Field label="Notes for the Crew"><textarea rows={2} placeholder="What to bring, step-free access or a quiet spot" value={trip.notes} onChange={e => {
          const notes = e.target.value;
          update(t => ({ ...t, notes }));
        }} /></Field>
        <button type="button" className="board-link" onClick={() => update(t => ({ ...t, briefShared: !t.briefShared }))}>{trip.briefShared ? 'Stop sharing' : 'Share with crew'}</button>
        {earlier.length > 0 && <Details summary="Earlier planning notes · Planner only">
          {earlier.map(q => <p key={q.id}><strong>{q.question}</strong> {trip.answers[q.id]}</p>)}
        </Details>}
      </div></Reveal>
    </div>
  );
}

/**
 * The people count under the card. All of it is one link to **Who** (Dot, December 28, 2026), so
 * the spots filled and the headcount both open the Crew list.
 */
function PeopleCount({ trip, spots }: { trip: Trip; spots: number | null }) {
  const count = peopleLine(trip, spots);
  if (!count) return null;
  if (!trip.maxCrewOptIns || !trip.groupToken) return <strong>{count}</strong>;
  return (
    <strong className="board-people">
      <a className="board-link" href={href({ page: 'trip', id: trip.id, tab: 'who' })} aria-label={`${count}, see who`}>{count}</a>
    </strong>
  );
}

export function PlanBoard({ trip, update, editing }: TabProps & { editing: boolean }) {
  const roster = useCrewRoster(trip, 'plan');
  const { inAccount, members, reload, ideas, setIdeaAside } = roster;
  const asking = members?.filter(m => m.help === 'asked' && m.rsvp !== 'out') ?? [];
  const nudging = useNudge(trip, inAccount ? members : null);
  const filled = inAccount && members ? peopleIn(members) : null;
  const ids = useId();
  const [changing, setChanging] = useState(false);
  const [dateSaved, setDateSaved] = useState(false);
  const changeLink = useRef<HTMLButtonElement>(null);
  // While voting is open, the board says which date is winning and opens it, ready to lock (Dot, December 23, 2026).
  const leading = !chosenDate(trip) && inAccount && members
    ? leadingStretch(proposedRuns(trip.availability), trip.availability?.lengthNights, members, wallTimeAt(Date.now(), ventureTimeZone(trip)).slice(0, 10))
    : null;
  const place = [trip.destination !== trip.name && trip.destination, trip.region].filter(Boolean).join(' · ');
  const [extraDays, setExtraDays] = useState(0);
  const ideaDays = Math.max(0, ...ideas.map(i => (i.day ?? -1) + 1));
  const [setAside, setSetAside] = useState<CrewIdea[]>([]);
  const { itinerary, fixed, dayCount, oneDay, overflow, sections, empty, canAddDay, showWhole } =
    boardSchedule(trip, Math.max(extraDays, ideaDays > 1 ? ideaDays : 0));
  const days = itinerary
    ? itinerary.days.map(d => formatDate(d.date, { weekday: 'long', month: 'short', day: 'numeric' }))
    : Array.from({ length: dayCount }, (_, i) => 'Day ' + (i + 1));
  const overnight = days.length > 1;
  const { board, gearOpen, showGear, toggleGear, reveal, open, toggleSection, send, message } =
    useBoardControls(trip.id, days);

  // A Venture of one day or evening has one list, so everything suggested is on it.
  const on = (day: number | null) => (i: CrewIdea) => (oneDay ? 0 : i.day) === day;
  const toAside = async (idea: CrewIdea) => {
    if (await setIdeaAside(idea, true)) setSetAside(list => [...list, idea]);
  };
  const undoAside = async (idea: CrewIdea) => {
    if (await setIdeaAside(idea, false)) setSetAside(list => list.filter(i => i.id !== idea.id));
  };

  function section(day: number | null) {
    const items = sections.get(day) ?? [];
    const count = items.filter(e => !!e.chosen).length;
    const pending = items.filter(e => !e.chosen && (!e.options.length || e.options.some(c => c.status !== 'rejected'))).length;
    const suggested = ideas.filter(on(day));
    const waiting = pending + suggested.length;
    const parts = byPart([...items.map(entry => ({ entry, idea: null })), ...suggested.map(idea => ({ entry: null, idea }))],
      e => day === null ? null : e.entry ? entryWhen(e.entry) : e.idea.when);
    const divided = dividesDay(items.map(entryWhen));
    const key = keyOf(day);
    const description = day === null ? 'Whole Venture' : days[day];
    const flat = oneDay && day === 0;
    const expanded = flat || (open[key] ?? (day === 0 || (day === null && items.length + suggested.length > 0)));
    const info = day === null ? undefined : itinerary?.days[day];
    const note = trip.dayNotes[key];
    return (
      <section className={flat ? 'board-day flat' : 'board-day'} key={key} aria-label={flat && !fixed ? 'One day or evening' : description}>
        {flat && <h2 className="sr-only">{fixed ? description : 'One day or evening'}</h2>}
        {!flat && <h2>
          <button type="button" className="board-toggle" aria-expanded={expanded} aria-controls={`${ids}-${key}`}
            onClick={() => toggleSection(key, expanded)}>
            <span>{description}</span>
            <small>{items.length + suggested.length ? waiting + ' open · ' + count + ' decided'
              : day === null ? 'Across days' : itinerary && days.length > 1 ? 'Day ' + (day + 1) : ''}</small>
            <ChevronDown size={18} aria-hidden />
          </button>
        </h2>}
        <Reveal id={`${ids}-${key}`} open={expanded}><div className="board-stack">
          {parts.flatMap(({ part, items: group }) => [
            ...(divided ? [<h3 className="board-part" key={part ?? 'any'}>{part ? PART_LABELS[part] : 'Any time'}</h3>] : []),
            ...group.map(({ entry, idea }) => entry
              ? <DecisionCard key={entry.id} {...{ entry, trip, days, send }} />
              : <CrewIdeaCard key={idea.id} idea={idea} divided={divided} onAdd={() => send(planIdea(oneDay ? { ...idea, day: 0 } : idea))} onAside={() => toAside(idea)} />),
          ])}
          {setAside.filter(on(day)).map(idea => <p className="board-local" role="status" key={idea.id}>
            “{idea.name}” is set aside. <button type="button" className="board-link" onClick={() => void undoAside(idea)}>Undo</button>
          </p>)}
          <BoardComposer day={day} onGear={showGear} offerGear={day === 0 && !trip.gear?.length && !gearOpen} hasPotluck={items.some(item => item.foodStyle === 'potluck')} overnight={overnight} empty={day === 0 && empty} onSave={send} />
          {day !== null && (note || items.length > 0 || days.length > 1) && (
            <Details className="board-notes" summary={note ? 'Day notes' : 'Add a day note'}>
              <textarea aria-label={'Notes for ' + description} rows={2} value={note ?? ''} onChange={e => {
                const value = e.target.value;
                update(t => ({ ...t, dayNotes: { ...t.dayNotes, [key]: value } }));
              }} />
            </Details>
          )}
          {!!info?.legs.length && <Details className="board-notes" summary="Travel time and costs · Planner only">
            {info.legs.map(leg => <LegPanel key={leg.key} leg={leg} currency={trip.currency} people={travelerCount(trip)}
              onChange={patch => update(t => ({ ...t, moves: { ...t.moves, [leg.key]: { ...(t.moves?.[leg.key] ?? leg.move), ...patch } } }))} />)}
          </Details>}
        </div></Reveal>
      </section>
    );
  }

  return (
    <main ref={board} className="page narrow plan-board">
      {/* The view is the Plan Board, so its label sits above the cover, between the way back and the Venture's menu. */}
      <div className="board-meta board-heading">
        <a className="board-link" href={href({ page: 'all' })}><ChevronLeft size={16} aria-hidden />All Ventures</a>
        <span className="board-label">Plan Board</span>
        <span className="board-heading-end">{!editing && <TripMenu t={trip} workspace />}</span>
      </div>
      {/* One card holds the invite and the Venture's setup: Invite your Crew, the Venture card the Crew
          receives (CREW-07), then the budget, details, dates, headcount and brief (PRD v0.49). */}
      <header className="board-cover">
        {editing ? <VentureDetails {...{ trip, update }} members={members ?? []} /> : changing ? <>
        <h1 className="board-title">{trip.name}</h1>
        <ChangeDate trip={trip} members={members ?? []} onClose={(saved) => {
          setChanging(false);
          setDateSaved(saved);
          // After a save, focus moves to Let your Crew know; otherwise back to Change the date.
          if (saved) void reload();
          else requestAnimationFrame(() => changeLink.current?.focus());
        }} />
        </> : <>
        <h1 className="board-title">{trip.name}</h1>
        {/* After a new date is saved, sharing it comes first (D7; Dot, December 23, 2026). */}
        <LetCrewKnow trip={trip} update={update} focus={dateSaved} />
        <NudgeCard trip={trip} {...nudging} />
        <SpotRequests roster={roster} />
        {/* Dot, December 19: adults and children belong to inviting, so they sit right under the card;
            then the note, then the budget and details last. */}
        <InviteCrew trip={trip} update={update} focus={dateSaved} quiet={nudging.showing} afterCard={<>
          {/* The card shows the title and dates, so these add only what it doesn't (PRD v0.48). */}
          {place && <p>{place}</p>}
          <PeopleCount trip={trip} spots={filled} />
          {!!asking.length && <a className="board-link board-leading" href={href({ page: 'trip', id: trip.id, tab: 'who' })}>
            <Lightbulb size={17} aria-hidden />{asking.length === 1 ? `${asking[0].name} wants` : `${asking.length} people want`} to help plan
          </a>}
          {leading && <a className="board-link board-leading" href={href({ page: 'trip', id: trip.id, tab: 'dates' })}>
            <CalendarCheck size={17} aria-hidden />{stretchName(leading)} {worksFor(leading, members!)}
          </a>}
          {!fixed && trip.availability && <OptInCountdown trip={trip} />}
          <Headcount trip={trip} update={update} />
        </>}>
          <Brief trip={trip} update={update} />
          <div className="board-rows list-rows">
            <BudgetPill trip={trip} />
            {!fixed && <a className="list-row" href={href({page:'trip', id:trip.id, tab:'dates'})}><CalendarDays size={18} aria-hidden />Review dates<ChevronRight size={18} aria-hidden /></a>}
            {canChangeDate(trip) && <button ref={changeLink} type="button" className="list-row" onClick={() => setChanging(true)}><CalendarDays size={18} aria-hidden />Change the date<ChevronRight size={18} aria-hidden /></button>}
            {trip.groupToken && <PlannerReminders ventureId={trip.id} />}
          </div>
        </InviteCrew>
        </>}
      </header>
      {editing && <Brief trip={trip} update={update} />}
      {(gearOpen || !!trip.gear?.length) && <VentureGear trip={trip} update={update}
        expanded={gearOpen} toggle={toggleGear} />}
      {!fixed && <p className="board-local">{oneDay ? 'Your ideas will follow the date you choose.' : 'Plan by day while dates are open. Your ideas will follow the dates you choose.'}</p>}
      {!!itinerary?.doubleBooked.length && <p className="banner banner-warn">Stays overlap on {itinerary.doubleBooked.map(i => days[i]).join(', ')}. Check the arrival day and number of nights.</p>}
      {!!itinerary?.baseMismatches.length && <p className="banner banner-warn">Check travel time for {itinerary.baseMismatches.map(m => m.item.name).join(', ')}. The stay is in a different town.</p>}
      {overflow.length > 0 && <section className="board-stack" aria-label="Review placement">
        <p role="status">These items fall outside the new dates. Move them to a day or the whole Venture.</p>
        {overflow.map(entry => <DecisionCard key={entry.id} {...{ entry, trip, days, send }} />)}
      </section>}
      {/* What spans the days comes before them (Dot, December 27, 2026). */}
      {(showWhole || (!oneDay && ideas.some(on(null)))) && section(null)}
      {days.map((_, i) => section(i))}
      {canAddDay && <button type="button" className="board-link" onClick={() => {
        setExtraDays(days.length + 1); reveal(days.length);
      }}><Plus size={16} aria-hidden />Add a day</button>}
      <div className="board-meta">
        <SyncBadge tripId={trip.id} />
        <span role="status" className="muted small">{message}</span>
      </div>
    </main>
  );
}
