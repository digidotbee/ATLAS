import { chosenDate, nightsBetween } from '../domain/budget';
import { endsNextDay } from '../domain/newTrip';
import { plannerZoneSuffix, ventureTimeZone } from '../domain/timeZone';
import type { Availability, TripConstraints } from '../domain/types';
import { setWindowStatus } from '../domain/windows';
import { useStore } from '../state/store';
import { Banner, formatDate, formatLocalTime, NEXT_DAY_SUFFIX } from './common';
import { href } from './router';
import type { TabProps } from './TripView';
import { AvailabilityCard } from './AvailabilityCard';
import { EstimatesCard } from './EstimatesCard';
import { WindowsCard } from './WindowsCard';
import { ManualDates } from './ManualDates';
import { ProposalEditor } from './ProposalEditor';
import { DayCounts } from './CrewCalendar';
import { countsByDay, daysOfRuns } from '../domain/crewAnswer';
import { proposedRuns } from '../domain/proposal';
import { useCrewRoster } from './useCrewRoster';

const emptyAvailability = (): Availability => ({ earliestDeparture: '', latestReturn: '', preferredRanges: [], excludedRanges: [] });

export function DatesTab({ trip, update }: TabProps) {
  const { data } = useStore();
  const defaultCons: TripConstraints = { departureAirport: data.profile.homeAirport, minNights: null, preferredNights: null, maxNights: null };
  const av = trip.availability ?? emptyAvailability();
  const cons = trip.constraints ?? defaultCons;
  // Build from the latest trip state, not this render's copy, so quick successive edits are never lost.
  const setAv = (p: Partial<Availability>) => update((t) => ({ ...t, availability: { ...(t.availability ?? emptyAvailability()), ...p } }));
  const setCons = (p: Partial<TripConstraints>) => update((t) => ({ ...t, constraints: { ...(t.constraints ?? defaultCons), ...p } }));
  const span = nightsBetween(av.earliestDeparture, av.latestReturn);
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
              onClick={() =>
                update((t) =>
                  locked.fromWindowId ? setWindowStatus(t, locked.fromWindowId, 'kept') : { ...t, chosenDateId: null },
                )
              }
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
          <ProposalEditor trip={trip} update={update}>
            <ManualDates key={String(trip.availability.lengthNights ?? null)} trip={trip} update={update} />
          </ProposalEditor>
        ) : (
          <ManualDates trip={trip} update={update} />
        )}
      </div>}
      <details className="card stack">
        <summary>Optional travel planning tools</summary>
        <AvailabilityCard av={av} cons={cons} setAv={setAv} setCons={setCons} span={span} timeZone={ventureTimeZone(trip)} />
        <EstimatesCard trip={trip} update={update} />
        <WindowsCard trip={trip} update={update} />
      </details>
    </div>
  );
}
