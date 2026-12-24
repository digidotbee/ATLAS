import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Notices } from '../cloud/crew';
import { useCloud } from '../state/store';
import { href } from './router';

const NONE: Notices = { asked: [], letIn: [] };
const REFRESH_MS = 60_000;

const NoticesContext = createContext<{ notices: Notices; refresh: () => Promise<void> }>({ notices: NONE, refresh: async () => {} });

export const useNotices = () => useContext(NoticesContext);

/** How many people or Ventures are waiting on this person, for the number beside **Home**. */
export const noticeCount = ({ asked, letIn }: Notices): number => asked.reduce((n, a) => n + a.count, 0) + letIn.length;

/**
 * Keeps the signed-in account's notices for the app's pages. `at` is the page being shown: a new page
 * checks again, as do coming back to the tab and each minute it stays in view. A failed check keeps
 * what was there.
 */
export function NoticesProvider({ at, children }: { at: string; children: ReactNode }) {
  const { crew, cloud } = useCloud();
  const user = cloud.mode === 'on' ? cloud.user?.id ?? null : null;
  const [found, setFound] = useState<{ user: string; notices: Notices } | null>(null);
  const refresh = useCallback(async () => {
    if (!crew || !user) return;
    try {
      const notices = await crew.myNotices();
      setFound({ user, notices });
    } catch { /* the next check tries again */ }
  }, [crew, user]);
  useEffect(() => { void refresh(); }, [refresh, at]);
  useEffect(() => {
    const check = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', check);
    const timer = window.setInterval(check, REFRESH_MS);
    return () => {
      document.removeEventListener('visibilitychange', check);
      window.clearInterval(timer);
    };
  }, [refresh]);
  // Never one account's notices under another.
  const notices = found && found.user === user ? found.notices : NONE;
  const value = useMemo(() => ({ notices, refresh }), [notices, refresh]);
  return <NoticesContext.Provider value={value}>{children}</NoticesContext.Provider>;
}

/** The notices at the top of **Home**: a spot to answer, then the people asking the Planner. */
export function NoticeList() {
  const { notices: { asked, letIn } } = useNotices();
  if (!asked.length && !letIn.length) return null;
  return (
    <section className="card notices" aria-label="Waiting on you">
      <ul>
        {letIn.map((n) => (
          <li key={n.token}>
            <p>{n.back
              ? <>{n.planner || 'The Planner'} let you back into <strong>{n.title}</strong>.</>
              : <>There’s room for you in <strong>{n.title}</strong>.</>}</p>
            <a className="btn btn-primary btn-small" href={href({ page: 'invite', token: n.token })} aria-label={`Answer the invitation to ${n.title}`}>Answer</a>
          </li>
        ))}
        {asked.map((n) => (
          <li key={n.ventureId}>
            <p>{n.count === 1
              ? <>{n.name} asked to {n.back ? 'come back to' : 'join'} <strong>{n.title}</strong>.</>
              : <>{n.count} people asked to {n.back ? 'come back to' : 'join'} <strong>{n.title}</strong>.</>}</p>
            <a className="btn btn-primary btn-small" href={href({ page: 'trip', id: n.ventureId, tab: 'plan' })} aria-label={`Review requests for ${n.title}`}>Review</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
