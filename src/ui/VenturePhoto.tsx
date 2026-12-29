import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { Camera, ImagePlus, Move, Trash2 } from 'lucide-react';
import { useCloud, useStoreActions } from '../state/store';
import type { Trip } from '../domain/types';
import { framePart, framePhoto, PhotoError } from './photo';
import { Reveal, scrollWhenRevealed } from './Reveal';

type Step = 'menu' | 'frame' | 'remove';
/** A photo being framed: not uploaded until **Save photo**. */
interface Draft { file: Blob; url: string; position: number }

const sentence = (e: unknown, fallback: string) => (e instanceof PhotoError ? e.message : fallback);
const NOT_SAVED = 'The photo didn’t save. Check your connection and try again.';

/**
 * The photo in the Venture card's window (CREW-07, PRD v0.92), right under the card on the Plan Board,
 * for the signed-in Planner. **Add a photo** opens the phone's own picker; the photo then shows as the
 * window will frame it, with who can see it said before anything is uploaded.
 */
export function VenturePhoto({ trip }: { trip: Trip }) {
  const id = useId();
  const { photos } = useCloud();
  const { savePhoto } = useStoreActions();
  const [step, setStep] = useState<Step | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [said, setSaid] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  const url = useRef('');
  const panel = useRef<HTMLDivElement>(null);
  // The card can push the photo being framed below the screen.
  useEffect(() => { if (step === 'frame') scrollWhenRevealed(panel.current); }, [step]);
  // The button is disabled until the save is over, and a disabled button can't take focus.
  useEffect(() => {
    if (!refocus.current || busy || step) return;
    refocus.current = false;
    opener.current?.focus();
  }, [busy, step]);
  useEffect(() => () => URL.revokeObjectURL(url.current), []);

  const has = !!trip.photoPath;
  function frame(file: Blob, position: number) {
    URL.revokeObjectURL(url.current);
    url.current = URL.createObjectURL(file);
    setDraft({ file, url: url.current, position });
    setStep('frame');
  }
  function close(message = '') {
    setStep(null);
    setSaid(message);
    refocus.current = true;
  }
  /** One thing at a time, with the panel left as it was when it fails. */
  async function run(work: () => Promise<void>, failed: string) {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(sentence(e, failed));
    } finally {
      setBusy(false);
    }
  }
  const move = () => run(async () => frame(await photos!.wholePhoto(trip.photoPath!), trip.photoPosition ?? 50),
    'The photo didn’t open. Check your connection and try again.');
  const save = () => run(async () => {
    await savePhoto(trip.id, { ...await framePhoto(draft!.file, draft!.position), position: draft!.position });
    close('Photo saved.');
  }, NOT_SAVED);
  const remove = () => run(async () => {
    await savePhoto(trip.id, null);
    close('Photo removed.');
  }, 'The photo is still there. Check your connection and try again.');

  return (
    <div className="card-photo">
      <input ref={picker} className="profile-file" type="file" accept="image/*" tabIndex={-1} aria-label="Choose a photo"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setError('');
          setSaid('');
          frame(file, 50);
        }} />
      <button ref={opener} type="button" className="board-link" aria-expanded={has || step ? !!step : undefined} aria-controls={has || step ? id : undefined} disabled={busy}
        onClick={() => {
          setError('');
          setSaid('');
          if (step) setStep(null);
          else if (has) setStep('menu');
          else picker.current?.click();
        }}>
        <Camera size={17} aria-hidden />{has ? 'Photo' : 'Add a photo'}
      </button>
      <span className="sr-only" role="status">{said}</span>
      <Reveal id={id} open={!!step} lazy>
        <div ref={panel} className="card-photo-panel">
          {step === 'menu' && <div className="list-rows">
            <button type="button" className="list-row" disabled={busy} onClick={() => picker.current?.click()}><ImagePlus size={18} aria-hidden />Change photo</button>
            <button type="button" className="list-row" disabled={busy} aria-busy={busy} onClick={() => void move()}><Move size={18} aria-hidden />Move</button>
            <button type="button" className="list-row" disabled={busy} onClick={() => setStep('remove')}><Trash2 size={18} aria-hidden />Remove photo</button>
          </div>}
          {step === 'remove' && <>
            <p>Remove this photo? Your card goes back to the waves.</p>
            <div className="card-photo-actions">
              <button type="button" className="btn btn-small" disabled={busy} aria-busy={busy} onClick={() => void remove()}>Remove photo</button>
              <button type="button" className="btn btn-small btn-ghost" disabled={busy} onClick={() => setStep('menu')}>Keep</button>
            </div>
          </>}
          {step === 'frame' && draft && <>
            <Framing key={draft.url} draft={draft} busy={busy} onMove={(position) => setDraft({ ...draft, position })}
              onUnreadable={() => { setStep(has ? 'menu' : null); setError('That file isn’t a photo ifcancan can read. Try a JPEG or PNG.'); }} />
            <p>Anyone with the link can see this photo. Please leave out children and home addresses.</p>
            <div className="card-photo-actions">
              <button type="button" className="btn btn-primary btn-small" disabled={busy} aria-busy={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save photo'}</button>
              <button type="button" className="btn btn-small btn-ghost" disabled={busy} onClick={() => close()}>Cancel</button>
            </div>
          </>}
        </div>
      </Reveal>
      {error && <p className="card-photo-error" role="alert">{error}</p>}
    </div>
  );
}

/** The photo as the card's window will show it. Dragging it, or the slider, moves it along the side that doesn't fit. */
function Framing({ draft, busy, onMove, onUnreadable }: { draft: Draft; busy: boolean; onMove: (position: number) => void; onUnreadable: () => void }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const drag = useRef<{ from: number; at: number; room: number } | null>(null);
  const part = size && framePart(size.width, size.height, 0);
  const sideways = !!part && size.width - part.width > 1;
  const movable = !!part && (sideways || size.height - part.height > 1);
  const along = (e: PointerEvent) => (sideways ? e.clientX : e.clientY);
  function start(e: PointerEvent<HTMLDivElement>) {
    if (!movable || busy) return;
    const box = e.currentTarget.getBoundingClientRect();
    // How far the photo reaches past the window, on screen.
    const room = sideways ? box.width * (size!.width / part!.width - 1) : box.height * (size!.height / part!.height - 1);
    drag.current = { from: draft.position, at: along(e), room };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function pull(e: PointerEvent) {
    const d = drag.current;
    if (d) onMove(Math.round(Math.min(100, Math.max(0, d.from - ((along(e) - d.at) / d.room) * 100))));
  }
  const end = () => { drag.current = null; };
  return (
    <>
      <div className="card-photo-window" data-movable={movable ? '' : undefined} onPointerDown={start} onPointerMove={pull} onPointerUp={end} onPointerCancel={end}>
        <img src={draft.url} alt="Your photo as the card will show it" draggable={false} style={{ objectPosition: `${draft.position}% ${draft.position}%` }}
          onLoad={(e) => setSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} onError={onUnreadable} />
      </div>
      {movable && <label className="card-photo-move"><span>Move</span>
        <input type="range" min={0} max={100} value={draft.position} disabled={busy} onChange={(e) => onMove(Number(e.target.value))} />
      </label>}
    </>
  );
}
