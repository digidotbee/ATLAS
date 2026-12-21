import { useRef, useState } from 'react';
import { parseAtlasData } from '../domain/validate';
import { useVentures, useCloud, useSync, useStoreActions } from '../state/store';
import { downloadJson } from '../storage/local';
import { AccountProfileForm } from './AccountProfileForm';
import { Banner, Field } from './common';
import { ImportOffer } from './ImportOffer';
import { href } from './router';
import { useThemePref, type ThemePref } from './theme';

export function SettingsPage() {
  const { sync, syncSettings, gistExportOnly } = useSync();
  const { cloud } = useCloud();
  const { data } = useVentures();
  const { replaceAll, syncNow, disconnectSync, connectSync } = useStoreActions();
  const [token, setToken] = useState('');
  const [importMsg, setImportMsg] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [themePref, setThemePref] = useThemePref();

  return (
    <div className="page narrow stack">
      <p className="eyebrow">Settings</p>
      <h1>Saving & sync</h1>

      {cloud.mode === 'on' && <AccountSection />}
      <ImportOffer where="settings" />

      <section className="card stack-sm">
        <h2>Appearance</h2>
        <p className="muted small">Storm is the dark mode, Daylight the light one. Auto follows this device's setting. Saved on this device only.</p>
        <div className="segmented" role="group" aria-label="Theme">
          {(['auto', 'storm', 'daylight'] as ThemePref[]).map((t) => (
            <button type="button" key={t} className={themePref === t ? 'on' : ''} aria-pressed={themePref === t} onClick={() => setThemePref(t)}>
              {t === 'auto' ? 'Auto' : t === 'storm' ? 'Storm' : 'Daylight'}
            </button>
          ))}
        </div>
      </section>

      <section className="card stack-sm">
        <h2>{gistExportOnly ? 'Copy to a GitHub Gist' : 'Sync across devices'}</h2>
        {gistExportOnly ? (
          <p className="muted small">
            Your account keeps your Ventures on every device where you sign in. A connected private GitHub Gist gets a copy of everything after each
            change, for safekeeping; ORIVOIR never reads it back. To restore from it, download its file from GitHub and use Restore from backup below.
            The token stays on this device and is never stored in the Gist.
          </p>
        ) : (
          <p className="muted small">
            ORIVOIR always saves in this browser. To use it on your phone and laptop, connect a private GitHub Gist — ORIVOIR keeps all your Ventures
            in one private file there. The token stays on this device and is never stored in the Gist.
          </p>
        )}
        {syncSettings ? (
          <>
            <p>
              <strong>Connected.</strong>{' '}
              <a href={`https://gist.github.com/${syncSettings.gistId}`} target="_blank" rel="noreferrer noopener">
                View your ORIVOIR Gist ↗
              </a>
            </p>
            <div className="actions">
              <button type="button" className="btn" onClick={() => void syncNow()} disabled={sync.state === 'working'}>
                {gistExportOnly ? 'Copy now' : 'Sync now'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  if (confirm('Disconnect sync on this device? Your Ventures stay in this browser and in the Gist.')) disconnectSync();
                }}
              >
                Disconnect this device
              </button>
            </div>
          </>
        ) : (
          <form
            className="stack-sm"
            onSubmit={(e) => {
              e.preventDefault();
              connectSync(token.trim()).then(
                () => setToken(''),
                () => undefined, // error is shown in the sync status banner below
              );
            }}
          >
            <ol className="small steps">
              <li>
                Open{' '}
                <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer noopener">
                  GitHub → new fine-grained token ↗
                </a>
                .
              </li>
              <li>Name it “ORIVOIR”, pick an expiration, and under <em>Account permissions</em> set <strong>Gists: Read and write</strong>. Nothing else is needed.</li>
              <li>Generate the token, then paste it below.</li>
            </ol>
            <Field label="GitHub token">
              <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" />
            </Field>
            <button className="btn btn-primary" type="submit" disabled={!token.trim() || sync.state === 'working'}>
              {gistExportOnly ? 'Connect Gist' : 'Connect sync'}
            </button>
          </form>
        )}
        {sync.state === 'working' && <Banner tone="info">{sync.label}</Banner>}
        {sync.state === 'error' && <Banner tone="error">{sync.message}</Banner>}
      </section>

      <section className="card stack-sm">
        <h2>Backup file</h2>
        <p className="muted small">Download everything (Ventures, research, profile) as one file, or restore from one.</p>
        <div className="actions">
          <button type="button" className="btn" onClick={() => downloadJson(data, `orivoir-backup-${new Date().toISOString().slice(0, 10)}.json`)}>
            Download backup
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
            Restore from backup…
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                const parsed = parseAtlasData(JSON.parse(await f.text()), f.name);
                if (!confirm(`Replace everything in ORIVOIR with “${f.name}” (${parsed.trips.length} Ventures)?`)) return;
                replaceAll(parsed);
                setImportMsg({ tone: 'info', text: `Restored ${parsed.trips.length} Ventures.` });
              } catch (err) {
                setImportMsg({ tone: 'error', text: `Couldn't restore: ${(err as Error).message}` });
              }
            }}
          />
        </div>
        {importMsg && <Banner tone={importMsg.tone}>{importMsg.text}</Banner>}
      </section>
    </div>
  );
}

/** Sign in to open your Ventures on any device, or sign out of this one (M1 part 2). */
function AccountSection() {
  const { cloud } = useCloud();
  const { signOut } = useStoreActions();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  if (cloud.mode !== 'on' || cloud.checking) return null;
  if (!cloud.user) {
    return (
      <section className="card stack-sm" aria-labelledby="account-heading">
        <h2 id="account-heading">Your account</h2>
        <p>Log in to open the Ventures you launched, on this device or any other.</p>
        <div className="actions">
          <a className="btn btn-primary" href={href({ page: 'login', next: '/settings' })}>
            Log in or sign up
          </a>
        </div>
      </section>
    );
  }
  const account = cloud.account;
  return (
    <section className="card stack-sm" aria-labelledby="account-heading">
      <h2 id="account-heading">Your account</h2>
      <p>
        Signed in as <strong>{cloud.user.email}</strong>. Ventures you launch are saved to your account, so they open on any device where you sign in.
      </p>
      {cloud.accountError && <Banner tone="error">{cloud.accountError}</Banner>}
      {editing ? (
        <AccountProfileForm variant="card" submitLabel="Save" onSaved={() => setEditing(false)} onCancel={() => setEditing(false)} />
      ) : account === undefined ? null : (
        <div className="profile-photo">
          <span className={`profile-avatar${account?.photoUrl ? ' has-photo' : ''}`} aria-hidden="true">
            {account?.photoUrl ? <img src={account.photoUrl} alt="" /> : (account?.displayName[0] ?? cloud.user.email[0] ?? '?').toUpperCase()}
          </span>
          <div className="profile-photo-actions">
            {account && <strong className="profile-name">{account.displayName}</strong>}
            <button type="button" className="profile-link" onClick={() => setEditing(true)}>
              {account ? 'Change name or photo' : 'Add your name and photo'}
            </button>
          </div>
        </div>
      )}
      <div className="actions">
        <button
          type="button"
          className="btn btn-ghost"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await signOut();
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Sign out
        </button>
      </div>
      {error && <Banner tone="error">{error}</Banner>}
    </section>
  );
}
