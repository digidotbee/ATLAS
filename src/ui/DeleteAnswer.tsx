import { useEffect, useRef, useState } from 'react';
import { Reveal } from './Reveal';

/** **Delete my answer** (CREW-15), for a guest holding the private link. It asks once, in its own place. */
export function DeleteAnswer({ planner, onDelete }: { planner: string; onDelete: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const link = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (asking) { opened.current = true; heading.current?.focus(); } else if (opened.current) link.current?.focus();
  }, [asking]);
  return (
    <div className="delete-answer">
      <Reveal open={!asking} lazy><button type="button" ref={link} className="invite-link" onClick={() => setAsking(true)}>Delete my answer</button></Reveal>
      <Reveal open={asking} lazy>
        <section aria-labelledby="delete-answer-title">
          <h2 id="delete-answer-title" ref={heading} tabIndex={-1}>Delete your answer?</h2>
          <p>{planner} won’t see your name or answer, and your spot opens up. You can’t undo this.</p>
          {error && <p className="signin-error" role="alert">Your answer is still here. Check your connection and try again.</p>}
          <div className="delete-answer-actions">
            <button type="button" className="signin-secondary danger" disabled={busy} onClick={() => {
              setBusy(true);
              setError(false);
              onDelete().catch(() => { setError(true); setBusy(false); });
            }}>{busy ? 'Deleting…' : 'Delete my answer'}</button>
            <button type="button" className="invite-link" disabled={busy} onClick={() => setAsking(false)}>Keep it</button>
          </div>
        </section>
      </Reveal>
    </div>
  );
}

/** For someone with no private link: a name isn't proof, so they write to us. */
export function LostLink() {
  const [open, setOpen] = useState(false);
  return (
    <div className="lost-link">
      <button type="button" className="invite-link" aria-expanded={open} aria-controls="lost-link" onClick={() => setOpen(!open)}>Delete an earlier answer</button>
      <Reveal id="lost-link" open={open} lazy>
        <p>Open your private link, or this page on the device you answered from. Lost both? Write to <a href="mailto:privacy@ifcancan.app">privacy@ifcancan.app</a> with your name and this Venture.</p>
      </Reveal>
    </div>
  );
}
