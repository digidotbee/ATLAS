import { useCrewCounts } from './useCrewRoster';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { chosenDate } from '../domain/budget';
import { duplicateTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { useVentures, useCloud, useStoreActions } from '../state/store';
import { ImportOffer } from './ImportOffer';
import { NoticeList } from './Notices';
import { Landscape } from './Landscape';
import { VentureCard } from './VentureCard';
import { go, href } from './router';

export { tripStatus } from './VentureCard';

export function TripMenu({ t, workspace = false }: { t: Trip; workspace?: boolean }) {
  const { addTrip, deleteTrip } = useStoreActions();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  // The menu opens leftward from its button. When a long title pushes the button to the left edge on
  // a phone, it opens rightward instead, so it never leaves the screen.
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (open && list.current && list.current.getBoundingClientRect().left < 0) list.current.classList.add('from-left');
  }, [open]);
  return (
    <div className="trip-menu" ref={ref}>
      <button type="button" className="more-btn" aria-haspopup="menu" aria-expanded={open} aria-label={`Actions for ${t.name}`} onClick={() => setOpen((o) => !o)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && (
        <div className="trip-menu-list" role="menu" ref={list}>
          {workspace ? (
            <>
              <a role="menuitem" href={href({ page: 'trip', id: t.id, tab: 'setup' })}>Edit Venture</a>
              <a role="menuitem" href={href({ page: 'trip', id: t.id, tab: 'dates' })}>Review dates</a>
            </>
          ) : (
            <a role="menuitem" href={href({ page: 'trip', id: t.id, tab: 'plan' })}>Open</a>
          )}
          <a role="menuitem" href={href({ page: 'print', id: t.id })}>
            Print one-sheet
          </a>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const copy = duplicateTrip(t);
              addTrip(copy);
              setOpen(false);
              go({ page: 'trip', id: copy.id, tab: 'plan' });
            }}
          >
            Duplicate
          </button>
          {!workspace && <button
            type="button"
            role="menuitem"
            className="danger"
            onClick={() => {
              setOpen(false);
              if (confirm(`Exit “${t.name}”? This removes the Venture and all its research from every synced device and can't be undone.`)) deleteTrip(t.id);
            }}
          >
            Exit Venture
          </button>}
        </div>
      )}
    </div>
  );
}

function TripCard({ t, featured, upcoming, counts }: { t: Trip; featured?: boolean; upcoming?: boolean; counts: Record<string, number> }) {
  return <VentureCard t={t} featured={featured} upcoming={upcoming} spots={counts[t.id] ?? null} link={href({ page: 'trip', id: t.id, tab: 'plan' })} actions={<TripMenu t={t} />} />;
}

function split(trips: Trip[]) {
  const upcoming = trips.filter((t) => chosenDate(t)).sort((a, b) => chosenDate(a)!.start.localeCompare(chosenDate(b)!.start));
  const planning = trips.filter((t) => !chosenDate(t)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { upcoming, planning };
}

export function TripList() {
  const counts = useCrewCounts();
  const { data } = useVentures();
  const { cloud } = useCloud();
  const { upcoming, planning } = split(data.trips);
  const start = (
    <a className="btn btn-primary btn-lg" href={href({ page: 'new' })}>
      Start a Venture <span aria-hidden="true">→</span>
    </a>
  );
  const [next, ...laterTrips] = upcoming;
  return (
    <div className="page home">
      <NoticeList />
      <section className="hero-card">
        <Landscape />
        <div className="hero-copy">
          <h1 className="hero-title">
            Good things <span className="accent">await.</span>
          </h1>
          <p className="hero-subtitle">
            Gather your people. Pick a date. Plan something worth looking forward to together.
          </p>
          {/* LAUNCH-05: signed out, a Planner who already has an account logs in beside Start a Venture. */}
          {cloud.mode === 'on' && !cloud.checking && !cloud.user
            ? <div className="hero-actions">{start}<a className="btn btn-lg hero-login" href={href({ page: 'login', next: '/' })}>Log in</a></div>
            : start}
        </div>
      </section>

      <ImportOffer where="home" />

      {data.trips.length === 0 ? (
        <div className="empty home-empty">
          <p>No Ventures yet. Your Ventures appear here and are saved automatically.</p>
        </div>
      ) : (
        <>
          {upcoming.length > 0 && (
            <section className="trip-section">
              <div className="section-head">
                <h2 className="section-label">Upcoming · {upcoming.length}</h2>
                <a className="view-all" href={href({ page: 'all' })}>
                  View all <span aria-hidden="true">→</span>
                </a>
              </div>
              <TripCard t={next} counts={counts} featured upcoming />
              {laterTrips.length > 0 && (
                <div className="trip-stack">
                  {laterTrips.map((t) => (
                    <TripCard key={t.id} t={t} counts={counts} upcoming />
                  ))}
                </div>
              )}
            </section>
          )}
          {planning.length > 0 && (
            <section className="trip-section">
              <div className="section-head">
                <h2 className="section-label">In planning · {planning.length}</h2>
                {upcoming.length === 0 && (
                  <a className="view-all" href={href({ page: 'all' })}>
                    View all <span aria-hidden="true">→</span>
                  </a>
                )}
              </div>
              <div className="trip-stack">
                {planning.map((t) => (
                  <TripCard key={t.id} t={t} counts={counts} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export function AllTrips() {
  const counts = useCrewCounts();
  const { data } = useVentures();
  const { upcoming, planning } = split(data.trips);
  return (
    <div className="page home">
      <div className="section-head">
        <h1>All Ventures</h1>
        <a className="btn btn-primary" href={href({ page: 'new' })}>
          Make A Plan <span aria-hidden="true">→</span>
        </a>
      </div>
      {data.trips.length === 0 ? (
        <div className="empty">
          <p>No Ventures yet.</p>
        </div>
      ) : (
        <div className="trip-list">
          {upcoming.map((t) => (
            <TripCard key={t.id} t={t} counts={counts} upcoming />
          ))}
          {planning.map((t) => (
            <TripCard key={t.id} t={t} counts={counts} />
          ))}
        </div>
      )}
    </div>
  );
}
