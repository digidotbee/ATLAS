import type { ReactNode } from 'react';

/**
 * Content that opens and closes under its toggle (Dot, December 23, 2026): the height follows the
 * content while it slides down and fades in, only when reduced motion isn't requested. Closed
 * content stays in the page for the animation but is inert, so it can't be reached or read.
 * The toggle is a button with `aria-expanded` and `aria-controls={id}`.
 */
export function Reveal({ id, open, children, className }: { id: string; open: boolean; children: ReactNode; className?: string }) {
  return (
    <div id={id} className={['reveal', className].filter(Boolean).join(' ')} data-open={open ? '' : undefined} inert={!open}>
      <div className="reveal-inner">{children}</div>
    </div>
  );
}
