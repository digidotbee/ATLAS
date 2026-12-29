import { useEffect, useRef, useState, type FormEvent } from 'react';
import { UserRoundX } from 'lucide-react';
import { bookings, canCancel, cancelMessages } from '../domain/cancel';
import { dateOrderOf } from '../domain/share';
import type { Trip } from '../domain/types';
import type { DeletionSummary } from '../cloud/repo';
import { useCloud, useStoreActions, useVentures } from '../state/store';
import { StillActive } from '../state/useDeletion';
import { todayISO } from './common';
import { Reveal } from './Reveal';
import { href } from './router';
import { ShareMenu } from './ShareMenu';
import { useInviteShare } from './useInviteShare';
import { whenText } from './VentureCard';

/**
 * **Delete account** (CREW-14), last in **Settings**, opened in its place: cancel what's active, tell
 * the Crews, see what goes, then a code from the email. Nothing is deleted before the last button.
 */
export function DeleteAccount() {
  const { cloud } = useCloud();
  const { data } = useVentures();
  const { deletionSummary } = useStoreActions();
  const [summary, setSummary] = useState<DeletionSummary | null>(null);
  // The server decides what's active. It can differ from this screen by a time zone or another device.
  const [refused, setRefused] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const row = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (asking) { opened.current = true; heading.current?.focus(); } else if (opened.current) row.current?.focus();
  }, [asking]);
  // If this can't load, the page still says what goes, without the numbers.
  useEffect(() => {
    if (!asking) return;
    let live = true;
    deletionSummary().then((s) => { if (live) setSummary(s); }, () => undefined);
    return () => { live = false; };
  }, [asking, deletionSummary]);
  const active = data.trips.filter((t) => canCancel(t, todayISO()) || (refused.includes(t.id) && !t.cancelledAt));
  // Once the last one is cancelled its button is gone, so the focus goes back to the heading.
  const clear = active.length === 0;
  useEffect(() => { if (opened.current && clear) heading.current?.focus(); }, [clear]);
  const [told, setTold] = useState<string[]>([]);
  if (cloud.mode !== 'on' || !cloud.user) return null;
  const keep = () => setAsking(false);
  return (
    <div className="delete-account">
      <Reveal open={!asking} lazy>
        <button type="button" ref={row} className="list-row danger" onClick={() => setAsking(true)}><UserRoundX size={18} aria-hidden />Delete account</button>
      </Reveal>
      <Reveal open={asking} lazy>
        <section aria-labelledby="delete-account-title">
          <h2 id="delete-account-title" ref={heading} tabIndex={-1}>Delete your account?</h2>
          <Reveal open={active.length > 0} lazy>
            <CancelFirst active={active} onCancelled={(ids) => setTold((t) => [...t, ...ids])} onKeep={keep} />
          </Reveal>
          <Reveal open={active.length === 0} lazy>
            <Goodbye email={cloud.user.email} summary={summary} tripIds={data.trips.filter((t) => t.groupToken).map((t) => t.id)} onActive={setRefused}
              cancelled={data.trips.filter((t) => told.includes(t.id))} onKeep={keep} />
          </Reveal>
        </section>
      </Reveal>
    </div>
  );
}

/** Every active Venture, all chosen: one tap cancels them together, or untick some to go one at a time. */
function CancelFirst({ active, onCancelled, onKeep }: { active: Trip[]; onCancelled: (ids: string[]) => void; onKeep: () => void }) {
  const { cancelVenture } = useStoreActions();
  const [left, setLeft] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const [cancelled, setCancelled] = useState(0);
  const chosen = active.filter((t) => !left.includes(t.id));
  async function cancel() {
    setSaving(true);
    const missed: string[] = [];
    const done: string[] = [];
    for (const t of chosen) {
      try { await cancelVenture(t.id); done.push(t.id); } catch { missed.push(t.name); }
    }
    onCancelled(done);
    setFailed(missed);
    setCancelled(done.length);
    setSaving(false);
  }
  const booked = chosen.some((t) => bookings(t).length > 0);
  return (
    <div className="stack-sm">
      <p>Cancel these Ventures first. Your Crews will see they were cancelled, and you can’t undo it.</p>
      <fieldset className="delete-ventures" disabled={saving}>
        <legend className="sr-only">Ventures to cancel</legend>
        {active.map((t) => <label key={t.id}>
          <input type="checkbox" checked={!left.includes(t.id)} onChange={(e) => setLeft((l) => (e.target.checked ? l.filter((id) => id !== t.id) : [...l, t.id]))} />
          <span>
            <strong>{t.name}</strong>
            <span>{whenText(t)}</span>
            {bookings(t).length > 0 && <span className="delete-booked">Booked: {bookings(t).map((b) => b.name).join(', ')}</span>}
          </span>
        </label>)}
      </fieldset>
      {booked && <p className="delete-note">Bookings aren’t cancelled for you. Cancel them where you booked.</p>}
      {failed.length > 0 && <p role="alert" className="signin-error">{cancelled > 0 && `${cancelled} cancelled. `}{failed.join(', ')} didn’t cancel. Check your connection and try again.</p>}
      <div className="actions">
        <button type="button" className="btn danger" disabled={saving || !chosen.length} aria-busy={saving} onClick={() => void cancel()}>
          {saving ? 'Cancelling…' : chosen.length === 1 ? 'Cancel 1 Venture' : `Cancel ${chosen.length} Ventures`}
        </button>
        <button type="button" className="btn btn-ghost" disabled={saving} onClick={onKeep}>Keep my account</button>
      </div>
    </div>
  );
}

/** One cancelled Venture to tell its Crew about, while its link still says which one it was. */
function TellRow({ trip }: { trip: Trip }) {
  const { saveInvitation, updateTrip } = useStoreActions();
  const [shared, setShared] = useState(false);
  const [message] = cancelMessages(trip);
  const sharer = useInviteShare({
    title: trip.name, url: `${window.location.origin}${href({ page: 'invite', token: trip.groupToken! })}`, text: message, mailText: message, resetKey: trip.id,
    save: () => saveInvitation(trip, { cardTheme: 'storm', cardDateFormat: dateOrderOf() }), onShared: () => { setShared(true); updateTrip(trip.id, (t) => ({ ...t, unsharedChange: undefined })); },
  });
  return (
    <div>
      <div className="delete-tell">
        <strong>{trip.name}</strong>
        <button type="button" className="btn btn-small" disabled={sharer.saving} aria-label={`${shared ? 'Share again' : 'Share'}: ${trip.name}`} onClick={() => void sharer.share()}>{shared ? 'Share again' : 'Share'}</button>
      </div>
      <ShareMenu sharer={sharer} copyLabel="Copy message" />
    </div>
  );
}

function Goodbye({ email, summary, tripIds, onActive, cancelled, onKeep }:
  { email: string; summary: DeletionSummary | null; tripIds: string[]; onActive: (ids: string[]) => void; cancelled: Trip[]; onKeep: () => void }) {
  const { sendDeletionCode, deleteAccount, reloadVentures } = useStoreActions();
  const planned = summary?.planned ?? tripIds.length;
  const crews = summary?.crews;
  const guests = summary?.answers ?? [];
  const [chosen, setChosen] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { if (sent) field.current?.focus(); }, [sent]);
  async function send() {
    setBusy(true);
    setError('');
    try { await sendDeletionCode(); setSent(true); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  async function remove(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(code.replace(/\s/g, ''))) return setError('Enter the 6-digit code from the email.');
    setBusy(true);
    try { await deleteAccount(code.replace(/\s/g, ''), chosen, tripIds); } catch (err) {
      if (err instanceof StillActive) {
        onActive(err.ids);
        await reloadVentures();
      }
      setError((err as Error).message);
      setBusy(false);
      requestAnimationFrame(() => field.current?.focus());
    }
  }
  return (
    <div className="stack-sm">
      {cancelled.length > 0 && <div className="delete-tells">
        <h3>Let your Crews know</h3>
        <p>{cancelled.length === 1 ? 'It’s cancelled.' : 'They’re cancelled.'} Share now if you want to. Later, the {cancelled.length === 1 ? 'link won’t' : 'links won’t'} say which Venture it was.</p>
        <div className="list-rows">{cancelled.map((t) => <TellRow key={t.id} trip={t} />)}</div>
      </div>}
      <h3>What goes</h3>
      <ul>
        <li>Your name, email and photos</li>
        {planned > 0 && <li>{planned === 1 ? 'The Venture you planned, for your Crew too' : `All ${planned} Ventures you planned, for your Crews too`}</li>}
        {crews !== 0 && <li>Your answers and spots in {crews === undefined ? 'other Crews' : crews === 1 ? '1 other Crew' : `${crews} other Crews`}</li>}
      </ul>
      {crews !== 0 && <p>Ideas already in someone’s plan stay, without your name.</p>}
      <p>Answers you gave without logging in stay{guests.length > 0 ? ', unless you choose them here' : ''}. You can delete each one from its private link.</p>
      {planned > 0 && <p>Want a copy? Use <strong>Download a backup</strong> above first.</p>}
      {guests.length > 0 && <fieldset className="delete-ventures">
        <legend className="sr-only">Answered in this browser, without logging in</legend>
        <h3 aria-hidden>Answered in this browser</h3>
        {guests.map((g) => <label key={g.token}><input type="checkbox" checked={chosen.includes(g.token)} disabled={busy}
          onChange={(e) => setChosen((c) => (e.target.checked ? [...c, g.token] : c.filter((t) => t !== g.token)))} /><span><strong>Also delete {g.name}’s answer</strong><span>{g.title}</span></span></label>)}
      </fieldset>}
      <Reveal open={!sent} lazy>
        <div className="stack-sm">
          {error && !sent && <p role="alert" className="signin-error">{error}</p>}
          <p>To make sure it’s you, we’ll email a code to <strong>{email}</strong>.</p>
          <div className="actions">
            <button type="button" className="btn" disabled={busy} onClick={() => void send()}>{busy ? 'Sending…' : 'Email me a code'}</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={onKeep}>Keep my account</button>
          </div>
        </div>
      </Reveal>
      <Reveal open={sent} lazy>
        <form className="stack-sm" noValidate onSubmit={(e) => void remove(e)}>
          <div className="delete-code">
            <label htmlFor="delete-code">6-digit code</label>
            <input id="delete-code" ref={field} value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={7} disabled={busy}
              aria-invalid={!!error || undefined} aria-describedby={error ? 'delete-code-error' : 'delete-code-hint'} onChange={(e) => setCode(e.target.value)} />
            {error && <p id="delete-code-error" role="alert" className="signin-error">{error}</p>}
            <p id="delete-code-hint">Sent to {email}. <button type="button" disabled={busy} onClick={() => void send()}>Send a new code</button></p>
          </div>
          <p><strong>You can’t undo this.</strong></p>
          <div className="actions">
            <button type="submit" className="btn danger" disabled={busy} aria-busy={busy}>{busy ? 'Deleting…' : 'Delete account'}</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={onKeep}>Keep my account</button>
          </div>
        </form>
      </Reveal>
    </div>
  );
}
