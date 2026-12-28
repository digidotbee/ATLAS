import { useState } from 'react';
import type { CrewIdea } from '../cloud/crew';
import { isClock } from '../domain/dayParts';
import { formatWhen } from './common';

/** Someone's idea on the Planner's board (BOARD-02): only the Planner puts it in the plan. */
export function CrewIdeaCard({ idea, divided, onAdd, onAside }: { idea: CrewIdea; divided: boolean; onAdd: () => void; onAside: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  // Under a heading, the part of the day is already said.
  const when = idea.when && (isClock(idea.when) || !divided) ? formatWhen(idea.when) : null;
  return (
    <article className="board-card crew-suggest" aria-label={`${idea.by}’s idea: ${idea.name}`}>
      <span className="board-label">{idea.by}’s idea</span>
      <h3>{idea.name}</h3>
      {(when || idea.url) && <div className="board-data">
        {when && <span>{when}</span>}
        {idea.url && <a className="board-link" href={idea.url} target="_blank" rel="noopener noreferrer">Open link</a>}
      </div>}
      <div className="board-actions">
        <button type="button" className="btn btn-small" disabled={busy} onClick={onAdd}>Add to the plan</button>
        <button type="button" className="board-link" disabled={busy} onClick={() => {
          setBusy(true);
          void onAside().finally(() => setBusy(false));
        }}>Set aside</button>
      </div>
    </article>
  );
}
