import { useId, useState } from 'react';
import type { CrewMember } from '../cloud/crew';
import { awaitsShare } from '../domain/dateChange';
import { nudgeFor, type Nudge } from '../domain/nudge';
import { dateOrderOf } from '../domain/share';
import type { Trip } from '../domain/types';
import { useCloud, useStoreActions } from '../state/store';
import { Reveal } from './Reveal';
import { href } from './router';
import { ShareMenu } from './ShareMenu';
import { useInviteShare } from './useInviteShare';

const KEY = (id: string) => `atlas:nudge:${id}`;
const dismissed = (id: string) => { try { return localStorage.getItem(KEY(id)); } catch { return null; } };

/**
 * The nudge for the Plan Board (CREW-12), or null. **Not now**, or sending it, puts it away for this
 * deadline, on this device only. News the Crew hasn't been told comes first, so it waits for that.
 */
export function useNudge(trip: Trip, members: CrewMember[] | null) {
  const nudge = members && !awaitsShare(trip) ? nudgeFor(trip, members) : null;
  const [away, setAway] = useState(() => dismissed(trip.id));
  return {
    nudge, showing: !!nudge && away !== nudge.key,
    putAway: () => {
      if (!nudge) return;
      try { localStorage.setItem(KEY(trip.id), nudge.key); } catch { /* It comes back next visit. */ }
      setAway(nudge.key);
    },
  };
}

/** Who has answered, the last day, and **Send a reminder** with its fixed messages. */
export function NudgeCard({ trip, nudge, showing, putAway }: { trip: Trip } & ReturnType<typeof useNudge>) {
  if (!nudge) return null;
  return <Reveal open={showing} lazy><Card key={nudge.key} trip={trip} nudge={nudge} onDone={putAway} /></Reveal>;
}

function Card({ trip, nudge, onDone }: { trip: Trip; nudge: Nudge; onDone: () => void }) {
  const id = useId();
  const { saveInvitation } = useStoreActions();
  const { crew } = useCloud();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState(nudge.messages[0]);
  const url = `${window.location.origin}${href({ page: 'invite', token: trip.groupToken! })}`;
  const sharer = useInviteShare({
    title: trip.name, url, text: message, mailText: message, resetKey: trip.id,
    save: () => saveInvitation(trip, { cardTheme: 'storm', cardDateFormat: dateOrderOf() }),
    onShared: () => setSent(true),
  });
  return (
    <section className="let-crew-know nudge stack-sm" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{nudge.title}</h2>
      <p className="board-local">{nudge.deadline}</p>
      <Reveal id={id} open={open} lazy><fieldset className="let-crew-choices">
        <legend className="sr-only">Your message</legend>
        {nudge.messages.map((text) => <label key={text}>
          <input type="radio" name={id} checked={message === text} onChange={() => { sharer.clear(); setMessage(text); }} />{text}
        </label>)}
      </fieldset></Reveal>
      <div className="board-actions">
        <button type="button" className="btn btn-primary btn-small" disabled={sharer.saving} aria-busy={sharer.saving}
          onClick={() => { if (open) void sharer.share(); else { setOpen(true); void crew?.recordTap(trip.groupToken!, 'reminder_tapped'); } }}>{open ? 'Share' : 'Send a reminder'}</button>
        <button type="button" className="btn btn-ghost btn-small" onClick={onDone}>{sent ? 'Done' : 'Not now'}</button>
      </div>
      <ShareMenu sharer={sharer} copyLabel="Copy message" />
    </section>
  );
}
