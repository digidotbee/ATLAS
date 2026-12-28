import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, MessageCircle, Pencil, Plus, ThumbsUp } from 'lucide-react';
import { candidateCost, chosenDate, tripShape } from '../domain/budget';
import { DAY_PARTS, isClock, PART_LABELS } from '../domain/dayParts';
import { entryWhen, foodStyles, isPrivateTravel, newIdea, prompts, type BoardAction, type BoardEntry } from '../domain/board';
import type { Candidate, Trip } from '../domain/types';
import { endsNextDay } from '../domain/newTrip';
import { formatLocalTime, formatWhen, Money, NEXT_DAY_SUFFIX } from './common';
import { IdeaDetails } from './IdeaDetails';
import { Details, Reveal } from './Reveal';

interface Props {
  trip: Trip;
  entry: BoardEntry;
  days: string[];
  send: (action: BoardAction) => void;
}

export function DecisionCard({ trip, entry, days, send }: Props) {
  const { id, chosen, mode, category, title, day, options } = entry;
  const [adding, setAdding] = useState(false);
  const optionsRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (chosen && optionsRow.current) optionsRow.current.scrollLeft = 0;
  }, [chosen?.id]);
  const [idea, setIdea] = useState('');
  const [editingId, setEditingId] = useState<string>();
  const [reminder, setReminder] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [question, setQuestion] = useState(title);
  const when = entryWhen(entry);
  const label = entry.foodStyle ? 'Food · ' + foodStyles[entry.foodStyle].label : prompts[category].label;
  const privateLeg = isPrivateTravel(entry);
  const heading = chosen?.name || title;
  const shape = tripShape(trip);
  const date = chosenDate(trip);
  const archived = options.length > 0 && options.every(c => c.status === 'rejected');

  function scrollOptions(direction: number) {
    const row = optionsRow.current;
    if (!row || row.children.length < 2) return;
    const [first, second] = row.children;
    const distance = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    row.scrollBy({ left: direction * distance });
  }

  function lock(option: Candidate) {
    setReminder(chosen?.booked ? 'Check your reservation for ' + chosen.name + '. Changing the plan does not cancel it.' : '');
    send({ type: 'lock', id, optionId: option.id });
  }

  function add() {
    if (!idea.trim()) return;
    send({ type: 'add', id, option: newIdea(idea, category) });
    setIdea('');
    setAdding(false);
  }

  function edit(option: Candidate) {
    // Never replay a stale status, selection or vote from the form.
    const { name, time, notes, location, placeKind, price, url, priceStatus, units, basis, booked, base } = option;
    send({ type: 'edit', id, optionId: option.id, changes: { name, time, notes, location, placeKind, price, url, priceStatus, units, basis, booked, base } });
    setEditingId(undefined);
  }

  return (
    <article className="board-card" data-decision={id} tabIndex={-1} aria-label={heading}>
      <div className="board-meta">
        <span className="board-label">{label}{privateLeg && ' · Planner only'}</span>
        <span className={'board-state' + (chosen ? ' decided' : '')}>
          {chosen ? <Check size={15} aria-hidden /> : <MessageCircle size={15} aria-hidden />}
          {chosen ? 'Locked in' : archived ? 'Set aside' : 'Open question'}
        </span>
      </div>
      {renaming ? (
        <div className="board-line">
          <input aria-label="Question" autoFocus value={question} onChange={e => setQuestion(e.target.value)} />
          <button type="button" className="btn" disabled={!question.trim()} onClick={() => {
            send({ type: 'rename', id, title: question });
            setRenaming(false);
          }}>Done</button>
        </div>
      ) : (
        <h3>{heading}{!chosen && !archived && (
          <button type="button" aria-label="Edit question" className="board-tool" onClick={() => {
            setQuestion(title); setRenaming(true);
          }}><Pencil size={15} aria-hidden /></button>
        )}</h3>
      )}
      {!chosen && isClock(when) && <p className="muted small">{formatLocalTime(when)}</p>}
      {chosen && mode === 'question' && title !== chosen.name && <p className="muted small">{title}</p>}
      {reminder && <p role="status" className="banner banner-warn">{reminder}</p>}
      {mode === 'question' && !privateLeg && !archived && (
        <p className="board-local">{!options.length && 'Start the list with an idea. '}Only you can add ideas and vote here. Crew sharing is not connected yet.</p>
      )}
      {options.length > 1 && (
        <div className={'board-paging' + (options.length === 2 ? ' board-pair' : '')}>
          <span>{options.length} ideas</span>
          <button type="button" className="board-tool" aria-label="Previous idea" onClick={() => scrollOptions(-1)}><ChevronLeft size={18} aria-hidden /></button>
          <button type="button" className="board-tool" aria-label="Next idea" onClick={() => scrollOptions(1)}><ChevronRight size={18} aria-hidden /></button>
        </div>
      )}
      {!!options.length && <div ref={optionsRow} className="board-options">
        {options.map(c => (
          <div className="board-option" key={c.id}>
            <Reveal open={editingId === c.id} lazy>
              <IdeaDetails candidate={c} currency={trip.currency} onCancel={() => setEditingId(undefined)} onSave={edit} />
            </Reveal>
            <Reveal open={editingId !== c.id} lazy>
              {(options.length > 1 || c.name !== heading) && <strong>{c.name}{chosen === c && ' · Locked in'}</strong>}
              <div className="board-data">
                {c.time ? <span>{formatLocalTime(c.time)}</span> : !privateLeg && category !== 'lodging' && chosen === c && (
                  <span>{when ? formatWhen(when) : shape.days === 1 && date?.startTime && date.endTime
                    ? formatLocalTime(date.startTime) + ' – ' + formatLocalTime(date.endTime) + (endsNextDay(date) ? NEXT_DAY_SUFFIX : '') : 'Time TBD'}</span>
                )}
                {c.location && <span>{c.location}{c.placeKind === 'home' && ' · Someone’s home'}</span>}
                {c.booked && <strong>Booked</strong>}
                {c.price > 0 && <span>{c.priceStatus === 'estimated' ? 'Estimate' : 'Verified'} · {candidateCost(c, shape) > 0
                  ? <Money amount={candidateCost(c, shape)} currency={trip.currency} /> : 'Check dates and units'}</span>}
                {c.url && /^https?:\/\//i.test(c.url) && <a target="_blank" rel="noopener noreferrer" href={c.url}>Source</a>}
              </div>
              {c.notes && <p className="board-text">{c.notes}</p>}
              <div className="board-actions">
                {c.status === 'rejected' ? (
                  <button type="button" className="btn btn-small" onClick={() => send({ type: 'restore', id, optionId: c.id })}>Restore idea</button>
                ) : mode === 'question' && (
                  <>
                    {!privateLeg && <button type="button" className="btn btn-small" aria-label={'Vote for ' + c.name}
                      aria-pressed={!!c.plannerVote} onClick={() => send({ type: 'vote', id, optionId: c.id })}>
                      <ThumbsUp size={15} aria-hidden />{c.plannerVote ? 'Voted' : 'Vote'}
                    </button>}
                    {chosen !== c && <button type="button" className="btn btn-small" onClick={() => lock(c)}>Lock this option</button>}
                  </>
                )}
                <button type="button" className="board-link" onClick={() => setEditingId(c.id)}>Edit details</button>
                {mode === 'question' && chosen !== c && <button type="button" className="board-link" onClick={() => {
                  if (confirm('Remove “' + c.name + '” from this question?')) send({ type: 'removeIdea', id, optionId: c.id });
                }}>Remove idea</button>}
              </div>
            </Reveal>
          </div>
        ))}
      </div>}
      {mode === 'question' && !archived && !privateLeg && <div>
        <Reveal open={!adding} lazy>
          <button className="board-link" type="button" onClick={() => setAdding(true)}><Plus size={17} aria-hidden />Add an idea</button>
        </Reveal>
        <Reveal open={adding} lazy><form className="board-line" onSubmit={e => { e.preventDefault(); add(); }}>
          <input type="text" autoFocus aria-label="Your idea" placeholder="Name your idea" value={idea} onChange={e => setIdea(e.target.value)} />
          <button type="submit" disabled={!idea.trim()} className="btn btn-primary">Add idea</button>
          <button type="button" className="board-link" onClick={() => setAdding(false)}>Cancel</button>
        </form></Reveal>
      </div>}
      <Details className="board-tools" summary="Move or remove">
        <div className="board-line">
          <select aria-label="Move to" value={day ?? ''} onChange={e => {
            send({ type: 'move', id, day: e.target.value === '' ? null : Number(e.target.value) });
          }}>
            <option value="">Whole Venture</option>
            {day !== null && day >= days.length && <option value={day}>Review day {day + 1}</option>}
            {days.map((value, i) => <option key={i} value={i}>{value}</option>)}
          </select>
          {day !== null && category !== 'lodging' && <select aria-label="Time of day" value={when ?? ''} onChange={e => send({ type: 'move', id, day, when: e.target.value || null })}>
            <option value="">Any time</option>
            {DAY_PARTS.map(part => <option key={part} value={part}>{PART_LABELS[part]}</option>)}
            {isClock(when) && <option value={when}>{formatLocalTime(when)}</option>}
          </select>}
          <button type="button" className="board-link" onClick={() => {
            if (confirm('Remove “' + heading + '” and its ideas?' + (options.some(o => o.booked) ? ' Check your reservation separately.' : '')))
              send({ type: 'remove', id });
          }}>Remove from plan</button>
        </div>
      </Details>
    </article>
  );
}
