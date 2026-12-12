import { useEffect, useRef, useState, type FormEvent } from 'react';
import { markJustSignedIn } from '../storage/local';
import { useStore } from '../state/store';
import { LitWaves } from './LitWaves';
import { BASE, goToPath, href } from './router';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^\d{6}$/;

/** What the box under the form says, and its way back, for where the person came from. */
function contextFor(next: string): { lead?: string; back: string } {
  if (next === '/new') return { lead: 'Your draft is saved. Nothing is shared until you launch.', back: 'Back to your draft' };
  if (next === '/settings') return { lead: 'Log in to open the Ventures you launched, on this device or any other.', back: 'Back to Settings' };
  return { back: 'Go back' };
}

/**
 * ORIVOIR's log in or sign up screen (PRD v0.40, M1 part 2's sign-in on its own page). An email
 * 6-digit code, with **Continue with Google** under it when the build offers it. Cancelling and
 * signing in both return to `next`. Signing in shares and launches nothing.
 */
export function SignInScreen({ next }: { next: string }) {
  const { cloud, sendCode, verifyCode, signInWithGoogle } = useStore();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => new URLSearchParams(window.location.search).get('error_description'));
  const [codeError, setCodeError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const ctx = contextFor(next);
  const backHref = `${BASE}${next.slice(1)}`;
  const signedIn = cloud.mode === 'on' && !cloud.checking && cloud.user !== null;

  // Already signed in, or back from Google signed in: return to where they came from.
  useEffect(() => {
    if (signedIn) {
      markJustSignedIn();
      goToPath(next, true);
    }
  }, [signedIn, next]);

  useEffect(() => {
    if (sentTo) codeRef.current?.focus();
    else headingRef.current?.focus();
  }, [sentTo]);

  async function requestCode(e: FormEvent) {
    e.preventDefault();
    const address = email.trim();
    if (!EMAIL.test(address)) {
      setError('Enter an email address, like name@example.com.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendCode(address);
      setSentTo(address);
      setCode('');
      setCodeError(null);
      setResent(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!sentTo) return;
    setBusy(true);
    setError(null);
    setCodeError(null);
    try {
      await sendCode(sentTo);
      setCode('');
      setResent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(e: FormEvent) {
    e.preventDefault();
    const typed = code.replace(/\s/g, '');
    if (!CODE.test(typed)) {
      setCodeError('Enter the 6-digit code from the email.');
      return;
    }
    setBusy(true);
    setError(null);
    setCodeError(null);
    try {
      await verifyCode(sentTo!, typed);
      markJustSignedIn();
      goToPath(next, true);
    } catch {
      setCodeError('That code didn’t work. Check the newest email, or send a new code.');
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    setError(null);
    try {
      // Google returns to this screen signed in, which then goes on to `next`.
      await signInWithGoogle(`${window.location.origin}${href({ page: 'login', next })}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="signin-screen">
      <header className="signin-head">
        <span className="signin-wordmark">
          <span className="signin-word">
            ORI<span className="logo-v">V</span>OIR
          </span>
          <span className="signin-sub">Adventure planner</span>
        </span>
      </header>
      <main className="signin-main">
        {cloud.mode !== 'on' ? (
          <div className="signin-form">
            <h1 ref={headingRef} tabIndex={-1}>
              Log in or sign up
            </h1>
            <p className="signin-note">This version of ORIVOIR saves Ventures in this browser and has no account sign-in.</p>
            <div className="signin-box">
              <a href={backHref}>{ctx.back}</a>
            </div>
          </div>
        ) : sentTo === null ? (
          <form className="signin-form" onSubmit={requestCode} noValidate>
            <h1 ref={headingRef} tabIndex={-1}>
              Log in or sign up
            </h1>
            <div className="signin-field">
              <label htmlFor="signin-email">Email</label>
              <input
                id="signin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
                aria-describedby="signin-email-hint"
              />
              <p id="signin-email-hint" className="signin-hint">
                We’ll email you a 6-digit code. No password needed.
              </p>
            </div>
            {error && (
              <p className="signin-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="signin-primary" disabled={busy}>
              {busy ? 'Sending…' : 'Email me a code'}
            </button>
            {cloud.google && (
              <>
                <div className="signin-or" aria-hidden="true">
                  <span>or</span>
                </div>
                <button type="button" className="signin-secondary" onClick={() => void google()} disabled={busy}>
                  <span className="signin-g" aria-hidden="true">
                    G
                  </span>
                  Continue with Google
                </button>
              </>
            )}
            <div className="signin-box">
              {ctx.lead && <p>{ctx.lead}</p>}
              <a href={backHref}>{ctx.back}</a>
            </div>
          </form>
        ) : (
          <form className="signin-form" onSubmit={submitCode} noValidate>
            <div className="signin-title">
              <h1>Check your email</h1>
              <p role="status" className="signin-sent">
                {resent ? 'We sent a new code to ' : 'We sent a code to '}
                <strong>{sentTo}</strong>.
              </p>
            </div>
            <div className="signin-field">
              <label htmlFor="signin-code">6-digit code</label>
              <input
                id="signin-code"
                ref={codeRef}
                className="signin-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={busy}
                aria-invalid={codeError ? true : undefined}
                aria-describedby={codeError ? 'signin-code-error' : undefined}
              />
              {codeError && (
                <p id="signin-code-error" className="signin-error" role="alert">
                  {codeError}
                </p>
              )}
            </div>
            {error && (
              <p className="signin-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="signin-primary" disabled={busy}>
              {busy ? 'Checking…' : 'Log in'}
            </button>
            <div className="signin-box">
              <p>Didn’t get it? Check your spam folder.</p>
              <div className="signin-box-actions">
                <button type="button" onClick={() => void resend()} disabled={busy}>
                  Send a new code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSentTo(null);
                    setError(null);
                    setCodeError(null);
                  }}
                  disabled={busy}
                >
                  Change email
                </button>
              </div>
            </div>
          </form>
        )}
      </main>
      <LitWaves className="signin-waves" lightX={520} />
    </div>
  );
}
