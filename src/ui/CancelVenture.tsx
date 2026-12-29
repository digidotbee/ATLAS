import { useEffect, useRef, useState } from 'react';
import { CircleX } from 'lucide-react';
import { bookings } from '../domain/cancel';
import { Reveal } from './Reveal';
import { go } from './router';
import { useStoreActions } from '../state/store';
import type { Trip } from '../domain/types';

/**
 * **Cancel Venture** (CREW-13, D22), last in **Edit Venture**, away from the main actions. It opens
 * **Cancel this Venture?** in its place: what the Crew sees, that it's final, and what's marked
 * **Booked**, because only the Planner can cancel those with whoever took the booking.
 */
export function CancelVenture({ trip }: { trip: Trip }) {
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { cancelVenture } = useStoreActions();
  const heading = useRef<HTMLHeadingElement>(null);
  const row = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (asking) { opened.current = true; heading.current?.focus(); } else if (opened.current) row.current?.focus();
  }, [asking]);
  async function cancel() {
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      await cancelVenture(trip.id);
      // The Plan Board takes over from here, starting with Let your Crew know.
      go({ page: 'trip', id: trip.id, tab: 'plan' });
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }
  const booked = bookings(trip);
  return (
    <div className="cancel-venture">
      <Reveal open={!asking} lazy>
        <button type="button" ref={row} className="list-row danger" onClick={() => setAsking(true)}><CircleX size={18} aria-hidden />Cancel Venture</button>
      </Reveal>
      <Reveal open={asking} lazy>
        <section className="stack-sm" aria-labelledby="cancel-venture-title" onKeyDown={(e) => { if (e.key === 'Escape' && !saving) setAsking(false); }}>
          <h2 id="cancel-venture-title" ref={heading} tabIndex={-1}>Cancel this Venture?</h2>
          <p>Your Crew will see it was cancelled. You can’t undo this.</p>
          {booked.length > 0 && <div className="cancel-booked">
            <h3>You’ll still need to cancel your bookings</h3>
            <ul>{booked.map((c) => <li key={c.id}>{c.name}</li>)}</ul>
          </div>}
          {error && <p role="alert">{error}</p>}
          <div className="board-actions">
            <button type="button" className="btn danger" disabled={saving} aria-busy={saving} onClick={() => void cancel()}>{saving ? 'Cancelling…' : 'Cancel Venture'}</button>
            <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => setAsking(false)}>Keep it</button>
          </div>
        </section>
      </Reveal>
    </div>
  );
}

