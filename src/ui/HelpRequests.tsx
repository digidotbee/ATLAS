import { useState } from 'react';
import type { useCrewRoster } from './useCrewRoster';

/** Who asked to help plan, at the top of **Who** (CREW-03). **Not now** leaves it on their row, and they aren't told. */
export function HelpRequests({ roster }: { roster: ReturnType<typeof useCrewRoster> }) {
  const [busy, setBusy] = useState(false);
  const asked = roster.members?.filter((m) => m.help === 'asked' && m.rsvp !== 'out') ?? [];
  if (!asked.length) return null;
  const answer = (id: string, allowed: boolean) => {
    setBusy(true);
    void roster.setHelpsPlan(id, allowed).finally(() => setBusy(false));
  };
  return (
    <section className="card spot-requests" aria-label="Asking to help plan">
      <ul>
        {asked.map((m) => (
          <li key={m.id}>
            <p><strong>{m.name}</strong> wants to help plan.</p>
            <div className="spot-actions">
              <button type="button" className="btn btn-primary btn-small" disabled={busy} aria-label={`Approve ${m.name}`} onClick={() => answer(m.id, true)}>Approve</button>
              <button type="button" className="btn btn-ghost btn-small" disabled={busy} aria-label={`Not now, ${m.name}`} onClick={() => answer(m.id, false)}>Not now</button>
            </div>
          </li>
        ))}
      </ul>
      <p className="muted small">They can add ideas. You decide what goes in the plan.</p>
    </section>
  );
}
