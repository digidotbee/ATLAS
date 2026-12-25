import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { chosenDate } from '../domain/budget';
import { cardFieldsOf } from '../domain/card/fields';
import { ventureSlideSvg } from '../domain/card/svg';
import { dateOrderOf } from '../domain/share';
import { duplicateTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { useVentures, useCloud, useStoreActions } from '../state/store';
import { ImportOffer } from './ImportOffer';
import { NoticeList } from './Notices';
import { useCrewCounts } from './useCrewRoster';
import { placeLine, standing, VentureCard, whenText } from './VentureCard';
import { todayISO } from './common';
import { BASE, go, href } from './router';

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

function VentureRow({ t, counts, heading, menu }: { t: Trip; counts: Record<string, number>; heading: 'h2' | 'h3'; menu?: boolean }) {
  return <VentureCard t={t} heading={heading} spots={counts[t.id] ?? null} link={href({ page: 'trip', id: t.id, tab: 'plan' })} actions={menu && <TripMenu t={t} />} />;
}

/** Soonest first, then the ones still finding a date (latest edit first), then the ones that are over. */
export function inOrder(trips: Trip[], today = todayISO()): { next: Trip | null; rest: Trip[] } {
  const start = (t: Trip) => chosenDate(t)!.start;
  const over = (t: Trip) => (chosenDate(t)!.end || start(t)) < today;
  const dated = trips.filter((t) => chosenDate(t)).sort((a, b) => start(a).localeCompare(start(b)));
  const open = trips.filter((t) => !chosenDate(t)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const ahead = [...dated.filter((t) => !over(t)), ...open];
  return { next: ahead[0] ?? null, rest: [...ahead.slice(1), ...dated.filter(over).reverse()] };
}

/** The next Venture as its slide, the way the Crew sees it, with the way in under it. */
function NextVenture({ t, spots }: { t: Trip; spots: number | null }) {
  const id = `next-${useId()}`;
  const fields = cardFieldsOf(t, '', dateOrderOf());
  const lines = [placeLine(t), standing(t, spots)].filter(Boolean);
  const date = chosenDate(t);
  const timed = !!(date?.startTime || date?.endTime);
  const link = href({ page: 'trip', id: t.id, tab: 'plan' });
  return (
    <section className="next-venture" aria-labelledby={`${id}-name`}>
      <h1 id={`${id}-name`} className="sr-only">Next: {t.name}</h1>
      <a className="venture-slide" href={link} tabIndex={-1} aria-hidden="true" dangerouslySetInnerHTML={{ __html: ventureSlideSvg(fields, 'invite', id) }} />
      <div className="next-venture-foot">
        <div>
          {/* The slide shows the dates; only an evening with set times needs them said again. */}
          <p className={timed ? undefined : 'sr-only'}>{whenText(t)}</p>
          {lines.map((line) => <p key={line}>{line}</p>)}
        </div>
        <a className="btn btn-primary" href={link} aria-label={`Open it: ${t.name}`}>Open it <span aria-hidden="true">→</span></a>
      </div>
    </section>
  );
}

/** Before there's a Venture: the printed picture, the promise and the way to start (Dot's layout). */
function Welcome() {
  const { cloud } = useCloud();
  return (
    <section className="welcome">
      <picture className="welcome-picture">
        <source media="(min-width: 800px)" type="image/avif" srcSet={`${BASE}home/welcome-desktop.avif`} width="1600" height="800" />
        <source media="(min-width: 800px)" type="image/webp" srcSet={`${BASE}home/welcome-desktop.webp`} width="1600" height="800" />
        <source type="image/avif" srcSet={`${BASE}home/welcome-phone.avif`} />
        <img src={`${BASE}home/welcome-phone.webp`} width="1080" height="819" alt="Three prints on one old magazine page: surfers under a breaking wave, two friends laughing, and Monument Valley at dusk." />
      </picture>
      <div className="welcome-copy">
        <h1 className="welcome-title">Good things <em>await.</em></h1>
        <p>Gather your people. Pick a date.<br />Plan something together.</p>
        <div className="welcome-actions">
          <a className="btn btn-primary" href={href({ page: 'new' })}>Start a Venture <span aria-hidden="true">→</span></a>
          {/* LAUNCH-05: signed out, a Planner who already has an account logs in beside Start a Venture. */}
          {cloud.mode === 'on' && !cloud.checking && !cloud.user && <a className="text-link" href={href({ page: 'login', next: '/' })}>Log in</a>}
        </div>
      </div>
    </section>
  );
}

/** How many Ventures Home lists under the next one; the rest are one tap away on **Ventures**. */
const ON_HOME = 4;

export function TripList() {
  const counts = useCrewCounts();
  const { data } = useVentures();
  const { next, rest } = inOrder(data.trips);
  const empty = data.trips.length === 0;
  return (
    <main className="page home">
      <NoticeList />
      {empty ? <Welcome /> : next && <NextVenture t={next} spots={counts[next.id] ?? null} />}
      <ImportOffer where="home" />
      {empty ? (
        <section className="empty home-empty">
          <h2>Your Ventures</h2>
          <p>No Ventures yet. They’ll appear here as you make them.</p>
        </section>
      ) : (
        <section aria-label="Your Ventures">
          {rest.length > 0 && <div className="section-head">
            {next ? <h2>Your Ventures</h2> : <h1>Your Ventures</h1>}
            <a className="text-link" href={href({ page: 'all' })}>View all</a>
          </div>}
          {rest.length > 0 && <div className="venture-list">{rest.slice(0, ON_HOME).map((t) => <VentureRow key={t.id} t={t} counts={counts} heading={next ? 'h3' : 'h2'} />)}</div>}
          <a className="btn home-start" href={href({ page: 'new' })}>Start a Venture <span aria-hidden="true">→</span></a>
        </section>
      )}
    </main>
  );
}

export function AllTrips() {
  const counts = useCrewCounts();
  const { data } = useVentures();
  const { next, rest } = inOrder(data.trips);
  return (
    <main className="page home">
      <div className="section-head">
        <h1>Your Ventures</h1>
        <a className="btn btn-primary btn-small" href={href({ page: 'new' })}>Start a Venture</a>
      </div>
      {data.trips.length === 0 ? (
        <div className="empty home-empty">
          <p>No Ventures yet. They’ll appear here as you make them.</p>
        </div>
      ) : (
        <div className="venture-list">
          {[...(next ? [next] : []), ...rest].map((t) => <VentureRow key={t.id} t={t} counts={counts} heading="h2" menu />)}
        </div>
      )}
    </main>
  );
}
