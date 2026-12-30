import { useEffect, useRef, useState } from 'react';
import { cancelMessages } from '../domain/cancel';
import { awaitsShare, changeMessage, withShared } from '../domain/dateChange';
import { dateOrderOf } from '../domain/share';
import type { Trip } from '../domain/types';
import { useStoreActions } from '../state/store';
import { href } from './router';
import { Reveal } from './Reveal';
import { ShareMenu } from './ShareMenu';
import type { TabProps } from './TripView';
import { useInviteShare } from './useInviteShare';

/**
 * **Let your Crew know** (D7, DATE-03), once a changed date, new proposed dates or a new RSVP date is saved and the
 * Crew may already have the link. **Share** sends the group link with a short message saying what
 * changed (Dot, December 23, 2026); the preview shows the new card. **Not now** leaves **Not
 * shared yet** on the Plan Board and **Who** until any share. After **Lock this date** the card itself
 * shows the locked dates, and **Share the date** sits above it instead (`InviteCrew`, DATE-03).
 */
export function LetCrewKnow({ trip, update, focus = false }: TabProps & { focus?: boolean }) {
  const change = trip.unsharedChange;
  if (!change || change.kind === 'locked' || !awaitsShare(trip)) return null;
  return <ShareStep key={`${trip.id}-${change.kind}`} trip={trip} update={update} kind={change.kind} snoozed={!!change.snoozed} focus={focus} />;
}

function ShareStep({ trip, update, kind, snoozed, focus }: TabProps & { kind: 'date' | 'proposed' | 'rsvp' | 'cancelled'; snoozed: boolean; focus: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focus) heading.current?.focus(); }, [focus]);
  const { saveInvitation, savePending } = useStoreActions();
  const [open, setOpen] = useState(false);
  const url = `${window.location.origin}${href({ page: 'invite', token: trip.groupToken! })}`;
  const choices = kind === 'cancelled' ? cancelMessages(trip) : null;
  const [picked, setPicked] = useState(choices?.[0] ?? '');
  // Read from the Venture each time, so a deadline changed while this waits is in the message.
  const message = kind === 'cancelled' ? picked : changeMessage(trip, kind);
  const sharer = useInviteShare({
    title: trip.name, url, text: message, mailText: message, resetKey: trip.id,
    save: () => saveInvitation(trip, { cardTheme: 'storm', cardDateFormat: dateOrderOf() }),
    // Saved at once: the Planner often leaves for the chat right after sharing.
    onShared: () => { update((t: Trip) => withShared(t)); void savePending(); },
  });
  const what = kind === 'cancelled' ? 'Cancelled' : kind === 'date' ? 'New date' : kind === 'rsvp' ? 'New RSVP date' : 'New dates';

  const asks = !snoozed || open;
  return (
    <div>
      <Reveal open={!asks} lazy><p className="board-local let-crew-reminder">
        {what} · <strong>Not shared yet</strong>{' '}
        <button type="button" className="board-link" onClick={() => setOpen(true)}>Let your Crew know</button>
      </p></Reveal>
      <Reveal open={asks} lazy><section className="let-crew-know stack-sm" aria-labelledby={`let-crew-${trip.id}`}>
        <h2 id={`let-crew-${trip.id}`} ref={heading} tabIndex={-1}>Let your Crew know</h2>
        <p className="board-local">{kind === 'cancelled' ? 'It’s cancelled. Tell them in your group chat.' : kind === 'date'
          ? 'The new date is saved. Your Crew won’t see it until you share it.'
          : kind === 'rsvp' ? 'The new RSVP date is saved. Share it so your Crew knows.'
          : 'Your new dates are saved. Your Crew won’t see them until you share.'}</p>
        {choices ? <fieldset className="let-crew-choices">
          <legend className="sr-only">Your message</legend>
          {choices.map((text) => <label key={text}>
            <input type="radio" name={`message-${trip.id}`} checked={message === text} onChange={() => { sharer.clear(); setPicked(text); }} />{text}
          </label>)}
        </fieldset> : <p className="let-crew-message" aria-label="Your message">{message}</p>}
        <div className="board-actions">
          <button type="button" className="btn btn-primary btn-small" disabled={sharer.saving} aria-busy={sharer.saving}
            onClick={() => void sharer.share()}>Share</button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => {
            sharer.clear();
            setOpen(false);
            if (!snoozed) update((t) => ({ ...t, unsharedChange: t.unsharedChange && { ...t.unsharedChange, snoozed: true } }));
          }}>Not now</button>
        </div>
        <ShareMenu sharer={sharer} copyLabel={choices ? 'Copy message' : undefined} />
      </section></Reveal>
    </div>
  );
}
