import { useState } from 'react';
import { CircleCheck, Lightbulb, Smartphone } from 'lucide-react';

/** A guest who's in: what an account adds. Logging in keeps their answer; so does one tap if they already are. */
export function HelpPlanGuest({ login, onLogin, onKeep, busy }:
  { login: string | null; onLogin: () => void; onKeep: () => void; busy: boolean }) {
  return (
    <section className="crew-join" aria-labelledby="help-plan-title">
      <h2 id="help-plan-title">Help plan it</h2>
      <ul>
        <li><Lightbulb size={20} aria-hidden />Add your own ideas</li>
        <li><Smartphone size={20} aria-hidden />Keep the plan on any device</li>
      </ul>
      {login ? <a className="signin-primary" href={login} onClick={onLogin}>Log in or sign up</a>
        : <button type="button" className="signin-primary" disabled={busy} onClick={onKeep}>Keep this plan in my account</button>}
    </section>
  );
}

/** **Ask to help plan** (CREW-03), once they're in with an account, and that it was sent. */
export function HelpPlanAsk({ asked, planner, onAsk }: { asked: boolean; planner: string; onAsk: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (asked) return (
    <p className="invite-saved" role="status">
      <CircleCheck size={20} aria-hidden />
      <span><strong>You asked to help plan.</strong> Once {planner} says yes, you can add ideas here.</span>
    </p>
  );
  return (
    <section className="crew-join" aria-labelledby="help-plan-title">
      <h2 id="help-plan-title">Help plan it</h2>
      <p>Ask {planner} if you can add ideas.</p>
      <button type="button" className="signin-primary" disabled={busy} onClick={() => {
        setBusy(true);
        setError(null);
        onAsk().catch((e: Error) => setError(e.message)).finally(() => setBusy(false));
      }}>Ask to help plan</button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
