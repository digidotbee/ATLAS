import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { chosenDate } from '../domain/budget';
import { cardFieldsOf } from '../domain/card/fields';
import { ventureSlideSvg } from '../domain/card/svg';
import { dateOrderOf } from '../domain/share';
import { canCancel } from '../domain/cancel';
import { duplicateTrip } from '../domain/factory';
import type { Trip } from '../domain/types';
import { useVentures, useStoreActions } from '../state/store';
import { ImportOffer } from './ImportOffer';
import { NoticeList } from './Notices';
import { useCrewCounts } from './useCrewRoster';
import { useVenturePhoto } from './useCardPhoto';
import { usePlannerName } from './usePlannerName';
import { placeLine, standing, VentureCard, whenText } from './VentureCard';
import { todayISO } from './common';
import { go, href } from './router';
import { Welcome } from './Welcome';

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
    const menu = list.current;
    const anchor = ref.current;
    if (!open || !menu || !anchor) return;
    const header = document.querySelector('.app-header');
    const nav = document.querySelector('.bottom-nav');
    const place = () => {
      const box = anchor.getBoundingClientRect();
      menu.classList.toggle('from-left', box.right < menu.offsetWidth);
      // Reserve the fixed bars, the 4px trigger gap and 4px of clearance.
      const above = box.top - (header?.getBoundingClientRect().bottom ?? 0) - 8;
      const below = (nav?.getBoundingClientRect().top || window.innerHeight) - box.bottom - 8;
      const up = menu.scrollHeight + menu.offsetHeight - menu.clientHeight > below && above > below;
      menu.classList.toggle('opens-up', up);
      menu.style.maxHeight = Math.max(0, up ? above : below) + 'px';
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place);
    };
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
          {t.cancelledAt && workspace ? null : workspace ? (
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
          {/* A live Venture with a Crew is cancelled, which tells them; exiting would only break their link (CREW-13). */}
          {!workspace && !canCancel(t, todayISO()) && <button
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
  return <VentureCard t={t} photo={useVenturePhoto(t)} heading={heading} spots={counts[t.id] ?? null} link={href({ page: 'trip', id: t.id, tab: 'plan' })} actions={menu && <TripMenu t={t} />} />;
}

/** Soonest first, then the ones still finding a date (latest edit first). A Venture that's over is never next. */
export function inOrder(trips: Trip[], today = todayISO()): { next: Trip | null; rest: Trip[]; past: Trip[] } {
  const start = (t: Trip) => chosenDate(t)!.start;
  const over = (t: Trip) => (chosenDate(t)!.end || start(t)) < today;
  const cancelled = trips.filter((t) => t.cancelledAt).sort((a, b) => b.cancelledAt!.localeCompare(a.cancelledAt!));
  const live = trips.filter((t) => !t.cancelledAt);
  const dated = live.filter((t) => chosenDate(t)).sort((a, b) => start(a).localeCompare(start(b)));
  const open = live.filter((t) => !chosenDate(t)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const [next = null, ...rest] = [...dated.filter((t) => !over(t)), ...open];
  return { next, rest, past: [...cancelled, ...dated.filter(over).reverse()] };
}

/** The next Venture as its slide, the way the Crew sees it, with the way in under it. */
function NextVenture({ t, spots }: { t: Trip; spots: number | null }) {
  const id = `next-${useId()}`;
  const planner = usePlannerName();
  const fields = cardFieldsOf(t, planner, dateOrderOf(), useVenturePhoto(t));
  const lines = [placeLine(t), standing(t, spots)].filter(Boolean);
  const date = chosenDate(t);
  const timed = !!(date?.startTime || date?.endTime);
  const link = href({ page: 'trip', id: t.id, tab: 'plan' });
  return (
    <section className="next-venture" aria-labelledby={`${id}-name`}>
      <h1 id={`${id}-name`} aria-label={`Next up: ${t.name}`}>Next up</h1>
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

/** How many Ventures Home lists under the next one; the rest are one tap away on **Ventures**. */
const ON_HOME = 4;

export function TripList() {
  const counts = useCrewCounts();
  const { data } = useVentures();
  const { next, rest, past } = inOrder(data.trips);
  if (data.trips.length === 0) {
    return (
      <main className="page home">
        <NoticeList />
        {/* The key carries its "Imported" message over to the list when the first Venture arrives. */}
        <ImportOffer key="import" where="home" />
        <Welcome />
      </main>
    );
  }
  // With nothing ahead, the ones that are over take the list, so Home is never blank.
  const listed = next ? rest : past;
  return (
    <main className="page home">
      <NoticeList />
      {next && <NextVenture t={next} spots={counts[next.id] ?? null} />}
      <ImportOffer key="import" where="home" />
      <section aria-label="Your Ventures">
        {(listed.length > 0 || past.length > 0) && <div className="section-head">
          {next ? <h2>{rest.length > 0 ? 'Also coming up' : 'Your Ventures'}</h2> : <h1>Past Ventures</h1>}
          <a className="text-link" href={href({ page: 'all' })}>View all</a>
        </div>}
        {listed.length > 0 && <div className="venture-list">{listed.slice(0, ON_HOME).map((t) => <VentureRow key={t.id} t={t} counts={counts} heading={next ? 'h3' : 'h2'} />)}</div>}
        <a className={`btn home-start${next ? '' : ' btn-primary'}`} href={href({ page: 'new' })}>Start a Venture <span aria-hidden="true">→</span></a>
      </section>
    </main>
  );
}

export function AllTrips() {
  const counts = useCrewCounts();
  const { data } = useVentures();
  const { next, rest, past } = inOrder(data.trips);
  const rows = (trips: Trip[], heading: 'h2' | 'h3') => (
    <div className="venture-list">{trips.map((t) => <VentureRow key={t.id} t={t} counts={counts} heading={heading} menu />)}</div>
  );
  return (
    <main className="page home">
      <div className="section-head">
        <h1>Your Ventures</h1>
        <a className="btn btn-primary btn-small" href={href({ page: 'new' })}>Start a Venture</a>
      </div>
      {data.trips.length === 0 && (
        <div className="empty home-empty">
          <p>No Ventures yet. They’ll appear here as you make them.</p>
        </div>
      )}
      {next && rows([next, ...rest], 'h2')}
      {past.length > 0 && <>
        <div className="section-head"><h2>{past.some((t) => t.cancelledAt) ? 'Past and cancelled' : 'Past'}</h2></div>
        {rows(past, 'h3')}
      </>}
    </main>
  );
}
