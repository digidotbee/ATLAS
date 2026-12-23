import { useEffect, useRef, useState } from 'react';
import { awaitsShare, changeMessage, scheduleOf, scheduleText, withShared } from '../domain/dateChange';
import { dateOrderOf, inviteMessage, shortDate } from '../domain/share';
import type { Trip } from '../domain/types';
import { useStoreActions } from '../state/store';
import { href } from './router';
import { ShareMenu } from './ShareMenu';
import { useThemePref } from './theme';
import type { TabProps } from './TripView';
import { useInviteShare } from './useInviteShare';

/**
 * **Let your Crew know** (D7, DATE-03), once a changed date or new proposed dates are saved and the
 * Crew may already have the link. **Share** sends the group link with a short message saying what
 * changed (Dot, December 23, 2026); the preview shows the new card. **Not now** leaves **Not
 * shared yet** on the Plan Board and **Who** until any share. After **Lock this time** the same step
 * is **Share the date** (DATE-03), with the link alone.
 */
export function LetCrewKnow({ trip, update, focus = false }: TabProps & { focus?: boolean }) {
  const change = trip.unsharedChange;
  if (!change || !awaitsShare(trip)) return null;
  return <ShareStep key={trip.id} trip={trip} update={update} kind={change.kind} snoozed={!!change.snoozed} focus={focus} />;
}

function ShareStep({ trip, update, kind, snoozed, focus }: TabProps & { kind: 'locked' | 'date' | 'proposed'; snoozed: boolean; focus: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focus) heading.current?.focus(); }, [focus]);
  const { saveInvitation, savePending } = useStoreActions();
  const [, , theme] = useThemePref();
  const [open, setOpen] = useState(false);
  const url = `${window.location.origin}${href({ page: 'invite', token: trip.groupToken! })}`;
  // **Share the date** sends the link alone, as the invitation does (PRD v0.54): the preview shows
  // the dates and RSVP by. A change says in words what changed. Email always carries the dates.
  const message = kind === 'locked' ? '' : changeMessage(trip, kind);
  const sharer = useInviteShare({
    title: trip.name, url, text: message, mailText: message || inviteMessage(trip), resetKey: trip.id,
    save: () => saveInvitation(trip, { cardTheme: theme, cardDateFormat: dateOrderOf() }),
    // Saved at once: the Planner often leaves for the chat right after sharing.
    onShared: () => { update((t: Trip) => withShared(t)); void savePending(); },
  });
  const what = kind === 'date' ? 'New date' : 'New dates';

  if (snoozed && kind === 'locked') {
    return (
      <div className="let-crew-reminder">
        <p className="board-local">
          Date locked · <strong>Not shared yet</strong>{' '}
          <button type="button" className="board-link" disabled={sharer.saving} aria-busy={sharer.saving}
            onClick={() => void sharer.share()}>Share the date</button>
        </p>
        <ShareMenu sharer={sharer} />
      </div>
    );
  }
  if (snoozed && !open) {
    return (
      <p className="board-local let-crew-reminder">
        {what} · <strong>Not shared yet</strong>{' '}
        <button type="button" className="board-link" onClick={() => setOpen(true)}>Let your Crew know</button>
      </p>
    );
  }
  const locked = kind === 'locked' ? scheduleOf(trip) : null;
  return (
    <section className="let-crew-know stack-sm" aria-labelledby={`let-crew-${trip.id}`}>
      <h2 id={`let-crew-${trip.id}`} ref={heading} tabIndex={-1}>{locked ? 'The date is locked' : 'Let your Crew know'}</h2>
      {locked && <p className="let-crew-when"><strong>{scheduleText(locked)}</strong>{trip.rsvpBy && <><br />RSVP by {shortDate(trip.rsvpBy)}</>}</p>}
      <p className="board-local">{locked
        ? <><strong>Not shared yet</strong> · Your Crew won’t see the date until you share it.</>
        : kind === 'date'
          ? 'The new date is saved. Your Crew won’t see it until you share it.'
          : 'Your new dates are saved. Your Crew won’t see them until you share.'}</p>
      {message && <p className="let-crew-message" aria-label="Your message">{message}</p>}
      <div className="board-actions">
        <button type="button" className="btn btn-primary btn-small" disabled={sharer.saving} aria-busy={sharer.saving}
          onClick={() => void sharer.share()}>{locked ? 'Share the date' : 'Share'}</button>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => {
          sharer.clear();
          setOpen(false);
          if (!snoozed) update((t) => ({ ...t, unsharedChange: t.unsharedChange && { ...t.unsharedChange, snoozed: true } }));
        }}>Not now</button>
      </div>
      <ShareMenu sharer={sharer} />
    </section>
  );
}
