import { useId, useState } from 'react';
import { CalendarPlus, ChevronDown } from 'lucide-react';
import { useCloud } from '../state/store';
import { Reveal } from './Reveal';
import { href } from './router';

/**
 * How this device subscribes to a calendar address. Apple's open `webcal:` themselves. Google Calendar's
 * Android app can't subscribe, so a phone there gets only the file. On other computers nothing may answer
 * `webcal:`, so the link opens Google Calendar's own page for it.
 */
function subscribeLink(path: string): { label: string; url: string } | null {
  const feed = `webcal://${window.location.host}${path}`;
  if (/Android/i.test(navigator.userAgent)) return null;
  if (/iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent)) return { label: 'Subscribe', url: feed };
  return { label: 'Subscribe in Google Calendar', url: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(feed)}` };
}

/** Where the Worker serves a calendar (src/worker/invite.ts): by the group link's token, or the Planner's own. */
const calendarPath = (token: string) => `${href({ page: 'invite', token })}/calendar.ics`;

/**
 * Reminders from the person's own calendar (CREW-11): **Subscribe** first, then **Add to calendar**.
 * ifcancan sends nothing and records nothing about who tapped. With `later`, there's nothing to add yet, so
 * only subscribing helps. Without a token the buttons wait for it.
 */
export function Reminders({ label, note, token, later = false, error, onOpen }: {
  label: string; note: string; token: string | null; later?: boolean; error?: string | null; onOpen?: () => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const path = token && calendarPath(token);
  const subscribe = subscribeLink(path ?? '');
  if (!subscribe && later) return null;
  const waiting = path ? {} : { 'aria-disabled': true };
  return (
    <div className="reminders">
      <button type="button" className="list-row" aria-expanded={open} aria-controls={id} onClick={() => { if (!open) onOpen?.(); setOpen(!open); }}>
        <CalendarPlus size={18} aria-hidden />{label}<ChevronDown size={18} aria-hidden />
      </button>
      <Reveal id={id} open={open}><div className="reminders-body">
        <p>{note}{!later && (subscribe ? ' Subscribe keeps up if the date changes. Add to calendar adds it once.' : ' If the date changes, add it again.')}</p>
        {error ? <p className="signin-error" role="alert">{error}</p> : <>
          {subscribe && <a className="btn" role="link" href={path ? subscribe.url : undefined} {...(subscribe.url.startsWith('https:') ? { target: '_blank', rel: 'noreferrer' } : {})} {...waiting}>{subscribe.label}</a>}
          {!later && <a className={subscribe ? 'btn btn-ghost' : 'btn'} role="link" href={path ? `${path}?file` : undefined} {...waiting}>Add to calendar</a>}
        </>}
      </div></Reveal>
    </div>
  );
}

/**
 * The same choice as full buttons, in the answer's box once someone is in (Dot, December 31, 2026). **Add to
 * calendar** leads here, because it's the same on every phone and says what it does.
 */
export function AddToCalendar({ token }: { token: string }) {
  const path = calendarPath(token);
  const subscribe = subscribeLink(path);
  return (
    <div className="invite-calendar">
      <a className="signin-primary" href={`${path}?file`}><CalendarPlus size={20} aria-hidden />Add to calendar</a>
      {subscribe && <a className="signin-secondary" href={subscribe.url} {...(subscribe.url.startsWith('https:') ? { target: '_blank', rel: 'noreferrer' } : {})}>{subscribe.label}</a>}
      <p className="signin-hint">{subscribe ? 'Subscribe keeps up if the date changes.' : 'If the date changes, add it again.'}</p>
    </div>
  );
}

const KEY = (id: string) => `atlas:calendar:${id}`;
const kept = (id: string) => { try { return localStorage.getItem(KEY(id)); } catch { return null; } };

/**
 * The Planner's own calendar (CREW-12): the same dates, with **Check in with your Crew**. Its address is made
 * when they first open this, and this browser keeps it, because the server keeps only a digest.
 */
export function PlannerReminders({ ventureId }: { ventureId: string }) {
  const { crew } = useCloud();
  const [token, setToken] = useState(() => kept(ventureId));
  const [error, setError] = useState<string | null>(null);
  if (!crew) return null;
  const load = async () => {
    if (token) return;
    setError(null);
    try {
      const made = await crew.plannerCalendar(ventureId);
      try { localStorage.setItem(KEY(ventureId), made); } catch { /* Another is made next time. */ }
      setToken(made);
    } catch (e) {
      setError(`${(e as Error).message}. Close this and open it to try again.`);
    }
  };
  return <Reminders label="Add to my calendar" note="Your deadlines and dates, with a check-in two days before each deadline."
    token={token} error={error} onOpen={() => void load()} />;
}
