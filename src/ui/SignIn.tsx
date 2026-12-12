import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useStore } from '../state/store';
import { Banner, Field } from './common';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^\d{6}$/;

/**
 * Email one-time-code sign-in (PRD *Roles and access*; M1 part 2). ORIVOIR emails a 6-digit
 * code; the person types it here. Signing in never shares anything.
 */
export function SignIn({
  autoFocus,
  intro,
  beforeSend,
  onSignedIn,
}: {
  /** Moves focus to the email field when shown, so keyboard and screen-reader users land on it. */
  autoFocus?: boolean;
  intro?: string;
  /** Runs before the code is requested, such as saving the wizard draft. */
  beforeSend?: () => void;
  onSignedIn?: () => void;
}) {
  const { sendCode, verifyCode } = useStore();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sentTo) codeRef.current?.focus();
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
      beforeSend?.();
      await sendCode(address);
      setSentTo(address);
      setCode('');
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
      setError('Enter the 6-digit code from the email.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await verifyCode(sentTo!, typed);
      onSignedIn?.();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <section className="card stack-sm sign-in" aria-labelledby="sign-in-heading">
      <h2 id="sign-in-heading">Log in or sign up</h2>
      {intro && <p className="muted small">{intro}</p>}
      {sentTo === null ? (
        <form className="stack-sm" onSubmit={requestCode} noValidate>
          <Field label="Email">
            <input type="email" autoComplete="email" autoFocus={autoFocus} value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} />
          </Field>
          <p className="field-hint">We’ll email you a 6-digit code. No password needed.</p>
          <div className="actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Sending…' : 'Email me a code'}
            </button>
          </div>
        </form>
      ) : (
        <form className="stack-sm" onSubmit={submitCode} noValidate>
          <p className="small" role="status">
            We sent a code to <strong>{sentTo}</strong>.
          </p>
          <Field label="6-digit code">
            <input
              ref={codeRef}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={busy}
            />
          </Field>
          <div className="actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Checking…' : 'Log in'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => {
                setSentTo(null);
                setError(null);
              }}
            >
              Use a different email
            </button>
          </div>
        </form>
      )}
      {error && <Banner tone="error">{error}</Banner>}
    </section>
  );
}
