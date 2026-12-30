import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Pencil, Send, X } from 'lucide-react';
import { cardDescription, cardFieldsOf, ventureSlideSvg } from '../domain/ventureCard';
import { useStoreActions, type StoreActions } from '../state/store';
import { dateOrderOf, inviteMessage, needsRsvpBy, rsvpByChoice, rsvpByFor, rsvpBySettled, rsvpClosedReason, shortDate } from '../domain/share';
import type { Trip } from '../domain/types';
import { Field, NumberInput } from './common';
import { href } from './router';
import type { TabProps } from './TripView';
import { awaitsShare, isLockedDate, withShared } from '../domain/dateChange';
import { Reveal } from './Reveal';
import { RsvpByField } from './RsvpByField';
import { ShareMenu } from './ShareMenu';
import { useInviteShare } from './useInviteShare';
import { useVenturePhoto } from './useCardPhoto';
import { usePlannerName } from './usePlannerName';
import { VenturePhoto } from './VenturePhoto';

/**
 * **Invite your Crew** (LAUNCH-04, LAUNCH-06, PRD *Crew opt-in and sharing*), at the top of the
 * Plan Board and on **Who**. The panel asks, the first time, for **Max crew opt-ins** and, for a
 * fixed date, **RSVP by**; later shares show them filled in. **Share** opens the phone's share menu,
 * or on a computer ifcancan's own: **Copy invite**, **More apps** where the computer has a share
 * menu, and **Email**. Sharing records nothing about who it went to and uses no spot; it saves the
 * Planner's date order, which the Venture card is drawn in (CREW-07).
 */
type InviteProps = TabProps & { onWho?: boolean; focus?: boolean; /** Something else on the page is the main step now, such as a nudge. */ quiet?: boolean; actions?: ReactNode; afterCard?: ReactNode; children?: ReactNode };

export function InviteCrew(props: InviteProps) {
  const { saveInvitation, savePending } = useStoreActions();
  return <InvitePanel {...props} saveInvitation={saveInvitation} savePending={savePending} />;
}

export function InvitePanel({ trip, update, onWho = false, focus = false, quiet = false, actions, afterCard, children, saveInvitation, savePending }:
  InviteProps & Pick<StoreActions, 'saveInvitation' | 'savePending'>) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const planner = usePlannerName();
  const limit = trip.maxCrewOptIns;
  const asksRsvp = needsRsvpBy(trip);
  const choice = rsvpByChoice(trip);
  // Valid choices live on the Venture. Keep only unfinished input locally, including a cleared
  // field. The preview, email and Share button must never fall back to a previous valid day.
  const [draftDay, setDraftDay] = useState<string | null>(null);
  const rsvpDay = draftDay ?? trip.rsvpBy?.slice(0, 10) ?? choice?.suggested ?? '';
  // An imminent Venture has no date field. Preserve its saved deadline, even if it has closed.
  const rsvpBy = choice?.atStart && trip.rsvpBy ? trip.rsvpBy : rsvpByFor(trip, rsvpDay) ?? undefined;
  const shared: Trip = asksRsvp ? { ...trip, rsvpBy } : trip;
  const rsvpReady = !asksRsvp || rsvpBySettled(shared);
  // When the Venture starts too soon to pick a day, nothing here can reopen a closed link: say why.
  const closed = choice?.atStart ? rsvpClosedReason(shared) : null;
  const url = trip.groupToken ? `${window.location.origin}${href({ page: 'invite', token: trip.groupToken })}` : '';
  // Chats get only the link, so they show just the preview (PRD v0.54); email keeps the details.
  const mailMessage = inviteMessage(shared);
  // After **Lock this date** the Crew has the link already, so the button shares the date instead of inviting
  // (DATE-03). Anyone with the link can RSVP, so the panel keeps the spots and RSVP by. Until it's shared, **Share the date** shares in one tap.
  const locked = isLockedDate(trip);
  const leads = !expanded && trip.unsharedChange?.kind === 'locked' && awaitsShare(trip);
  const ready = !!limit && rsvpReady && !!url;

  const sharer = useInviteShare({
    title: trip.name, url, text: '', mailText: mailMessage, resetKey: trip.id,
    save: () => saveInvitation(trip, { ...(rsvpBy ? { rsvpBy } : {}), cardTheme: 'storm', cardDateFormat: dateOrderOf() }),
    // Any share sends the current card, so a changed date counts as shared too (D7).
    onShared: () => { if (trip.unsharedChange || (locked && !trip.dateShared)) { update(withShared); void savePending(); } },
  });
  const clearShare = sharer.clear;
  const shareButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (focus && leads) shareButton.current?.focus(); }, [focus, leads]);
  const setLimit = (v: number | null) => {
    clearShare();
    update((t) => ({ ...t, maxCrewOptIns: v !== null && v >= 1 ? Math.round(v) : undefined }));
  };
  const setRsvp = (day: string) => {
    const value = rsvpByFor(trip, day);
    setDraftDay(value ? null : day);
    clearShare();
    if (value) update((t) => ({ ...t, rsvpBy: value }));
  };

  // Inviting is the page's main step until the panel is open, where **Share** takes over.
  const toggle = expanded || quiet || (locked && trip.dateShared) ? 'btn btn-small' : 'btn btn-primary btn-small';

  return (
    <div className={onWho ? 'stack-sm invite-crew' : 'invite-crew'}>
      <div className="invite-head">
        <button type="button" ref={shareButton} className={toggle}
          aria-expanded={leads ? undefined : expanded} aria-controls={leads ? undefined : id} disabled={leads && sharer.saving} aria-busy={leads && sharer.saving}
          onClick={() => {
            if (leads) { void sharer.share(); return; }
            clearShare();
            setExpanded(!expanded);
          }}>
          {expanded ? <X size={17} aria-hidden /> : <Send size={17} aria-hidden />}{expanded ? 'Close invite' : leads || (locked && !trip.dateShared) ? 'Share the date' : locked ? 'Share again' : 'Invite your Crew'}
        </button>
        {(leads || (locked && !(trip.dateShared && trip.unsharedChange))) && <span className="invite-shared">{trip.dateShared ? 'Shared' : 'Not shared yet'}</span>}
        {!onWho && (
          <div className="board-venture-actions">
            <a className="board-link edit-venture" href={href({ page: 'trip', id: trip.id, tab: 'setup' })}>
              <Pencil size={17} aria-hidden />Edit Venture
            </a>
            {actions}
          </div>
        )}
      </div>
      {/* **Share the date**'s menu, which stays after the share so **Invite copied** can be read. */}
      {!expanded && (sharer.menu || sharer.status || sharer.manual) && <div className="stack-sm"><ShareMenu sharer={sharer} /></div>}
      {/* Right under its button, never below the card, where it opened out of sight (Dot, December 26, 2026). */}
      <Reveal id={id} open={expanded} lazy className="invite-reveal"><div className="stack-sm invite-panel">
        {/* On **Who** the limit has its own field above, once it's set. */}
        {!(onWho && limit) && <Field label="Max crew opt-ins" hint="How many people can join through your group link. Sharing it uses no spots.">
          <NumberInput value={limit ?? null} min={1} onChange={setLimit} aria-label="Max crew opt-ins" />
        </Field>}
        {closed && <p className="board-local" role="status">{closed}</p>}
        {asksRsvp && choice && !closed && <RsvpByField choice={choice} day={rsvpDay} onChange={setRsvp} />}
        {asksRsvp && choice && !choice.atStart && !rsvpReady && rsvpDay && (
          <p className="board-local" role="alert">Pick a day from {shortDate(choice.today)} to {shortDate(choice.latest)}.</p>
        )}
        {!trip.groupToken
          ? <p className="board-local">Log in to share a group link.</p>
          : <button type="button" className="btn btn-primary btn-small" disabled={!ready || sharer.saving} aria-busy={sharer.saving} onClick={() => { if (ready) void sharer.share(); }}>Share</button>}
        <ShareMenu sharer={sharer} ready={ready} />
        {onWho && <VentureCardPreview trip={shared} planner={planner} />}
      </div></Reveal>
      {/* The card follows what the panel asks, so tapping the button always shows the next step in place. */}
      {/* A photo needs somewhere to live: the account the Venture is saved in. */}
      {!onWho && (trip.groupToken
        ? <VenturePhoto key={trip.id} trip={trip}><VentureCardPreview trip={shared} planner={planner} /></VenturePhoto>
        : <VentureCardPreview trip={shared} planner={planner} />)}
      {afterCard && <div className="board-setup board-setup-invite">{afterCard}</div>}
      {children && <div className="board-setup">{children}</div>}
    </div>
  );
}

/**
 * The Venture card as the Crew will see it (CREW-07): drawn in the date order sharing
 * will save, from preview-safe fields only. The invitation and the link preview draw the same slide.
 */
function VentureCardPreview({ trip, planner }: { trip: Trip; planner: string }) {
  const fields = cardFieldsOf(trip, planner, dateOrderOf(), useVenturePhoto(trip));
  return (
    <figure
      className="venture-slide"
      role="img"
      aria-label={`Venture card preview: ${cardDescription(fields)}`}
      dangerouslySetInnerHTML={{ __html: ventureSlideSvg(fields, 'board', `vc-${trip.id.replace(/[^a-zA-Z0-9-]/g, '')}`) }}
    />
  );
}
