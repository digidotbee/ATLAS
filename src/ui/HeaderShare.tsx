import { useEffect, useRef } from 'react';
import { Send } from 'lucide-react';
import { awaitsShare, changeMessage, isLockedDate, withShared } from '../domain/dateChange';
import { dateOrderOf, inviteMessage, needsRsvpBy, rsvpBySettled } from '../domain/share';
import type { Trip } from '../domain/types';
import { useStoreActions, useVentures } from '../state/store';
import { href } from './router';
import { ShareMenu } from './ShareMenu';
import { useInviteShare } from './useInviteShare';

/**
 * **Share** in the app's header on Venture pages outside the Plan Board (LAUNCH-06; Dot, December 23, 2026), so
 * the Planner can update the Crew from wherever they are. It sends the same link as **Invite your
 * Crew**, with the short message when a new date is waiting to be shared (D7). It appears once
 * **Invite your Crew** has what sharing needs, because that panel asks for it the first time.
 */
export function HeaderShare({ id }: { id: string }) {
  const { data } = useVentures();
  const trip = data.trips.find((t) => t.id === id);
  // A cancelled Venture is shared from its board, with the message that says so (CREW-13).
  if (!trip?.groupToken || trip.cancelledAt || !(trip.maxCrewOptIns || isLockedDate(trip)) || (needsRsvpBy(trip) && !rsvpBySettled(trip))) return null;
  return <ShareButton trip={trip} url={`${window.location.origin}${href({ page: 'invite', token: trip.groupToken })}`} />;
}

function ShareButton({ trip, url }: { trip: Trip; url: string }) {
  const { saveInvitation, savePending, updateTrip } = useStoreActions();
  const kind = trip.unsharedChange?.kind;
  const text = awaitsShare(trip) && (kind === 'date' || kind === 'proposed' || kind === 'rsvp') ? changeMessage(trip, kind) : '';
  const sharer = useInviteShare({
    title: trip.name, url, text, mailText: text || inviteMessage(trip), resetKey: trip.id,
    save: () => saveInvitation(trip, { cardTheme: 'storm', cardDateFormat: dateOrderOf() }),
    onShared: () => {
      if (trip.unsharedChange || (isLockedDate(trip) && !trip.dateShared)) { updateTrip(trip.id, withShared); void savePending(); }
    },
  });
  const root = useRef<HTMLDivElement>(null);
  const open = sharer.menu || !!sharer.status || !!sharer.manual;
  const { clear } = sharer;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) clear(); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      clear();
      root.current?.querySelector('button')?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  });
  return (
    <div className="header-share" ref={root}>
      <button type="button" className="btn btn-small" aria-label="Share with your Crew" title="Share with your Crew"
        disabled={sharer.saving} aria-busy={sharer.saving} onClick={() => void sharer.share()}>
        <Send size={16} aria-hidden /><span>Share</span>
      </button>
      {open && <div className="header-share-menu stack-sm"><ShareMenu sharer={sharer} /></div>}
    </div>
  );
}
