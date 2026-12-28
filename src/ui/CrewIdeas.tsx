import { useRef, useState, type FormEvent } from 'react';
import { Lightbulb, Plus } from 'lucide-react';
import type { CrewIdea, NewIdea } from '../cloud/crew';
import { isClock } from '../domain/dayParts';
import { formatWhen } from './common';
import { Reveal } from './Reveal';
import { WhenPicker } from './WhenPicker';

/** What someone who helps plan can do from the plan. Each rejects with why it failed. */
export interface Helping {
  onAdd: (idea: NewIdea) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}

/** Ideas waiting for the Planner, each with whose it is (BOARD-02). */
export function Ideas({ ideas, divided = false, onRemove }: { ideas: CrewIdea[]; /** Under a heading that already says the part of the day. */ divided?: boolean; onRemove?: Helping['onRemove'] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!ideas.length) return null;
  return <>
    <ul className="crew-ideas">
      {ideas.map((i) => (
        <li key={i.id}>
          <Lightbulb size={18} aria-hidden />
          <span>
            <strong>{i.name}</strong>
            <small>
              {i.when && (isClock(i.when) || !divided) && `${formatWhen(i.when)} · `}{i.mine ? 'Your idea' : `${i.by}’s idea`}
              {i.url && <> · <a href={i.url} target="_blank" rel="noreferrer noopener" aria-label={`Link for ${i.name}`}>Link</a></>}
            </small>
          </span>
          {i.mine && onRemove && <button type="button" className="invite-link" disabled={busy !== null} aria-label={`Remove ${i.name}`} onClick={() => {
            setBusy(i.id);
            setError(null);
            onRemove(i.id).catch((e: Error) => setError(e.message)).finally(() => setBusy(null));
          }}>Remove</button>}
        </li>
      ))}
    </ul>
    {error && <p className="signin-error" role="alert">{error}</p>}
  </>;
}

/** A web address, adding https:// when it was left off; null when it isn't one. */
function webLink(typed: string): string | null {
  const url = /^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`;
  try {
    const { protocol, hostname } = new URL(url);
    return /^https?:$/.test(protocol) && hostname.includes('.') && !/\s/.test(url) ? url : null;
  } catch {
    return null;
  }
}

function IdeaForm({ day, onAdd, onClose }: { day: number | null; onAdd: Helping['onAdd']; onClose: () => void }) {
  const [id] = useState(() => crypto.randomUUID());
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [when, setWhen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function add(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError('Give your idea a name.');
    const url = link.trim() ? webLink(link.trim()) : null;
    if (link.trim() && !url) return setError('That link doesn’t look like a web address.');
    setBusy(true);
    setError(null);
    try {
      await onAdd({ id, day, when, name: name.trim(), url });
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <form className="crew-idea-form" onSubmit={(e) => void add(e)} noValidate>
      <div className="signin-field">
        <label htmlFor={`${id}-name`}>Your idea</label>
        <input id={`${id}-name`} autoFocus maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      {day !== null && <WhenPicker value={when} onChange={setWhen} />}
      <div className="signin-field">
        <label htmlFor={`${id}-link`}>Link <span>(optional)</span></label>
        <input id={`${id}-link`} type="url" inputMode="url" maxLength={2000} value={link} onChange={(e) => setLink(e.target.value)} />
      </div>
      {error && <p className="signin-error" role="alert">{error}</p>}
      <div className="crew-idea-actions">
        <button type="submit" className="signin-primary" disabled={busy}>{busy ? 'Adding…' : 'Add idea'}</button>
        <button type="button" className="invite-link" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

/** **Add an idea** to a day or the **Whole Venture**. It has no place, so nobody types a home address here. */
export function AddIdea({ day, onAdd, where }: { day: number | null; onAdd: Helping['onAdd']; where: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => button.current?.focus());
  };
  return <>
    <Reveal open={!open} lazy>
      <button ref={button} type="button" className="invite-link crew-add" aria-label={`Add an idea, ${where}`} onClick={() => setOpen(true)}>
        <Plus size={18} aria-hidden />Add an idea
      </button>
    </Reveal>
    <Reveal open={open} lazy><IdeaForm day={day} onAdd={onAdd} onClose={close} /></Reveal>
  </>;
}
