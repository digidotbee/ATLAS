import { useEffect, useRef, useState } from 'react';
import type { BoardAction } from '../domain/board';
import { useStoreActions } from '../state/store';
import { scrollWhenRevealed } from './Reveal';

export const keyOf = (day: number | null) => String(day ?? 'whole');

/** Keep disclosure, focus and announcements out of the schedule and decision rules. */
export function useBoardControls(tripId: string, days: string[]) {
  const { dispatchBoard } = useStoreActions();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState('');
  const board = useRef<HTMLElement>(null);
  const [gearOpen, setGearOpen] = useState(false);
  function showGear() {
    setGearOpen(true);
    if (gearOpen) {
      const target = board.current?.querySelector<HTMLButtonElement>('.gear .board-toggle');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start' });
    }
  }
  const [revealId, setRevealId] = useState<string>();
  useEffect(() => {
    if (!revealId) return;
    const card = Array.from(board.current?.querySelectorAll<HTMLElement>('[data-decision]') ?? [])
      .find(el => el.dataset.decision === revealId);
    card?.focus({ preventScroll: true });
    scrollWhenRevealed(card);
    setRevealId(undefined);
  }, [revealId]);
  function reveal(day: number | null) { setOpen(previous => ({ ...previous, [keyOf(day)]: true })); }

  function send(action: BoardAction) {
    dispatchBoard(tripId, action);
    if (action.type === 'create') {
      reveal(action.decision.day);
      setRevealId(action.decision.id);
      setMessage(action.decision.mode === 'direct' ? 'Added to the itinerary.' : 'Saved as a question. Only you see it.');
    } else if (action.type === 'move') {
      reveal(action.day);
      setRevealId(action.id);
      setMessage('Moved to ' + (action.day === null ? 'Whole Venture' : days[action.day]));
    } else if (action.type === 'lock') {
      setMessage('Locked in. Itinerary updated.');
    } else setMessage('');
  }
  function toggleSection(key: string, expanded: boolean) {
    setOpen(previous => ({ ...previous, [key]: !expanded }));
  }
  return { board, gearOpen, showGear, toggleGear: () => setGearOpen(!gearOpen), reveal, open, toggleSection, send, message };
}
