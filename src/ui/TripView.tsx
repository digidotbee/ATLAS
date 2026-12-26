import { ChevronLeft } from 'lucide-react';
import type { Trip } from '../domain/types';
import { useVentures, useStoreActions } from '../state/store';
import { BudgetPanel } from './BudgetPanel';
import { BudgetPill, BudgetTab } from './BudgetTab';
import { DatesTab } from './DatesTab';
import { PlanBoard } from './PlanBoard';
import { href, type TripTab } from './router';
import { SyncBadge } from './SyncBadge';
import { TripMenu } from './TripList';
import { WhoTab } from './WhoTab';

export interface TabProps {
  trip: Trip;
  update: (fn: (t: Trip) => Trip) => void;
}

export function TripView({ id, tab }: { id: string; tab: TripTab }) {
  const { data } = useVentures();
  const { updateTrip } = useStoreActions();
  const trip = data.trips.find(t => t.id === id);
  if (!trip) return (
    <div className="page narrow">
      <h1>Venture not found</h1>
      <p>It may have been deleted, or it hasn't synced to this device yet.</p>
      <a className="btn" href={href({ page: 'trips' })}>Back to Ventures</a>
    </div>
  );
  const props: TabProps = { trip, update: fn => updateTrip(id, fn) };
  if (tab === 'plan' || tab === 'setup') return <PlanBoard key={trip.id} {...props} editing={tab === 'setup'} />;
  return (
    <div className={tab === 'budget' ? 'page wide trip-page' : 'page wide trip-page about-crew'}>
      <header className="trip-header">
        <a className="crumb" href={href({ page: 'trip', id, tab: 'plan' })}><ChevronLeft size={16} aria-hidden />Plan Board</a>
        <TripMenu key={tab} t={trip} workspace />
        <h1>{trip.name}</h1>
        {/* The budget panel beside these pages says the target; the budget page's own tab marks itself. */}
        {tab === 'budget' && <BudgetPill trip={trip} active />}
      </header>
      <div className="trip-layout">
        <main className="trip-main">
          {tab === 'dates' && <DatesTab {...props} />}
          {tab === 'budget' && <BudgetTab {...props} />}
          {tab === 'who' && <WhoTab {...props} />}
        </main>
        <BudgetPanel trip={trip} />
      </div>
      <SyncBadge tripId={trip.id} />
    </div>
  );
}
