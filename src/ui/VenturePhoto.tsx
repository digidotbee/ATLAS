import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Camera } from 'lucide-react';
import { windowPlace, type SlideUse } from '../domain/card/layout';
import { useCloud, useStoreActions } from '../state/store';
import type { DraftPhoto } from '../storage/draftPhoto';
import type { Trip } from '../domain/types';
import { framePart, framePhoto, PhotoError } from './photo';
import { useVenturePhoto } from './useCardPhoto';

const sentence = (e: unknown, fallback: string) => (e instanceof PhotoError ? e.message : fallback);
const NOT_SAVED = 'The photo didn’t save. Check your connection and try again.';

/** Photos picked in the wizard that didn't save at launch, by Venture: the Plan Board offers them again. */
const unsaved = new Map<string, DraftPhoto>();
export const offerAgain = (ventureId: string, photo: DraftPhoto) => { unsaved.set(ventureId, photo); };

/**
 * The Plan Board's card with its photo (CREW-07), for the signed-in Planner. Nothing is uploaded
 * until **Save photo**. `children` is the card.
 */
export function VenturePhoto({ trip, children }: { trip: Trip; children: ReactNode }) {
  const { photos } = useCloud();
  const { savePhoto } = useStoreActions();
  const address = useVenturePhoto(trip);
  const [again] = useState(() => unsaved.get(trip.id));
  useEffect(() => { unsaved.delete(trip.id); }, [trip.id]);
  // The photo just saved stays in the window until the card has loaded it.
  const [justSaved, setJustSaved] = useState<DraftPhoto | null>(null);
  useEffect(() => { if (address) setJustSaved(null); }, [address]);
  return (
    <CardPhoto use="board" has={!!trip.photoPath} still={trip.photoPath && address === '' ? justSaved : null} again={again}
      open={async () => ({ file: await photos!.wholePhoto(trip.photoPath!), position: trip.photoPosition ?? 50 })}
      save={async (photo) => {
        await savePhoto(trip.id, { ...await framePhoto(photo.file, photo.position), position: photo.position });
        setJustSaved(photo);
      }}
      remove={() => savePhoto(trip.id, null)}>
      {children}
    </CardPhoto>
  );
}

/** The wizard's card with its photo (LAUNCH-01, PRD v0.104): part of the draft, and uploaded only when the Venture launches. */
export function DraftCardPhoto({ photo, onChange, children }: { photo: DraftPhoto | null; onChange: (photo: DraftPhoto | null) => void; children: ReactNode }) {
  return (
    <CardPhoto use="invite" has={!!photo} still={photo}
      open={async () => photo!} save={async (next) => onChange(next)} remove={async () => onChange(null)}>
      {children}
    </CardPhoto>
  );
}

interface CardPhotoProps {
  use: SlideUse;
  has: boolean;
  /** A photo to draw in the window that the card itself doesn't have. */
  still: DraftPhoto | null;
  /** A photo to offer again at once, because it didn't save. */
  again?: DraftPhoto;
  /** The whole photo and where it sits, to move it. */
  open: () => Promise<DraftPhoto>;
  save: (photo: DraftPhoto) => Promise<void>;
  remove: () => Promise<void>;
  children: ReactNode;
}

/**
 * The card with its photo control in its own window (Dot, December 29, 2026). Tapping the empty window
 * opens the phone's picker, then a dialog frames and confirms the photo, and closes on the finished card.
 */
function CardPhoto({ use, has, still, again, open, save, remove, children }: CardPhotoProps) {
  /** What the dialog starts with: a photo just picked, or `null` for the one the card has. */
  const [dialog, setDialog] = useState<{ photo: DraftPhoto | null; error: string } | null>(again ? { photo: again, error: NOT_SAVED } : null);
  const [said, setSaid] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !dialog) opener.current?.focus({ preventScroll: true });
    wasOpen.current = !!dialog;
  }, [dialog]);
  const place = windowPlace(use);
  return (
    <div className="card-stage">
      {children}
      {!dialog && <PhotoInput ref={picker} onPick={(file) => setDialog({ photo: { file, position: 50 }, error: '' })} />}
      <div className="card-window-turn" style={{ rotate: place.rotate }}>
        <div className="card-window" style={place.box}>
          {still && <WindowPhoto photo={still} />}
          <button ref={opener} type="button" className={has ? 'card-window-edit' : 'card-window-add'} aria-haspopup="dialog"
            onClick={() => { setSaid(''); if (has) setDialog({ photo: null, error: '' }); else picker.current?.click(); }}>
            <span><Camera size={has ? 17 : 20} aria-hidden />{has ? 'Photo' : 'Add a photo'}</span>
          </button>
        </div>
      </div>
      <span className="sr-only" role="status">{said}</span>
      {dialog && createPortal(
        <PhotoDialog has={has} start={dialog} open={open} save={save} remove={remove} onClose={(message = '') => { setSaid(message); setDialog(null); }} />,
        document.body)}
    </div>
  );
}

function PhotoInput({ ref, onPick }: { ref: RefObject<HTMLInputElement | null>; onPick: (file: File) => void }) {
  return <input ref={ref} className="profile-file" type="file" accept="image/*" tabIndex={-1} aria-label="Choose a photo"
    onChange={(e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file) onPick(file);
    }} />;
}

interface PhotoDialogProps extends Pick<CardPhotoProps, 'has' | 'open' | 'save' | 'remove'> {
  start: { photo: DraftPhoto | null; error: string };
  onClose: (said?: string) => void;
}

/** Frames a photo as the card will show it, says who can see it, and saves it. A failed save leaves it open. */
function PhotoDialog({ has: hasNow, start, open, save, remove, onClose }: PhotoDialogProps) {
  const title = useId();
  // The words don't change while a first photo saves.
  const [has] = useState(hasNow);
  const [photo, setPhoto] = useState(start.photo);
  const [changed, setChanged] = useState(!!start.photo);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(start.error);
  const box = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  useEffect(() => {
    if (start.photo) return;
    let live = true;
    // A photo picked while this one was opening wins.
    open().then((p) => { if (live) setPhoto((now) => now ?? p); },
      () => { if (live) setError('The photo didn’t open. Check your connection and try again.'); });
    return () => { live = false; };
    // Only as the dialog opens.
  }, []);
  /** One thing at a time, with the dialog left as it was when it fails. */
  async function run(work: () => Promise<void>, done: string, failed: string) {
    setBusy(true);
    setError('');
    try {
      await work();
      onClose(done);
    } catch (e) {
      setError(sentence(e, failed));
      setBusy(false);
    }
  }
  function show(next: DraftPhoto) {
    setPhoto(next);
    setChanged(true);
  }
  return (
    <dialog ref={box} className="photo-dialog" aria-labelledby={title} onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}>
      <h2 id={title}>{removing ? 'Remove this photo?' : has ? 'Your photo' : 'Add a photo'}</h2>
      {removing ? <p>Your card goes back to the waves.</p> : <>
        <Framing photo={photo} busy={busy} onMove={(position) => show({ ...photo!, position })}
          onUnreadable={() => { setPhoto(null); setChanged(false); setError('That file isn’t a photo ifcancan can read. Try a JPEG or PNG.'); }} />
        <p>Anyone with the link can see this photo. Please leave out children and home addresses.</p>
      </>}
      {error && <p className="card-photo-error" role="alert">{error}</p>}
      {removing
        ? <div className="photo-dialog-actions">
            <button type="button" className="btn btn-primary" disabled={busy} aria-busy={busy}
              onClick={() => void run(remove, 'Photo removed.', 'The photo is still there. Check your connection and try again.')}>Remove photo</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setError(''); setRemoving(false); }}>Keep</button>
          </div>
        : <>
            <div className="photo-dialog-actions">
              <button type="button" className="btn btn-primary" disabled={busy || !photo || !changed} aria-busy={busy}
                onClick={() => void run(() => save(photo!), 'Photo saved.', NOT_SAVED)}>{busy ? 'Saving…' : has ? 'Save photo' : 'Add photo'}</button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => onClose()}>Cancel</button>
            </div>
            <PhotoInput ref={picker} onPick={(file) => { setError(''); show({ file, position: 50 }); }} />
            <div className="photo-dialog-more">
              <button type="button" className="btn btn-small btn-ghost" disabled={busy} onClick={() => picker.current?.click()}>Change photo</button>
              {has && <button type="button" className="btn btn-small btn-ghost" disabled={busy} onClick={() => { setError(''); setRemoving(true); }}>Remove photo</button>}
            </div>
          </>}
    </dialog>
  );
}

/** An address for a file on this device, for as long as it's shown. */
function useFileUrl(file: Blob | undefined): string {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) return setUrl('');
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  return url;
}

const placed = (position: number): CSSProperties => ({ objectPosition: `${position}% ${position}%` });

/** A photo from this device drawn in the card's window, in the card's film colors. */
function WindowPhoto({ photo }: { photo: DraftPhoto }) {
  const url = useFileUrl(photo.file);
  return url ? <img className="film-photo" src={url} alt="Your photo on the card" draggable={false} style={placed(photo.position)} /> : null;
}

/** The photo as the card's window will show it. Dragging it, or the slider, moves it along the side that doesn't fit. */
function Framing({ photo, busy, onMove, onUnreadable }: { photo: DraftPhoto | null; busy: boolean; onMove: (position: number) => void; onUnreadable: () => void }) {
  const url = useFileUrl(photo?.file);
  const [size, setSize] = useState<{ url: string; width: number; height: number } | null>(null);
  const drag = useRef<{ from: number; at: number; room: number } | null>(null);
  const known = photo && size?.url === url ? size : null;
  const part = known && framePart(known.width, known.height, 0);
  const sideways = !!part && known.width - part.width > 1;
  const movable = !!part && (sideways || known.height - part.height > 1);
  const along = (e: PointerEvent) => (sideways ? e.clientX : e.clientY);
  function start(e: PointerEvent<HTMLDivElement>) {
    if (!movable || busy) return;
    const box = e.currentTarget.getBoundingClientRect();
    // How far the photo reaches past the window, on screen.
    const room = sideways ? box.width * (known!.width / part!.width - 1) : box.height * (known!.height / part!.height - 1);
    drag.current = { from: photo!.position, at: along(e), room };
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
        {photo && url && <img className="film-photo" src={url} alt="Your photo as the card will show it" draggable={false} style={placed(photo.position)}
          onLoad={(e) => setSize({ url, width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} onError={onUnreadable} />}
      </div>
      {movable && <label className="card-photo-move"><span>Move</span>
        <input type="range" min={0} max={100} value={photo!.position} disabled={busy} onChange={(e) => onMove(Number(e.target.value))} />
      </label>}
    </>
  );
}
