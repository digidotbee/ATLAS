import { useEffect, useState, type FormEvent } from 'react';
import { saveResponseToken, savedResponseToken, type Invitation, type JoinResult, type Rsvp } from '../cloud/crew';
import { useCloud, useStoreActions } from '../state/store';
import { CrewCalendar } from './CrewCalendar';
import { LitWaves } from './LitWaves';
import { runText } from './ProposedDates';
import { href } from './router';

type Phase =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'ready'; invite: Invitation }
  | { kind: 'answered'; invite: Invitation; name: string; token: string | null; confirmedDays: string[]; changesClosed?: boolean };

/** The app's own title, as in index.html, for when the invitation closes. */
const APP_TITLE = 'ORIVOIR · Adventure Planner';
const deadline = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
/** RSVP by as a day in the Venture's time zone, the way the card shows it (DATE-04). */
const rsvpDay = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone });

/** An availability answer (days, or none for **None of these work**) or an RSVP to a fixed or locked date. */
type Answer = { days: string[] } | { rsvp: Rsvp };

/** The Venture card on the page (PRD *The invitation page*); the share image arrives in M3. */
function InviteCard({ invite }: { invite: Invitation }) {
  return (
    <section className="invite-card" aria-label="Invitation">
      <p className="invite-from">{invite.planner ? `${invite.planner} invited you to` : 'You’re invited to'}</p>
      <h1>{invite.title}</h1>
      {invite.dated ? <>
        <p className="invite-dates">{runText(invite.dated)}</p>
        {invite.rsvpBy && <p className="invite-deadline">Count you in? Respond by: {rsvpDay(invite.rsvpBy, invite.timeZone)}</p>}
      </> : <>
        {invite.runs.length > 0 && <p className="invite-dates">{invite.runs.map(runText).join(' · ')}</p>}
        {invite.optInBy && <p className="invite-deadline">Pick your dates by {deadline(invite.optInBy)}</p>}
      </>}
      <LitWaves className="invite-waves" lightX={420} />
    </section>
  );
}

/**
 * A fixed or locked date's one-tap answer (DATE-04, PRD *Group link*): **Count me in** or
 * **Can’t make it**, for the whole Venture (D6). Once answered, the chosen one leads and reads as
 * pressed; tapping the other changes the answer until RSVP by.
 */
function RsvpButtons({ value, disabled, onAnswer }: { value: Rsvp | null; disabled: boolean; onAnswer: (answer: Rsvp) => void }) {
  const button = (answer: Rsvp, label: string) => {
    const leads = value ? value === answer : answer === 'in';
    return (
      <button type="button" className={leads ? 'signin-primary' : 'signin-secondary'} disabled={disabled}
        aria-pressed={value ? value === answer : undefined} onClick={() => onAnswer(answer)}>
        {label}
      </button>
    );
  };
  return <>{button('in', 'Count me in')}{button('out', 'Can’t make it')}</>;
}

/**
 * The page the group link opens (M2 part 4, CREW-01, CREW-02, CREW-04, CREW-06): the wordmark,
 * the Venture card, the account choices, **or just answer**, the name and the calendar. The first
 * answer joins; the private token it returns stays in this browser, and **Manage my response**
 * carries it to another device in the address's fragment, which never reaches a server.
 */
export function InvitePage({ token }: { token: string }) {
  const { crew, cloud } = useCloud();
  const { signInWithGoogle } = useStoreActions();
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [name, setName] = useState('');
  // A calendar tap edits the draft. Only a successful response advances the confirmed dates.
  const [draftDays, setDraftDays] = useState<string[] | null>(null);
  const days = draftDays ?? (phase.kind === 'answered' ? phase.confirmedDays : []);
  const [rsvp, setRsvp] = useState<Rsvp | null>(null);
  const [requestKey] = useState(() => crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [nameTaken, setNameTaken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [departed, setDeparted] = useState<{ limit: number | null } | null>(null);
  const account = cloud.mode === 'on' ? cloud.account : null;
  const signedIn = cloud.mode === 'on' && cloud.user !== null;
  const back = `/invite/${encodeURIComponent(token)}`;

  useEffect(() => {
    if (!crew) {
      setPhase({ kind: 'missing' });
      return;
    }
    let live = true;
    (async () => {
      // A Manage my response link carries the private token after #r=; keep it here, then drop it.
      const fromLink = new URLSearchParams(window.location.hash.slice(1)).get('r');
      if (fromLink) {
        saveResponseToken(token, fromLink);
        history.replaceState(null, '', window.location.pathname);
      }
      try {
        const invite = await crew.invitation(token);
        if (!live) return;
        if (!invite) return setPhase({ kind: 'missing' });
        const saved = savedResponseToken(token);
        const mine = saved ? await crew.myResponse(saved) : null;
        if (!live) return;
        if (mine && mine.status === 'active') {
          setDraftDays(null);
          setRsvp(mine.rsvp);
          return setPhase({ kind: 'answered', invite, name: mine.name, token: saved, confirmedDays: mine.days });
        }
        if (invite.mine) {
          setDraftDays(null);
          setRsvp(invite.mine.rsvp);
          return setPhase({ kind: 'answered', invite, name: invite.mine.name, token: null, confirmedDays: invite.mine.days });
        }
        setPhase({ kind: 'ready', invite });
      } catch (err) {
        if (live) setError((err as Error).message);
      }
    })();
    return () => { live = false; };
  }, [crew, token, signedIn]);

  useEffect(() => {
    if (account?.displayName && !name) setName(account.displayName);
  }, [account, name]);

  // The page's own title is the chat's line under the preview (dates and deadline, PRD v0.54);
  // once the invitation opens, the browser tab names the Venture.
  const title = phase.kind === 'ready' || phase.kind === 'answered' ? phase.invite.title : null;
  useEffect(() => {
    document.title = title ? `${title} · ORIVOIR` : 'ORIVOIR';
    return () => { document.title = APP_TITLE; };
  }, [title]);

  async function submit(answer: Answer, e?: FormEvent) {
    e?.preventDefault();
    if (!crew || phase.kind === 'loading' || phase.kind === 'missing') return;
    if (busy || (phase.kind === 'answered' && phase.changesClosed)) return;
    setError(null);
    function confirmAnswer(invite: Invitation, person: string, privateToken: string | null) {
      if (privateToken) saveResponseToken(token, privateToken);
      if ('rsvp' in answer) setRsvp(answer.rsvp);
      setDraftDays(null);
      setPhase({ kind: 'answered', invite, name: person, token: privateToken, confirmedDays: 'days' in answer ? answer.days : [] });
    }
    const join = (person: string): Promise<JoinResult> => 'rsvp' in answer
      ? crew.rsvpVenture({ groupToken: token, name: person, answer: answer.rsvp, requestKey })
      : crew.joinVenture({ groupToken: token, name: person, days: answer.days, requestKey });
    if (phase.kind === 'answered') {
      setBusy(true);
      try {
        const result = !phase.token ? await join(phase.name)
          : 'rsvp' in answer ? await crew.submitRsvp(phase.token, answer.rsvp)
          : await crew.submitAvailability(phase.token, answer.days);
        if (result.outcome === 'removed') throw new Error('Response link not found');
        if (result.outcome === 'updated' || result.outcome === 'joined') {
          const privateToken = result.outcome === 'joined' ? result.token : phase.token;
          return confirmAnswer(phase.invite, phase.name, privateToken);
        }
        // The joining deadline and the voting window can differ for an existing member.
        // Only lock this form when the server explicitly refuses the change.
        setDraftDays(null);
        setPhase({ ...phase, changesClosed: true });
        if (result.outcome === 'closed') {
          return setError('rsvp' in answer ? 'RSVPs have closed.' : 'Voting has closed. Your change wasn’t saved.');
        }
        setError(result.outcome === 'full'
          ? 'All spots are filled. Your change wasn’t saved.'
          : 'This invitation isn’t open. Your change wasn’t saved.');
      } catch (err) {
        const message = (err as Error).message;
        if (phase.token && message.includes('Response link not found')) {
          // The Planner removed this entry (CREW-05): the old answer no longer counts, so start fresh.
          setName(phase.name);
          setRsvp(null);
          setPhase({ kind: 'ready', invite: phase.invite });
          setError(`${phase.invite.planner || 'The Planner'} removed your earlier answer. You can answer again while there’s room.`);
        } else setError(message);
      } finally {
        setBusy(false);
      }
      return;
    }
    const trimmed = name.trim();
    if (!trimmed) return setError('Add your name so the Planner knows who answered.');
    setBusy(true);
    try {
      if (!nameTaken && (await crew.nameInUse(token, trimmed))) {
        setNameTaken(true);
        return;
      }
      const result = await join(trimmed);
      if (result.outcome === 'joined' || result.outcome === 'updated') {
        const privateToken = result.outcome === 'joined' ? result.token : null;
        confirmAnswer(phase.invite, trimmed, privateToken);
      } else if (result.outcome === 'full') {
        setDeparted({ limit: result.limit });
      } else {
        setDeparted({ limit: null });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copyManageLink(privateToken: string) {
    const url = `${window.location.origin}${href({ page: 'invite', token })}#r=${privateToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt('Copy your private link', url);
    }
  }

  const invite = phase.kind === 'ready' || phase.kind === 'answered' ? phase.invite : null;
  const planner = invite?.planner || 'the Planner';
  const closed = departed ?? (invite && phase.kind === 'ready' && invite.state !== 'open' ? { limit: invite.state === 'full' ? invite.limit : null } : null);

  return (
    <div className="signin-screen invite-screen">
      <header className="signin-head">
        <a className="signin-wordmark" href={href({ page: 'trips' })} aria-label="ORIVOIR home">
          <span className="signin-word">ORIVOIR</span>
          <span className="signin-sub">Adventure planner</span>
        </a>
      </header>
      <main className="signin-main invite-main">
        {phase.kind === 'loading' && !error && <p className="signin-note" role="status">Opening the invitation…</p>}
        {phase.kind === 'missing' && (
          <div className="signin-form">
            <h1>This invitation isn’t available</h1>
            <p className="signin-hint">Ask whoever sent it for a new link.</p>
          </div>
        )}
        {invite && <InviteCard invite={invite} />}
        {invite && closed && (
          <div className="signin-form invite-departed" role="status">
            <h2>This Venture has departed.</h2>
            <p>{closed.limit ? `All ${closed.limit} spots are filled.` : invite.state === 'not_open' ? `${planner} hasn’t opened this invitation yet.` : 'Joining has closed.'} Ask {planner} if there’s still room.</p>
          </div>
        )}
        {phase.kind === 'answered' && (
          <form className="signin-form" onSubmit={(e) => (phase.invite.dated ? e.preventDefault() : void submit({ days }, e))}>
            <p className="invite-responding" role="status">Responding as <strong>{phase.name}</strong></p>
            {phase.invite.dated ? <>
              {error && <p className="signin-error" role="alert">{error}</p>}
              <RsvpButtons value={rsvp} disabled={busy || phase.changesClosed || !phase.invite.rsvpOpen} onAnswer={(a) => void submit({ rsvp: a })} />
            </> : <>
              <CrewCalendar runs={phase.invite.runs} selected={days} onChange={setDraftDays} readOnly={phase.changesClosed} />
              {error && <p className="signin-error" role="alert">{error}</p>}
              <button type="submit" className="signin-primary" disabled={busy || phase.changesClosed}>{busy ? 'Saving…' : 'Save my answer'}</button>
              <button type="button" className="signin-secondary" disabled={busy || phase.changesClosed} onClick={() => void submit({ days: [] })}>None of these work</button>
            </>}
            {phase.token && (
              <div className="signin-box">
                <p>Keep this private link to change your answer on another device.</p>
                <button type="button" className="invite-link" onClick={() => void copyManageLink(phase.token!)}>
                  {copied ? 'Copied' : 'Manage my response'}
                </button>
              </div>
            )}
          </form>
        )}
        {phase.kind === 'ready' && !closed && (
          <form className="signin-form" onSubmit={(e) => (phase.invite.dated ? e.preventDefault() : void submit({ days }, e))} noValidate>
            {!signedIn && <>
              {cloud.mode === 'on' && cloud.google && (
                <button type="button" className="signin-secondary" disabled={busy}
                  onClick={() => void signInWithGoogle(`${window.location.origin}${href({ page: 'login', next: back })}`)}>
                  <span className="signin-g" aria-hidden="true">G</span>Continue with Google
                </button>
              )}
              <a className="signin-secondary" href={href({ page: 'login', next: back })}>Log in or sign up with email</a>
              <div className="signin-or" aria-hidden="true"><span>or just answer</span></div>
            </>}
            <div className="signin-field">
              <label htmlFor="invite-name">Give {planner} your name</label>
              <input id="invite-name" value={name} maxLength={60} autoComplete="given-name"
                onChange={(e) => { setName(e.target.value); setNameTaken(false); }}
                aria-describedby={nameTaken ? 'invite-name-taken' : undefined} />
              {nameTaken && (
                <p id="invite-name-taken" className="signin-hint" role="status">
                  Someone in this Crew is already called {name.trim()}. Add an initial, such as {name.trim()} {'B.'}, or keep it and send.
                </p>
              )}
            </div>
            {phase.invite.dated ? <>
              {error && <p className="signin-error" role="alert">{error}</p>}
              <RsvpButtons value={null} disabled={busy} onAnswer={(a) => void submit({ rsvp: a })} />
            </> : <>
              <CrewCalendar runs={phase.invite.runs} selected={days} onChange={setDraftDays} />
              {error && <p className="signin-error" role="alert">{error}</p>}
              <button type="submit" className="signin-primary" disabled={busy || days.length === 0}>{busy ? 'Sending…' : 'Send my answer'}</button>
              <button type="button" className="signin-secondary" disabled={busy} onClick={() => void submit({ days: [] })}>None of these work</button>
            </>}
          </form>
        )}
        {error && phase.kind === 'loading' && <p className="signin-error" role="alert">{error}</p>}
      </main>
    </div>
  );
}
