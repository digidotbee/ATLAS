import { useState } from 'react';
import { useVentures, useCloud, useStoreActions } from '../state/store';
import { Banner } from './common';

function ventures(n: number): string {
  return n === 1 ? '1 Venture' : `${n} Ventures`;
}

/**
 * M1 part 3 (D9, plan 5.5): offer to bring the Ventures saved in this browser into the signed-in
 * account. Nothing is imported until the Planner taps the button, and nothing is shared.
 * `where="home"` is the offer after sign-in, which **Not now** hides; Settings always shows it.
 */
export function ImportOffer({ where }: { where: 'home' | 'settings' }) {
  const { cloud, importOfferDismissed } = useCloud();
  const { importable } = useVentures();
  const { importLocal, dismissImportOffer } = useStoreActions();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (cloud.mode !== 'on' || !cloud.user || cloud.loading) return null;
  if (importable.length === 0) {
    return done ? <Banner tone="info">{done}</Banner> : null;
  }
  if (where === 'home' && importOfferDismissed) return null;

  const count = importable.length;
  return (
    <section className="card stack-sm import-offer" aria-labelledby={`import-heading-${where}`}>
      <h2 id={`import-heading-${where}`}>Bring your Ventures into your account?</h2>
      <p>
        {count === 1 ? 'This Venture is' : `These ${count} Ventures are`} saved only in this browser. Import{' '}
        {count === 1 ? 'it' : 'them'} to open {count === 1 ? 'it' : 'them'} on any device where you sign in. Nothing is shared with anyone.
      </p>
      <ul className="import-list">
        {importable.map((t) => (
          <li key={t.id}>{t.name || t.destination || 'Untitled Venture'}</li>
        ))}
      </ul>
      <p className="muted small">
        {count === 1 ? 'Once your account has it, it’s' : 'Once your account has them, they’re'} removed from this browser’s own storage.
      </p>
      <div className="actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const result = await importLocal();
              const kept = count - result.confirmedIds.length;
              const earlier = result.confirmedIds.length - result.added;
              const parts = [
                result.added > 0 ? `Imported ${ventures(result.added)} into your account.` : '',
                earlier > 0 ? `Your account already had ${ventures(earlier)} from an earlier import, so nothing was copied twice.` : '',
                kept > 0 ? `${ventures(kept)} couldn’t be confirmed and stay in this browser. Try again.` : '',
              ];
              setDone(parts.filter(Boolean).join(' '));
            } catch (e) {
              setError(`${(e as Error).message} Nothing was removed from this browser.`);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Importing…' : `Import ${ventures(count)}`}
        </button>
        {where === 'home' && (
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={dismissImportOffer}>
            Not now
          </button>
        )}
      </div>
      {where === 'home' && <p className="muted small">You can import later from Settings.</p>}
      {error && <Banner tone="error">{error}</Banner>}
      {done && <Banner tone="info">{done}</Banner>}
    </section>
  );
}
