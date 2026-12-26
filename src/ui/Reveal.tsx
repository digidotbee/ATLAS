import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

/** The height change of the `.reveal` around `el`, while it's still opening or closing. */
const running = (el: Element | null | undefined) => el?.closest('.reveal')?.getAnimations?.() ?? [];

/**
 * Scrolls `el` into view once the part around it has its full height, not while it's still opening.
 * The frame's wait lets a part that has just been added start to open.
 */
export function scrollWhenRevealed(el: Element | null | undefined, block: ScrollLogicalPosition = 'nearest') {
  requestAnimationFrame(() => {
    const moves = running(el);
    const still = !moves.length;
    void Promise.allSettled(moves.map((move) => move.finished))
      .then(() => el?.scrollIntoView({ block, behavior: still ? 'auto' : 'smooth' }));
  });
}

interface Props {
  id?: string;
  open: boolean;
  children: ReactNode;
  className?: string;
  /** Render the content only while it's open, or still closing: for a form that starts fresh each time. */
  lazy?: boolean;
  /** Open as it arrives on the page, for content its parent adds only when it's needed. */
  enter?: boolean;
  onClosed?: () => void;
}

/**
 * The one way anything in ifcancan opens and closes (Dot, December 23 and 26, 2026): the space
 * opens while the content rises into it and fades in, and closing plays it back. The motion is CSS
 * (`.reveal` in `reveal.css`), so a tap halfway through turns it around, and with reduced motion
 * it opens at once. Closed content is inert, so it can't be reached or read. The toggle is a button
 * with `aria-expanded` and, unless it leaves as this opens, `aria-controls={id}`.
 */
export function Reveal({ id, open, children, className, lazy = false, enter = false, onClosed }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [arrived, setArrived] = useState(!enter);
  const shown = open && arrived;
  const [last, setLast] = useState(shown);
  const [moving, setMoving] = useState(false);
  if (shown !== last) {
    setLast(shown);
    setMoving(true);
  }
  useLayoutEffect(() => {
    if (arrived) return;
    // Lay it out closed first, so there's a height to open from.
    void ref.current?.offsetHeight;
    setArrived(true);
  }, [arrived]);
  const closed = useRef(onClosed);
  useLayoutEffect(() => { closed.current = onClosed; });
  useLayoutEffect(() => {
    if (!moving) return;
    let current = true;
    const settle = () => {
      if (!current) return;
      setMoving(false);
      if (!shown) closed.current?.();
    };
    const moves = running(ref.current);
    if (moves.length) void Promise.allSettled(moves.map((move) => move.finished)).then(settle);
    else settle();
    return () => { current = false; };
  }, [shown, moving]);

  return (
    <div ref={ref} id={id} className={['reveal', className].filter(Boolean).join(' ')}
      data-open={shown ? '' : undefined} data-moving={moving ? '' : undefined} inert={!open} aria-hidden={!open || undefined}>
      <div className="reveal-inner">{(!lazy || open || moving) && children}</div>
    </div>
  );
}

/** A native `<details>` that opens and closes like everything else. */
export function Details({ summary, children, className, defaultOpen = false }: {
  summary: ReactNode; children: ReactNode; className?: string; defaultOpen?: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(defaultOpen);
  // The browser hides a closed `<details>` at once, so it stays open until the content has closed.
  const [shown, setShown] = useState(defaultOpen);
  function show() {
    flushSync(() => setShown(true));
    void ref.current?.offsetHeight;
    setOpen(true);
  }
  return (
    <details ref={ref} className={className} open={shown}
      // Find in page opens it without a tap on the summary.
      onToggle={(e) => { if (e.target === ref.current && ref.current.open && !shown) show(); }}>
      <summary onClick={(e) => { e.preventDefault(); if (open) setOpen(false); else show(); }}>{summary}</summary>
      <Reveal open={open} onClosed={() => setShown(false)}>{children}</Reveal>
    </details>
  );
}
