import { ChevronLeft } from 'lucide-react';
import { useVentures, useStoreActions } from '../state/store';
import { Field, NumberInput } from './common';
import { href } from './router';

/**
 * **Family profile**, opened from Settings: the usual numbers a new Venture starts with (LAUNCH-04).
 * The family name, home airport, interests and notes it once asked for were never used anywhere, so
 * it no longer asks (PRD v0.84). Saved answers stay in the data and in backups.
 */
export function ProfilePage() {
  const { data } = useVentures();
  const { updateProfile } = useStoreActions();
  const p = data.profile;
  return (
    <div className="page narrow stack">
      <a className="crumb" href={href({ page: 'settings' })}><ChevronLeft size={16} aria-hidden />Settings</a>
      <h1>Family profile</h1>
      <p>New Ventures start with these. Only you see them.</p>
      <div className="grid-3">
        <Field label="Usual adults">
          <NumberInput value={p.defaultAdults} min={1} onChange={(v) => updateProfile((x) => ({ ...x, defaultAdults: Math.max(1, v ?? 1) }))} aria-label="Usual adults" />
        </Field>
        <Field label="Usual children">
          <NumberInput value={p.defaultChildren} onChange={(v) => updateProfile((x) => ({ ...x, defaultChildren: v ?? 0 }))} aria-label="Usual children" />
        </Field>
        <Field label="Usual currency" hint="3-letter code">
          <input value={p.defaultCurrency} maxLength={3} onChange={(e) => updateProfile((x) => ({ ...x, defaultCurrency: e.target.value.toUpperCase() }))} />
        </Field>
      </div>
    </div>
  );
}
