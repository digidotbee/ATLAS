import { useState } from 'react';
import type { CrewSpotRequest } from '../cloud/crew';
import { useCloud, useStoreActions } from '../state/store';
import { useNotices } from './Notices';
import type { useCrewRoster } from './useCrewRoster';

/**
 * People who opened a full Venture's link and asked for a spot (CREW-05), on the Plan Board's cover
 * and at the top of **Who**. **Make room** raises **Max crew opt-ins** by one and holds that spot for
 * this person, who answers from the link they already have. ifcancan emails them if they chose that;
 * otherwise the row asks the Planner to tell them. **Not now** clears the request, and the person isn't told.
 * Once joining has closed on a date that's set (`late`), the same button reads **Let in**, until the start.
 * Someone who missed **RSVP by** can ask to come back (CREW-08): **Let back in** returns their entry at once.
 * **Who** keeps a held spot listed until it's answered; the board shows it only on this visit.
 */
export function SpotRequests({ roster, onWho = false }:
  { roster: ReturnType<typeof useCrewRoster>; onWho?: boolean }) {
  const { crew } = useCloud();
  const { savePending, reloadVentures } = useStoreActions();
  const { refresh } = useNotices();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justMade, setJustMade] = useState<string[]>([]);
  const [justBack, setJustBack] = useState<CrewSpotRequest[]>([]);
  const { open, late, requests } = roster.asking;
  const shown = onWho ? requests : requests.filter((r) => (r.made ? justMade.includes(r.id) : open || r.back));
  if (!crew || (!shown.length && !justBack.length && !error)) return null;

  // The database changes the limit, so an edit still waiting to save goes first, and this screen then
  // takes the new version; otherwise the next edit would be refused as made from the old one.
  const change = async (send: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await savePending();
      await send();
      await reloadVentures();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      await roster.reload();
      void refresh();
      setBusy(false);
    }
  };
  const makeRoom = (asked: CrewSpotRequest) => change(async () => {
    const result = await crew.makeRoom(asked.id);
    if (result.outcome === 'closed') {
      setError(asked.back ? `${asked.name} can’t be let back in now.` : `Joining has closed, so ${asked.name} can’t be let in.`);
      return;
    }
    if (asked.back) setJustBack((list) => [...list, { ...asked, emailed: !!result.emailed }]);
    else setJustMade((ids) => [...ids, asked.id]);
  });
  const dismiss = (asked: CrewSpotRequest) => change(async () => { await crew.dismissSpotRequest(asked.id); });

  return (
    <section className={onWho ? 'card spot-requests' : 'spot-requests'} aria-label="Asking for a spot">
      {shown.length + justBack.length > 0 && <ul>
        {justBack.map((r) => (
          <li key={r.id}>
            <p role="status"><strong>{r.name}</strong> is back in. {r.emailed ? 'We emailed them the link.' : 'Let them know: their link works again until the Venture starts.'}</p>
          </li>
        ))}
        {shown.map((r) => (
          <li key={r.id}>
            <p>{r.made
              ? <>{late ? <>You let <strong>{r.name}</strong> in.</> : <>There’s room for <strong>{r.name}</strong> now.</>} {r.emailed ? 'We emailed them the link.' : 'Let them know: the link they have works.'}</>
              : <><strong>{r.name}</strong> {r.back ? 'missed RSVP by and asked to come back.' : 'asked to join.'}</>}</p>
            <div className="spot-actions">
              {!r.made && (open || r.back) && (
                <button type="button" className="btn btn-primary btn-small" disabled={busy} aria-label={r.back ? `Let ${r.name} back in` : late ? `Let ${r.name} in` : `Make room for ${r.name}`}
                  onClick={() => void makeRoom(r)}>{r.back ? 'Let back in' : late ? 'Let in' : 'Make room'}</button>
              )}
              <button type="button" className="btn btn-ghost btn-small" disabled={busy}
                aria-label={r.made ? `Take back ${r.name}’s spot` : `Not now, ${r.name}`}
                onClick={() => void dismiss(r)}>{r.made ? 'Take back the spot' : 'Not now'}</button>
            </div>
          </li>
        ))}
      </ul>}
      {shown.some((r) => !r.made && !r.back) && (
        <p className="muted small">{open && late
          ? 'Joining has closed, so they need your OK. Let in raises Max crew opt-ins by one if every spot is taken.'
          : open
          ? 'Make room raises Max crew opt-ins by one if every spot is taken.'
          : 'Joining has closed, so there’s no room to make.'}</p>
      )}
      {shown.some((r) => r.back) && <p className="muted small">Let back in raises Max crew opt-ins by one if every spot is taken.</p>}
      {error && <p className="muted small" role="alert">{error}</p>}
    </section>
  );
}
