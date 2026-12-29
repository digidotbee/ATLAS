import { useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Cloud, Download, Upload, UsersRound } from 'lucide-react';
import { parseAtlasData } from '../domain/validate';
import { useVentures, useCloud, useSync, useStoreActions } from '../state/store';
import { downloadJson } from '../storage/local';
import { AccountProfileForm } from './AccountProfileForm';
import { Banner, Field } from './common';
import { DeleteAccount } from './DeleteAccount';
import { ImportOffer } from './ImportOffer';
import { Reveal } from './Reveal';
import { href } from './router';

export function SettingsPage() {
  const { sync, syncSettings, gistExportOnly } = useSync();
  const { cloud } = useCloud();
  const { data } = useVentures();
  const { replaceAll, syncNow, disconnectSync, connectSync } = useStoreActions();
  const [token, setToken] = useState('');
  const [importMsg, setImportMsg] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const [gistOpen, setGistOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="page narrow stack">
      <h1>Settings</h1>

      {cloud.mode === 'on' && <AccountSection />}
      <ImportOffer where="settings" />

      <div className="list-rows settings-rows">
        <a className="list-row" href={href({ page: 'profile' })}>
          <UsersRound size={18} aria-hidden />Family profile<ChevronRight size={18} aria-hidden />
        </a>
        <button type="button" className="list-row" onClick={() => downloadJson(data, `ifcancan-backup-${new Date().toISOString().slice(0, 10)}.json`)}>
          <Download size={18} aria-hidden />Download a backup
        </button>
        <div>
          <button type="button" className="list-row" onClick={() => fileRef.current?.click()}>
            <Upload size={18} aria-hidden />Restore from a backup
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
                if (!confirm(`Replace everything in ifcancan with “${f.name}” (${parsed.trips.length} Ventures)?`)) return;
                replaceAll(parsed);
                setImportMsg({ tone: 'info', text: `Restored ${parsed.trips.length} Ventures.` });
              } catch (err) {
                setImportMsg({ tone: 'error', text: `Couldn't restore: ${(err as Error).message}` });
              }
            }}
          />
          {importMsg && <Banner tone={importMsg.tone}>{importMsg.text}</Banner>}
        </div>
        <div>
          <button type="button" className="list-row" aria-expanded={gistOpen} aria-controls="settings-gist" onClick={() => setGistOpen(!gistOpen)}>
            <Cloud size={18} aria-hidden />{gistExportOnly ? 'Copy to a GitHub Gist' : 'Sync with a GitHub Gist'}
            {syncSettings && <small>Connected</small>}<ChevronDown size={18} aria-hidden />
          </button>
          <Reveal id="settings-gist" open={gistOpen}>
            <div className="stack-sm settings-gist">
              <p className="muted small">
                {gistExportOnly
                  ? 'A private Gist gets a copy of everything after each change. ifcancan never reads it back. To restore from it, download its file from GitHub, then restore from it here.'
                  : 'ifcancan keeps your Ventures in one private file, so your phone and laptop match.'}
                {' '}Your token stays on this device.
              </p>
              {syncSettings ? (
                <>
                  <p>
                    <strong>Connected.</strong>{' '}
                    <a href={`https://gist.github.com/${syncSettings.gistId}`} target="_blank" rel="noreferrer noopener">
                      View your ifcancan Gist ↗
                    </a>
                  </p>
                  <div className="actions">
                    <button type="button" className="btn btn-small" onClick={() => void syncNow()} disabled={sync.state === 'working'}>
                      {gistExportOnly ? 'Copy now' : 'Sync now'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-small btn-ghost"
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
                      () => undefined, // the error shows in the banner under this row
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
                    <li>Name it “ifcancan”, pick an expiration, and under <em>Account permissions</em> set <strong>Gists: Read and write</strong>. Nothing else is needed.</li>
                    <li>Generate the token, then paste it below.</li>
                  </ol>
                  <Field label="GitHub token">
                    <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" />
                  </Field>
                  <button className="btn btn-small btn-primary" type="submit" disabled={!token.trim() || sync.state === 'working'}>
                    {gistExportOnly ? 'Connect Gist' : 'Connect sync'}
                  </button>
                </form>
              )}
            </div>
          </Reveal>
          {/* Outside the part that closes, so a problem shows as soon as Settings opens. */}
          {sync.state === 'working' && <Banner tone="info">{sync.label}</Banner>}
          {sync.state === 'error' && <Banner tone="error">{sync.message}</Banner>}
        </div>
      </div>

      <DeleteAccount />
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
        <p>Log in to open your Ventures on any device.</p>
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
      <p>Signed in as <strong>{cloud.user.email}</strong>. Your Ventures open on any device where you sign in.</p>
      {cloud.accountError && <Banner tone="error">{cloud.accountError}</Banner>}
      <div>
        <Reveal open={editing} lazy>
          <AccountProfileForm variant="card" submitLabel="Save" onSaved={() => setEditing(false)} onCancel={() => setEditing(false)} />
        </Reveal>
        {account !== undefined && <Reveal open={!editing} lazy>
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
        </Reveal>}
      </div>
      <div className="actions">
        <button
          type="button"
          className="btn btn-small"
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
