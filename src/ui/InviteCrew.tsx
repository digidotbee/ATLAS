import { useRef, useState, useEffect, type ReactNode } from 'react';
import { Send } from 'lucide-react';
import { cardDescription, cardFieldsOf, ventureCardSvg } from '../domain/ventureCard';
import { useCloud, useStoreActions, type StoreActions } from '../state/store';
import { dateOrderOf, inviteMessage, needsRsvpBy, rsvpByChoice, rsvpByFor, rsvpBySettled, shortDate } from '../domain/share';
import type { Trip } from '../domain/types';
import { Field, NumberInput } from './common';
import { href } from './router';
import { useThemePref } from './theme';
import type { TabProps } from './TripView';

/** A phone shares through its own menu; a computer gets ORIVOIR's (LAUNCH-06). */
function sharesNatively(): boolean {
  return typeof navigator.share === 'function' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
}

/**
 * **Invite your Crew** (LAUNCH-04, LAUNCH-06, PRD *Crew opt-in and sharing*), at the top of the
 * Plan Board and on **Who**. The panel asks, the first time, for **Max crew opt-ins** and, for a
 * fixed date, **RSVP by**; later shares show them filled in. **Share** opens the phone's share menu,
 * or on a computer ORIVOIR's own: **Copy invite**, **More apps** where the computer has a share
 * menu, and **Email**. Sharing records nothing about who it went to and uses no spot; it saves the
 * Planner's theme and date order, which the Venture card is drawn in (CREW-07).
 */
type InviteProps = TabProps & { onWho?: boolean; afterCard?: ReactNode; children?: ReactNode };

export function InviteCrew(props: InviteProps) {
  const { saveInvitation } = useStoreActions();
  return <InvitePanel {...props} saveInvitation={saveInvitation} />;
}

export function InvitePanel({ trip, update, onWho = false, afterCard, children, saveInvitation }:
  InviteProps & Pick<StoreActions, 'saveInvitation'>) {
  const [saving, setSaving] = useState(false);
  const attempt = useRef(0);
  useEffect(() => () => { attempt.current++; }, [trip.id]);
  const [expanded, setExpanded] = useState(false);
  const [menu, setMenu] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [manual, setManual] = useState<string | null>(null);
  const manualRef = useRef<HTMLTextAreaElement>(null);
  const [, , theme] = useThemePref();
  const { cloud } = useCloud();
  const planner = cloud.mode === 'on' ? cloud.account?.displayName ?? '' : '';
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
  const url = trip.groupToken ? `${window.location.origin}${href({ page: 'invite', token: trip.groupToken })}` : '';
  // Chats get only the link, so they show just the preview (PRD v0.54); email keeps the details.
  const mailMessage = inviteMessage(shared);
  const ready = !!limit && rsvpReady && !!url;

  useEffect(() => {
    if (manual) manualRef.current?.select();
  }, [manual]);

  function clearShare() {
    attempt.current++;
    setSaving(false);
    setMenu(false);
    setManual(null);
    setStatus(null);
  }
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

  async function share() {
    if (!ready || saving) return;
    clearShare();
    const id = attempt.current;
    setSaving(true);
    try {
      await saveInvitation(trip, { ...(rsvpBy ? { rsvpBy } : {}), cardTheme: theme, cardDateFormat: dateOrderOf() });
    } catch (e) {
      if (id === attempt.current) setStatus((e as Error).message);
      return;
    } finally {
      if (id === attempt.current) setSaving(false);
    }
    if (id !== attempt.current) return;
    // Slow saves may consume the browser's transient activation. More apps provides a fresh tap.
    if (sharesNatively()) {
      try {
        await navigator.share({ title: trip.name, url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        // The phone refused the share: offer ORIVOIR's own menu instead.
      }
    }
    if (id === attempt.current) setMenu(true);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setManual(null);
      setStatus('Invite copied. Paste it into your group chat.');
    } catch {
      setStatus(null);
      setManual(url);
    }
  }
  async function moreApps() {
    try {
      await navigator.share({ title: trip.name, url });
    } catch {
      // Closing the computer's share menu changes nothing.
    }
  }
  const mail = `mailto:?subject=${encodeURIComponent(trip.name)}&body=${encodeURIComponent(`${mailMessage}\n\n${url}`)}`;
  const toggle = onWho ? 'btn btn-small' : 'board-link';

  return (
    <div className={onWho ? 'card stack-sm invite-crew' : 'invite-crew'}>
      <div className="invite-head">
        <button type="button" className={toggle} aria-expanded={expanded} onClick={() => { clearShare(); setExpanded(!expanded); }}>
          <Send size={17} aria-hidden />Invite your Crew
        </button>
        {!onWho && limit && trip.groupToken && (
          <a className="board-link who-link" href={href({ page: 'trip', id: trip.id, tab: 'who' })}>
            Who
          </a>
        )}
      </div>
      {/* On the Plan Board the card is the cover, always in view; on **Who** it opens with the panel. */}
      {!onWho && <VentureCardPreview trip={shared} planner={planner} theme={theme} />}
      {!expanded && !onWho && limit && <p className="board-local">Up to {limit} {limit === 1 ? 'person' : 'people'} can opt in.</p>}
      {/* On the Plan Board, what belongs with inviting (the headcount) sits between the card and the panel. */}
      {afterCard && <div className="board-setup board-setup-invite">{afterCard}</div>}
      {expanded && <div className="stack-sm invite-panel">
        {onWho && <VentureCardPreview trip={shared} planner={planner} theme={theme} />}
        {/* On **Who** the limit has its own field above, once it's set. */}
        {!(onWho && limit) && <Field label="Max crew opt-ins" hint="How many people can join through your group link. Sharing it uses no spots.">
          <NumberInput value={limit ?? null} min={1} onChange={setLimit} aria-label="Max crew opt-ins" />
        </Field>}
        {asksRsvp && choice && (choice.atStart
          ? <p className="board-local">Your Crew can respond until it starts, {shortDate(choice.suggested)}.</p>
          : <Field label="RSVP by" hint="Seven days from today unless you change it, and no later than three days before the Venture starts.">
            <input type="date" value={rsvpDay} min={choice.today} max={choice.latest} onChange={(e) => setRsvp(e.target.value)} />
          </Field>)}
        {asksRsvp && choice && !choice.atStart && !rsvpReady && rsvpDay && (
          <p className="board-local" role="alert">Pick a day from {shortDate(choice.today)} to {shortDate(choice.latest)}.</p>
        )}
        {!trip.groupToken
          ? <p className="board-local">Log in to share a group link.</p>
          : <button type="button" className="btn btn-primary btn-small" disabled={!ready || saving} aria-busy={saving} onClick={() => void share()}>Share</button>}
        {menu && ready && (
          <div className="actions invite-menu" role="group" aria-label="Share your invite">
            <button type="button" className="btn btn-small" onClick={() => void copy()}>Copy invite</button>
            {typeof navigator.share === 'function' && (
              <button type="button" className="btn btn-small btn-ghost" onClick={() => void moreApps()}>More apps</button>
            )}
            <a className="btn btn-small btn-ghost" href={mail}>Email</a>
          </div>
        )}
        {status && <p className="board-local" role="status">{status}</p>}
        {manual && (
          <Field label="Copy this invite" hint="Your browser blocked copying. Copy the text yourself and paste it into your group chat.">
            <textarea ref={manualRef} readOnly rows={3} value={manual} onFocus={(e) => e.currentTarget.select()} />
          </Field>
        )}
      </div>}
      {children && <div className="board-setup">{children}</div>}
    </div>
  );
}

/**
 * The Venture card as the Crew will see it (CREW-07): drawn in the theme and date order sharing
 * will save, from preview-safe fields only. The same drawing becomes the link-preview image.
 */
function VentureCardPreview({ trip, planner, theme }: { trip: Trip; planner: string; theme: 'storm' | 'daylight' }) {
  const fields = cardFieldsOf(trip, planner, theme, dateOrderOf());
  return (
    <figure
      className="venture-card-preview"
      role="img"
      aria-label={`Venture card preview: ${cardDescription(fields)}`}
      dangerouslySetInnerHTML={{ __html: ventureCardSvg(fields, `vc-${trip.id.replace(/[^a-zA-Z0-9-]/g, '')}`) }}
    />
  );
}
