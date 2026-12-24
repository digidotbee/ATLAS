import { useState } from 'react';
import type { CrewSpotRequest } from '../cloud/crew';
import { useCloud, useStoreActions } from '../state/store';
import type { TabProps } from './TripView';
import type { useCrewRoster } from './useCrewRoster';

/**
 * People who opened a full Venture's link and asked for a spot (CREW-05), on the Plan Board's cover
 * and at the top of **Who**. **Make room** raises **Max crew opt-ins** by one and holds that spot for
 * this person, who answers from the link they already have. ORIVOIR emails them if they chose that;
 * otherwise the row asks the Planner to tell them. **Not now** clears the request, and the person isn't told.
 * **Who** keeps a held spot listed until it's answered; the board shows it only on this visit.
 */
export function SpotRequests({ update, roster, onWho = false }:
  Pick<TabProps, 'update'> & { roster: ReturnType<typeof useCrewRoster>; onWho?: boolean }) {
  const { crew } = useCloud();
  const { savePending } = useStoreActions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justMade, setJustMade] = useState<string[]>([]);
  const { open, requests } = roster.asking;
  const shown = onWho ? requests : requests.filter((r) => (r.made ? justMade.includes(r.id) : open));
  if (!crew || (!shown.length && !error)) return null;

  // The database changes the limit, so an edit still waiting to save goes first, and this screen's
  // copy takes the new limit; otherwise the next autosave would put the old one back.
  const change = async (send: () => Promise<number | null>) => {
    setBusy(true);
    setError(null);
    try {
      await savePending();
      const limit = await send();
      if (limit !== null) update((t) => (t.maxCrewOptIns === limit ? t : { ...t, maxCrewOptIns: limit }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      await roster.reload();
      setBusy(false);
    }
  };
  const makeRoom = (asked: CrewSpotRequest) => change(async () => {
    const result = await crew.makeRoom(asked.id);
    if (result.outcome === 'closed') {
      setError(`Joining has closed, so ${asked.name} can’t be let in.`);
      return null;
    }
    setJustMade((ids) => [...ids, asked.id]);
    return result.limit;
  });
  const dismiss = (asked: CrewSpotRequest) => change(async () => (await crew.dismissSpotRequest(asked.id)).limit);

  return (
    <section className={onWho ? 'card spot-requests' : 'spot-requests'} aria-label="Asking for a spot">
      {shown.length > 0 && <ul>
        {shown.map((r) => (
          <li key={r.id}>
            <p>{r.made
              ? <>There’s room for <strong>{r.name}</strong> now. {r.emailed ? 'We emailed them the link.' : 'Let them know: the link they have works.'}</>
              : <><strong>{r.name}</strong> asked to join.</>}</p>
            <div className="spot-actions">
              {!r.made && open && (
                <button type="button" className="btn btn-primary btn-small" disabled={busy} aria-label={`Make room for ${r.name}`}
                  onClick={() => void makeRoom(r)}>Make room</button>
              )}
              <button type="button" className="btn btn-ghost btn-small" disabled={busy}
                aria-label={r.made ? `Take back ${r.name}’s spot` : `Not now, ${r.name}`}
                onClick={() => void dismiss(r)}>{r.made ? 'Take back the spot' : 'Not now'}</button>
            </div>
          </li>
        ))}
      </ul>}
      {shown.some((r) => !r.made) && (
        <p className="muted small">{open
          ? 'Make room raises Max crew opt-ins by one if every spot is taken.'
          : 'Joining has closed, so there’s no room to make.'}</p>
      )}
      {error && <p className="muted small" role="alert">{error}</p>}
    </section>
  );
}
