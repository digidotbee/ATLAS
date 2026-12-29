import { Field } from './common';
import { Reveal } from './Reveal';
import type { useInviteShare } from './useInviteShare';

/**
 * ifcancan's own share menu, shown when there's no share sheet (LAUNCH-06): **Copy invite**,
 * **More apps** where the computer has a share menu, and **Email**; then what happened, or the
 * text to copy by hand when the browser blocks copying.
 */
export function ShareMenu({ sharer, ready = true, copyLabel = 'Copy invite' }: { copyLabel?: string; sharer: ReturnType<typeof useInviteShare>; ready?: boolean }) {
  const { menu, status, manual, manualRef, copy, moreApps, mail } = sharer;
  return <>
    <Reveal open={!!menu && ready} lazy enter>
      <div className="actions invite-menu" role="group" aria-label="Share your invite">
        <button type="button" className="btn btn-small" onClick={() => void copy()}>{copyLabel}</button>
        {typeof navigator.share === 'function' && (
          <button type="button" className="btn btn-small btn-ghost" onClick={() => void moreApps()}>More apps</button>
        )}
        <a className="btn btn-small btn-ghost" href={mail} onClick={sharer.mailed}>Email</a>
      </div>
    </Reveal>
    {status && <p className="board-local" role="status">{status}</p>}
    {manual && (
      <Field label="Copy this invite" hint="Your browser blocked copying. Copy the text yourself and paste it into your group chat.">
        <textarea ref={manualRef} readOnly rows={3} value={manual} onFocus={(e) => e.currentTarget.select()} />
      </Field>
    )}
  </>;
}
