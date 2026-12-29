import { useEffect, useRef } from 'react';
import { seaSvg } from '../domain/card/svg';
import { Wordmark } from './Masthead';
import type { DeletionState } from '../state/useDeletion';
import { href } from './router';

/** After the server accepts (CREW-14): one page that says where the deletion stands, and only says deleted once it is. */
export function AccountDeleted({ state, onHome }: { state: DeletionState; onHome: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <div className="signin-screen">
      <header className="signin-head"><span className="signin-wordmark"><Wordmark /><span className="signin-sub">Adventure planner</span></span></header>
      <main className="signin-main">
        <div className="signin-form account-deleted" role="status">
          <h1 ref={heading} tabIndex={-1}>{state === 'done' ? 'Your account is deleted.' : 'We’re deleting your account.'}</h1>
          <p className="signin-hint">{state === 'done' ? 'Backups and email records take a little longer to clear.'
            : state === 'late' ? 'It’s taking longer than usual. You’re signed out everywhere, and we’ll finish it. There’s nothing you need to do.'
            : 'You’re signed out everywhere. This usually takes a few minutes, and you can close this page.'}</p>
          {state === 'done' && <a href={href({ page: 'trips' })} onClick={onHome}>Back to Home</a>}
        </div>
      </main>
      <div className="signin-sea" aria-hidden="true" dangerouslySetInnerHTML={{ __html: seaSvg('deleted') }} />
    </div>
  );
}
