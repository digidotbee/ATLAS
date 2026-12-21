import { Camera } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PROFILE_NAME_MAX } from '../cloud/repo';
import { useCloud, useStoreActions } from '../state/store';
import { PhotoError, photoFromUrl, squarePhoto } from './photo';

/** Who sees the name and photo: the Crew, plus a Planner's first name on the Venture card and calendar feeds (PRD, privacy draft). */
const GUIDE = 'Your Crew sees your name and any photo you add. If you plan a Venture, your first name also appears in invitation previews and shared calendars.';

type Photo = { kind: 'keep'; url: string } | { kind: 'new'; blob: Blob; url: string } | { kind: 'none' };

/**
 * The name and optional photo (M2, CREW-01): the sign-up step (**What should we call you?**) on
 * the log in or sign up screen, and changing them under **Your account** in Settings. Google's name and photo arrive
 * as suggestions; a photo is uploaded only when the person saves with it (PRD v0.40).
 */
export function AccountProfileForm({
  variant,
  submitLabel,
  onSaved,
  onCancel,
  onOtherAccount,
}: {
  /** `screen`: the sign-up step's own page. `card`: inside Settings. */
  variant: 'screen' | 'card';
  submitLabel: string;
  onSaved: () => void;
  onCancel?: () => void;
  /** **Use another account** signs out on this device; the screen then returns to the email step, keeping `next`. */
  onOtherAccount?: () => void;
}) {
  const { cloud } = useCloud();
  const { saveAccountProfile, signOut } = useStoreActions();
  const user = cloud.mode === 'on' ? cloud.user : null;
  const saved = cloud.mode === 'on' ? cloud.account : null;
  const [name, setName] = useState(() => saved?.displayName ?? user?.suggestedName ?? '');
  const [photo, setPhoto] = useState<Photo>(() => (saved?.photoUrl ? { kind: 'keep', url: saved.photoUrl } : { kind: 'none' }));
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const objectUrl = useRef<string | null>(null);

  const useBlob = (blob: Blob) => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(blob);
    setPhoto({ kind: 'new', blob, url: objectUrl.current });
  };

  useEffect(() => () => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
  }, []);

  useEffect(() => {
    if (variant === 'screen') headingRef.current?.focus();
  }, [variant]);

  // Google's photo as a suggestion, for a new profile only.
  const suggested = saved ? undefined : user?.suggestedPhotoUrl;
  useEffect(() => {
    if (!suggested) return;
    let live = true;
    photoFromUrl(suggested).then(
      (blob) => live && useBlob(blob),
      () => undefined, // No suggestion then; the person can still add a photo.
    );
    return () => {
      live = false;
    };
  }, [suggested]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      useBlob(await squarePhoto(file));
    } catch (e) {
      setError(e instanceof PhotoError ? e.message : 'That photo couldn’t be used. Try another.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Enter your name.');
      return;
    }
    setNameError(null);
    setError(null);
    setBusy(true);
    try {
      await saveAccountProfile({
        displayName: trimmed,
        photo: photo.kind === 'keep' ? 'keep' : photo.kind === 'new' ? photo.blob : null,
      });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  // No name and no photo yet: the avatar shows a wave gradient, never a letter the person didn't choose (Dot, December 14).
  const initial = (name.trim()[0] ?? '').toUpperCase();
  const avatarState = photo.kind !== 'none' ? ' has-photo' : initial ? '' : ' is-blank';
  const screen = variant === 'screen';
  const nameId = `profile-name-${variant}`;
  const photoInputId = `profile-photo-${variant}`;

  if (screen) {
    return (
      <form className="signin-form profile-step" onSubmit={submit} noValidate>
        <h1 ref={headingRef} tabIndex={-1} className="profile-step-heading">
          What should we call you?
        </h1>
        <div className="profile-preview">
          <input
            ref={fileRef}
            id={photoInputId}
            className="profile-file"
            type="file"
            accept="image/*"
            tabIndex={-1}
            aria-label="Choose a photo"
            onChange={(e) => void pick(e.target.files?.[0])}
            disabled={busy}
          />
          <button type="button" className="profile-preview-button" onClick={() => fileRef.current?.click()} disabled={busy}>
            <span className={`profile-preview-avatar${avatarState}`} aria-hidden="true">
              {photo.kind === 'none' ? initial : <img src={photo.url} alt="" />}
              <span className="profile-preview-camera">
                <Camera size={16} strokeWidth={1.75} />
              </span>
            </span>
            <span className="profile-preview-label">
              {photo.kind === 'none' ? (
                <>
                  Add a photo <span className="profile-optional">(optional)</span>
                </>
              ) : (
                'Change photo'
              )}
            </span>
          </button>
          {photo.kind !== 'none' && (
            <button type="button" className="profile-preview-remove" onClick={() => setPhoto({ kind: 'none' })} disabled={busy}>
              Remove photo
            </button>
          )}
        </div>
        <div className="signin-field">
          <label htmlFor={nameId}>Display name</label>
          <input
            id={nameId}
            autoComplete="name"
            maxLength={PROFILE_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={busy}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={`${nameId}-guide${nameError ? ` ${nameId}-error` : ''}`}
          />
          {nameError && (
            <p id={`${nameId}-error`} className="signin-error" role="alert">
              {nameError}
            </p>
          )}
          <p id={`${nameId}-guide`} className="profile-guide">
            {GUIDE}
          </p>
        </div>
        {error && (
          <p className="signin-error" role="alert">
            {error}
          </p>
        )}
        <div className="profile-step-actions">
          <button type="submit" className="signin-primary" disabled={busy}>
            {busy ? 'Saving…' : submitLabel}
          </button>
          <button type="button" className="profile-other-account" onClick={() => void signOut().then(() => onOtherAccount?.())} disabled={busy}>
            Use another account
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className="profile-form stack-sm" onSubmit={submit} noValidate>
      <div className="profile-photo">
        <span className={`profile-avatar${avatarState}`} aria-hidden="true">
          {photo.kind === 'none' ? initial : <img src={photo.url} alt="" />}
        </span>
        <div className="profile-photo-actions">
          <input
            ref={fileRef}
            id={photoInputId}
            className="profile-file"
            type="file"
            accept="image/*"
            tabIndex={-1}
            aria-label="Choose a photo"
            onChange={(e) => void pick(e.target.files?.[0])}
            disabled={busy}
          />
          <button type="button" className="profile-link" onClick={() => fileRef.current?.click()} disabled={busy}>
            {photo.kind === 'none' ? (
              <>
                Add a photo <span className="profile-optional">(optional)</span>
              </>
            ) : (
              'Change photo'
            )}
          </button>
          {photo.kind !== 'none' && (
            <button type="button" className="profile-link" onClick={() => setPhoto({ kind: 'none' })} disabled={busy}>
              Remove photo
            </button>
          )}
        </div>
      </div>
      <div className="field">
        <label htmlFor={nameId} className="field-label">
          Display name
        </label>
        <input
          id={nameId}
          autoComplete="name"
          maxLength={PROFILE_NAME_MAX}
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={busy}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={`${nameId}-guide${nameError ? ` ${nameId}-error` : ''}`}
        />
        {nameError && (
          <p id={`${nameId}-error`} className="profile-error" role="alert">
            {nameError}
          </p>
        )}
        <p id={`${nameId}-guide`} className="profile-guide">
          {GUIDE}
        </p>
      </div>
      {error && (
        <p className="profile-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
