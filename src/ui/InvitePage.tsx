import { useEffect, useState, type FormEvent } from 'react';
import { saveResponseToken, savedResponseToken, type Invitation } from '../cloud/crew';
import { useStore } from '../state/store';
import { CrewCalendar } from './CrewCalendar';
import { LitWaves } from './LitWaves';
import { runText } from './ProposedDates';
import { href } from './router';

type Phase =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'ready'; invite: Invitation }
  | { kind: 'answered'; invite: Invitation; name: string; token: string | null };

const deadline = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** The Venture card on the page (PRD *The invitation page*); the share image arrives in M3. */
function InviteCard({ invite }: { invite: Invitation }) {
  return (
    <section className="invite-card" aria-label="Invitation">
      <p className="invite-from">{invite.planner ? `${invite.planner} invited you to` : 'You’re invited to'}</p>
      <h1>{invite.title}</h1>
      {invite.runs.length > 0 && <p className="invite-dates">{invite.runs.map(runText).join(' · ')}</p>}
      {invite.optInBy && <p className="invite-deadline">Pick your dates by {deadline(invite.optInBy)}</p>}
      <LitWaves className="invite-waves" lightX={420} />
    </section>
  );
}

/**
 * The page the group link opens (M2 part 4, CREW-01, CREW-02, CREW-04, CREW-06): the wordmark,
 * the Venture card, the account choices, **or just answer**, the name and the calendar. The first
 * answer joins; the private token it returns stays in this browser, and **Manage my response**
 * carries it to another device in the address's fragment, which never reaches a server.
 */
export function InvitePage({ token }: { token: string }) {
  const { crew, cloud, signInWithGoogle } = useStore();
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [name, setName] = useState('');
  const [days, setDays] = useState<string[]>([]);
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
          setDays(mine.days);
          return setPhase({ kind: 'answered', invite, name: mine.name, token: saved });
        }
        if (invite.mine) {
          setDays(invite.mine.days);
          return setPhase({ kind: 'answered', invite, name: invite.mine.name, token: null });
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

  async function submit(answer: string[], e?: FormEvent) {
    e?.preventDefault();
    if (!crew || phase.kind === 'loading' || phase.kind === 'missing') return;
    setError(null);
    if (phase.kind === 'answered') {
      setBusy(true);
      try {
        const result = phase.token ? await crew.submitAvailability(phase.token, answer) : null;
        if (!phase.token) await crew.joinVenture({ groupToken: token, name: phase.name, days: answer, requestKey });
        if (result?.outcome === 'removed') throw new Error('Response link not found');
        setDays(answer);
        setPhase({ ...phase });
      } catch (err) {
        const message = (err as Error).message;
        if (phase.token && message.includes('Response link not found')) {
          // The Planner removed this entry (CREW-05): the old answer no longer counts, so start fresh.
          setName(phase.name);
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
      const result = await crew.joinVenture({ groupToken: token, name: trimmed, days: answer, requestKey });
      if (result.outcome === 'joined' || result.outcome === 'updated') {
        const privateToken = result.outcome === 'joined' ? result.token : null;
        if (privateToken) saveResponseToken(token, privateToken);
        setDays(answer);
        setPhase({ kind: 'answered', invite: phase.invite, name: trimmed, token: privateToken });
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
          <form className="signin-form" onSubmit={(e) => void submit(days, e)}>
            <p className="invite-responding" role="status">Responding as <strong>{phase.name}</strong></p>
            <CrewCalendar runs={phase.invite.runs} selected={days} onChange={setDays} />
            {error && <p className="signin-error" role="alert">{error}</p>}
            <button type="submit" className="signin-primary" disabled={busy}>{busy ? 'Saving…' : 'Save my answer'}</button>
            <button type="button" className="signin-secondary" disabled={busy} onClick={() => void submit([])}>None of these work</button>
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
          <form className="signin-form" onSubmit={(e) => void submit(days, e)} noValidate>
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
            <CrewCalendar runs={phase.invite.runs} selected={days} onChange={setDays} />
            {error && <p className="signin-error" role="alert">{error}</p>}
            <button type="submit" className="signin-primary" disabled={busy || days.length === 0}>{busy ? 'Sending…' : 'Send my answer'}</button>
            <button type="button" className="signin-secondary" disabled={busy} onClick={() => void submit([])}>None of these work</button>
          </form>
        )}
        {error && phase.kind === 'loading' && <p className="signin-error" role="alert">{error}</p>}
      </main>
    </div>
  );
}
