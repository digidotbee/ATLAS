import { useRef, useState } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import { chosenDate, nightsBetween } from '../domain/budget';
import { endsNextDay } from '../domain/newTrip';
import { plannerZoneSuffix, ventureTimeZone, wallTimeAt } from '../domain/timeZone';
import type { Trip } from '../domain/types';
import { Banner, formatDate, formatLocalTime, NEXT_DAY_SUFFIX } from './common';
import { go, href } from './router';
import { canChangeDate, crewMayHaveLink } from '../domain/dateChange';
import type { TabProps } from './TripView';
import { LockDate, lockLabel, type Locking } from './LockDate';
import { ManualDates } from './ManualDates';
import { ProposalEditor } from './ProposalEditor';
import { DayCounts } from './CrewCalendar';
import { answerLabel, countsByDay, daysOfRuns, partyOf, peopleIn, type Run } from '../domain/crewAnswer';
import { proposedRuns } from '../domain/proposal';
import { rankStretches, stretchAt, stretchDays, stretchOf, stretchSummary } from '../domain/stretches';
import type { CrewMember } from '../cloud/crew';
import { useCrewRoster } from './useCrewRoster';
import { OptInCountdown } from './OptInCountdown';
import { BestStretches } from './BestStretches';
import { Reveal } from './Reveal';

/** How many of the best stretches Review dates lists (Claude's call). */
const STRETCHES_SHOWN = 3;

/**
 * Unlock the Venture's dates. Dates locked from a saved travel window (the retired
 * travel planning tools) also drop that window's date option and mark the window kept.
 */
function unlockDates(t: Trip, windowId: string | undefined): Trip {
  if (!windowId) return { ...t, chosenDateId: null };
  return {
    ...t,
    windows: (t.windows ?? []).map((w) => (w.id === windowId ? { ...w, status: 'kept' } : w)),
    dateOptions: t.dateOptions.filter((d) => d.fromWindowId !== windowId),
    chosenDateId: null,
  };
}

export function DatesTab({ trip, update }: TabProps) {
  const locked = chosenDate(trip);
  const lockedNights = locked ? nightsBetween(locked.start, locked.end) : null;
  // With an account a wrong date is fixed with **Change the date** (D7), which asks everyone again;
  // unlocking would reopen voting without telling the Crew. Travel-window dates keep their own path.
  const keepsLock = !!trip.groupToken && !!locked && !locked.fromWindowId;
  const legacy = trip.dateOptions.filter((d) => d.legacyAvailability);
  const { inAccount, members, error } = useCrewRoster(trip);
  const runs = proposedRuns(trip.availability);
  // In an account, a proposed date is locked from the counts per day, the only calendar here (Dot,
  // December 23, 2026). A date nobody proposed goes through **Change proposed dates** first.
  const locksFromCounts = inAccount && runs.length > 0;
  // The dates in the open lock panel (DATE-03). It stays until the account has the lock.
  const [locking, setLocking] = useState<Locking | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const startLock = (picked: Locking) => {
    opener.current = document.activeElement as HTMLElement | null;
    setLocking(picked);
  };
  const onLock = trip.groupToken ? startLock : undefined;

  if (locking) {
    return (
      <div className="stack">
        <LockDate trip={trip} picked={locking} members={members} onClose={(saved) => {
          if (saved) return go({ page: 'trip', id: trip.id, tab: 'plan' });
          setLocking(null);
          requestAnimationFrame(() => opener.current?.isConnected && opener.current.focus());
        }} />
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="intro">
        <h2>Review dates</h2>
      </div>

      {legacy.length > 0 && (
        <Banner tone="info">
          Your earlier date range (
          {legacy
            .map((d) => `${formatDate(d.start)} – ${formatDate(d.end, { month: 'short', day: 'numeric', year: 'numeric' })}`)
            .join(', ')}
          ) is now treated as your <strong>availability</strong>, not a {nightsBetween(legacy[0].start, legacy[0].end)}-night trip. Costs
          based on it have been cleared; nothing was deleted.
        </Banner>
      )}

      {locked && (
        <div className="card locked-card">
          <p className="eyebrow">Venture dates in use</p>
          <h3>
            {formatDate(locked.start, { weekday: 'short', month: 'long', day: 'numeric' })}
            {locked.end !== locked.start &&
              ` – ${formatDate(locked.end, { month: 'long', day: 'numeric', year: 'numeric' })}`}
            {locked.startTime && ` · ${formatLocalTime(locked.startTime)}`}
            {locked.endTime && `–${formatLocalTime(locked.endTime)}`}
            {(locked.startTime || locked.endTime) &&
              plannerZoneSuffix(ventureTimeZone(trip), `${locked.start}T${locked.startTime || locked.endTime}`)}
            {endsNextDay(locked) && NEXT_DAY_SUFFIX}
            {lockedNights !== null && lockedNights > 0 && ` · ${lockedNights} nights`}
          </h3>
          <p className="muted small">{locked.notes}</p>
          <div className="actions">
            <a className="btn btn-primary btn-small" href={href({ page: 'trip', id: trip.id, tab: 'plan' })}>
              Back to Plan Board
            </a>
            {!keepsLock && <button
              type="button"
              className="btn btn-small btn-ghost"
              onClick={() => update((t) => unlockDates(t, locked.fromWindowId))}
            >
              Unlock these dates
            </button>}
          </div>
          {keepsLock && canChangeDate(trip) && <p className="muted small">To pick another date, use <strong>Change the date</strong> on the Plan Board.</p>}
        </div>
      )}

      {!locked && locksFromCounts && (members
        ? <WhoCanMake trip={trip} runs={runs} members={members} onLock={startLock} />
        : <p className="muted" role={error ? 'alert' : 'status'}>{error ?? 'Loading your Crew…'}</p>)}

      {!locked && <div className="card stack-sm">
        {trip.availability ? (
          <ProposalEditor trip={trip} update={update} onSaved={(changed) => {
            // Back to the Plan Board, where Let your Crew know waits when the Crew may have the link (Dot, December 23, 2026).
            if (changed && crewMayHaveLink(trip, members?.length ?? 0)) update((t) => ({ ...t, unsharedChange: { kind: 'proposed' } }));
            go({ page: 'trip', id: trip.id, tab: 'plan' });
          }}>
            {!locksFromCounts && <ManualDates key={String(trip.availability.lengthNights ?? null)} trip={trip} update={update} onLock={onLock} />}
          </ProposalEditor>
        ) : (
          <ManualDates trip={trip} update={update} onLock={onLock} />
        )}
      </div>}
    </div>
  );
}

/**
 * The voting workspace (DATE-01, PRD *Date Lock-In*), as **Who can make it?**: a title that opens
 * and closes the card (Dot, December 23, 2026). The counts per day are the one calendar here, and
 * the Planner locks from it (DATE-03; Dot, December 23): with a length, the best stretch is already
 * chosen; tapping another proposed day chooses that one, and the button always names the dates it
 * would lock. Then the best stretches, the time left to opt in, and **See who**, which opens each
 * answer as a pill (a pending answer reads **No answer yet**, an empty one **None of these work**).
 */
function WhoCanMake({ trip, runs, members, onLock }: {
  trip: Trip; runs: Run[]; members: CrewMember[]; onLock: (picked: Locking) => void;
}) {
  const [cardOpen, setCardOpen] = useState(true);
  const [whoOpen, setWhoOpen] = useState(false);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [tapped, setTapped] = useState<Run | null>(null);
  // Without a length, the first tap may be the start of a range.
  const [from, setFrom] = useState<string | null>(null);
  const proposed = daysOfRuns(runs);
  const today = wallTimeAt(Date.now(), ventureTimeZone(trip)).slice(0, 10);
  const length = trip.availability?.lengthNights ?? null;
  const ranked = length === null ? [] : rankStretches(runs, length, members).filter((s) => s.all + s.part > 0);
  const best = ranked.slice(0, STRETCHES_SHOWN);
  const canPick = (day: string) => length === null ? day >= today : stretchAt(runs, length, day, today) !== null;

  // A tap made before the proposed dates or the length changed may not fit them any more.
  const fits = tapped && tapped.start >= today && runs.some((r) => r.start <= tapped.start && tapped.end <= r.end)
    && (length === null || daysOfRuns([tapped]).length === stretchDays(length));
  const chosen = fits ? tapped : ranked.find((s) => s.start >= today) ?? null;

  /** People whose answer is from before the newest proposed days (DATE-02). */
  const outdated = members.filter((m) => m.outdated).length;
  const choose = (run: Run) => { setTapped({ start: run.start, end: run.end }); setFrom(null); };
  const tap = (day: string) => {
    setOpenRow(null);
    if (length !== null) {
      const run = stretchAt(runs, length, day, today);
      if (run) choose(run);
    } else if (from && from < day && runs.some((r) => r.start <= from && day <= r.end)) {
      choose({ start: from, end: day });
    } else {
      setTapped({ start: day, end: day });
      setFrom(day);
    }
  };
  const hint = length === null ? 'Tap the day to lock, or the first and last day.'
    : length === 0 ? 'Tap a day to choose it.' : 'Tap the first day to choose different dates.';

  return (
    <div className="card who-can-make">
      <h3>
        <button type="button" className="reveal-toggle" aria-expanded={cardOpen} aria-controls="who-can-make"
          onClick={() => setCardOpen((v) => !v)}>
          <span>Who can make it?</span>
          <small>{members.length === 0 ? 'No answers yet.' : `${members.length} ${members.length === 1 ? 'answer' : 'answers'}${peopleIn(members) > members.length ? `, ${peopleIn(members)} people` : ' so far'}.`}</small>
          <ChevronDown size={18} aria-hidden />
        </button>
      </h3>
      <Reveal id="who-can-make" open={cardOpen}>
        <div className="stack-sm who-can-make-body">
          {proposed.some(canPick) && <p className="muted small">{hint}</p>}
          <DayCounts runs={runs} total={peopleIn(members)} counts={countsByDay(members, proposed)}
            chosen={chosen ? daysOfRuns([chosen]) : []} canPick={canPick} onTap={tap} />
          {chosen && (
            <div className="lock-choice">
              {members.length > 0 && <p className="muted small" role="status">{stretchSummary(stretchOf(chosen, members))}</p>}
              <button type="button" className="btn btn-primary" onClick={() => onLock({ start: chosen.start, end: chosen.end })}>
                <Lock size={17} aria-hidden />{lockLabel(chosen)}
              </button>
            </div>
          )}
          <BestStretches stretches={best} oneDay={length === 0} chosen={chosen?.start ?? null} open={openRow}
            onOpen={(s) => { setOpenRow(s?.start ?? null); if (s && s.start >= today) choose(s); }} />
          {outdated > 0 && <p className="small">{outdated} of {members.length} {outdated === 1 ? 'hasn’t' : 'haven’t'} answered your new dates.</p>}
          <OptInCountdown trip={trip} className="small" />
          {members.length > 0 && (
            <div>
              <button type="button" className="reveal-link" aria-expanded={whoOpen} aria-controls="who-answers"
                onClick={() => setWhoOpen((v) => !v)}>
                See who <ChevronDown size={16} aria-hidden />
              </button>
              <Reveal id="who-answers" open={whoOpen}>
                <ul className="response-pills" aria-label="Answers">
                  {members.map((m) => (
                    <li key={m.id} className={m.answered ? undefined : 'pending'}>
                      <strong>{m.name}{partyOf(m) > 1 && ` + ${partyOf(m) - 1}`}</strong> · {m.answered ? answerLabel(m.days, proposed) : 'No answer yet'}
                    </li>
                  ))}
                </ul>
              </Reveal>
            </div>
          )}
        </div>
      </Reveal>
    </div>
  );
}
