import { useMemo, type RefObject } from 'react';
import { ventureSlideSvg } from '../domain/card/svg';
import type { NewTripDraft } from '../domain/newTrip';
import { dateOrderOf } from '../domain/share';
import { Banner } from './common';
import type { DraftPhoto } from '../storage/draftPhoto';
import { DraftCardPhoto } from './VenturePhoto';
import { usePlannerName } from './usePlannerName';

/** The wizard's first step (LAUNCH-01): name the idea, see the card friends will get, and say where if it's known. */
export function IdeaStep({ draft, set, error, nameRef, photo, onPhoto }: {
  draft: NewTripDraft;
  set: (patch: Partial<NewTripDraft>) => void;
  /** Shown at the name, which is the only thing this step needs. */
  error?: string;
  nameRef: RefObject<HTMLInputElement | null>;
  photo: DraftPhoto | null;
  /** Left out where there are no accounts, so nowhere to keep a photo. */
  onPhoto?: (photo: DraftPhoto | null) => void;
}) {
  const title = draft.name.trim();
  const card = <Card title={title || 'Can we…?'} />;
  return (
    <div className="idea-step">
      <div className="idea-name">
        <input
          ref={nameRef}
          className="input-lg"
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="e.g. Taco night"
          aria-label="Destination, spot or vibe"
          aria-required="true"
          aria-invalid={!!error || undefined}
        />
        {error && <Banner tone="error">{error}</Banner>}
      </div>
      <figure className="idea-card">
        {onPhoto ? <DraftCardPhoto photo={photo} onChange={onPhoto}>{card}</DraftCardPhoto> : card}
        <figcaption>Your friends see this card in the group chat. Nothing goes out until you share it.</figcaption>
      </figure>
      <div className="idea-where">
        <label className="field-label" htmlFor="idea-where">
          Where? <span>Optional</span>
        </label>
        <input id="idea-where" value={draft.destination} onChange={(e) => set({ destination: e.target.value })} placeholder="e.g. Ocean Beach" />
      </div>
    </div>
  );
}

/** The slide with the title typed so far. The dates join it in the next step. */
function Card({ title }: { title: string }) {
  const planner = usePlannerName();
  const svg = useMemo(
    () => ventureSlideSvg({ title, planner, runs: [], dated: null, deadline: null, dateOrder: dateOrderOf() }, 'invite', 'idea'),
    [title, planner],
  );
  return <div className="venture-slide" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}
