import { chosenDate, nightsBetween } from '../domain/budget';
import { endsNextDay } from '../domain/newTrip';
import { plannerZoneSuffix, ventureTimeZone } from '../domain/timeZone';
import type { Trip } from '../domain/types';
import { Banner, formatDate, formatLocalTime, NEXT_DAY_SUFFIX } from './common';
import { go, href } from './router';
import { crewMayHaveLink } from '../domain/dateChange';
import type { TabProps } from './TripView';
import { ManualDates } from './ManualDates';
import { ProposalEditor } from './ProposalEditor';
import { DayCounts } from './CrewCalendar';
import { countsByDay, daysOfRuns } from '../domain/crewAnswer';
import { proposedRuns } from '../domain/proposal';
import { useCrewRoster } from './useCrewRoster';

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
  const legacy = trip.dateOptions.filter((d) => d.legacyAvailability);
  const { inAccount, members } = useCrewRoster(trip);
  const runs = proposedRuns(trip.availability);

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
            <button
              type="button"
              className="btn btn-small btn-ghost"
              onClick={() => update((t) => unlockDates(t, locked.fromWindowId))}
            >
              Unlock these dates
            </button>
          </div>
        </div>
      )}

      {!locked && inAccount && runs.length > 0 && members && (
        <div className="card stack-sm">
          <h3>Who can make each day</h3>
          <p className="muted small">
            {members.length === 0 ? 'No answers yet.' : `${members.length} ${members.length === 1 ? 'answer' : 'answers'} so far.`}{' '}
            <a href={href({ page: 'trip', id: trip.id, tab: 'who' })}>See who</a>
          </p>
          <DayCounts runs={runs} total={members.length}
            counts={countsByDay(members.map((m) => m.days), daysOfRuns(runs))} />
        </div>
      )}

      {!locked && <div className="card stack-sm">
        {trip.availability ? (
          <ProposalEditor trip={trip} update={update} onSaved={(changed) => {
            // Back to the Plan Board, where Let your Crew know waits when the Crew may have the link (Dot, December 23, 2026).
            if (changed && crewMayHaveLink(trip, members?.length ?? 0)) update((t) => ({ ...t, unsharedChange: { kind: 'proposed' } }));
            go({ page: 'trip', id: trip.id, tab: 'plan' });
          }}>
            <ManualDates key={String(trip.availability.lengthNights ?? null)} trip={trip} update={update} />
          </ProposalEditor>
        ) : (
          <ManualDates trip={trip} update={update} />
        )}
      </div>}
    </div>
  );
}
