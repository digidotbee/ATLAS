import { href } from './router';
import { cardDescription, cardFieldsOf, ventureSlideSvg } from '../domain/ventureCard';
import { chosenDate } from '../domain/budget';
import { planAsItStood } from '../domain/cancel';
import { dateOrderOf } from '../domain/share';
import { CrewPlan } from './CrewPlan';
import { LetCrewKnow } from './LetCrewKnow';
import { SyncBadge } from './SyncBadge';
import { TripMenu } from './TripList';
import type { TabProps } from './TripView';
import { usePlannerName } from './usePlannerName';
import { whenText } from './VentureCard';

/** A cancelled Venture for its Planner (CREW-13): the slide, telling the Crew, and the plan as it stood. Nothing can change. */
export function CancelledBoard({ trip, update, focus, showBack }: TabProps & { focus: boolean; showBack?: boolean }) {
  const planner = usePlannerName();
  const fields = cardFieldsOf(trip, planner, dateOrderOf());
  const items = planAsItStood(trip);
  const date = chosenDate(trip);
  return (
    <main className="page narrow plan-board is-cancelled">
      <header className="board-cover">
        <h1 className="board-title">{trip.name} was cancelled.</h1>
        <div className="board-venture-actions">
          {showBack && <a className="board-link" href={href({ page: 'all' })}>All Ventures</a>}
          <TripMenu t={trip} workspace />
        </div>
        <LetCrewKnow trip={trip} update={update} focus={focus} />
        <figure className="venture-slide" role="img" aria-label={cardDescription(fields)} dangerouslySetInnerHTML={{ __html: ventureSlideSvg(fields, 'invite', 'cancelled') }} />
        <p>It was set for {whenText(trip, 'board')}.</p>
      </header>
      {items.length > 0 && <CrewPlan plan={{ items, bring: [], feel: '', avoid: '', notes: '' }} dated={date ? { start: date.start, end: date.end } : null} planner={planner} />}
      <div className="board-meta"><SyncBadge tripId={trip.id} /></div>
    </main>
  );
}
