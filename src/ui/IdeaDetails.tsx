import { useState } from 'react';
import { PRICE_BASES, type Candidate } from '../domain/types';
import { Banner, Field, NumberInput } from './common';
import { Reveal } from './Reveal';

export function IdeaDetails({
  candidate,
  currency,
  onSave,
  onCancel,
}: {
  candidate: Candidate;
  currency: string;
  onSave: (c: Candidate) => void;
  onCancel: () => void;
}) {
  const [c, setC] = useState(candidate);
  const [error, setError] = useState('');
  const set = (p: Partial<Candidate>) => setC((x) => ({ ...x, ...p }));
  const hasPlace = !!c.location.trim();
  // A new address may not be public like the last one was, so it's asked again. A home stays a home.
  const setPlace = (location: string) =>
    setC((x) => ({ ...x, location, placeKind: location.trim() && x.placeKind === 'home' ? 'home' : undefined }));
  return (
    <form
      className="stack-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (!c.name.trim()) return setError('Give it a name.');
        if (!(c.price >= 0)) return setError('Price must be zero or more.');
        if (c.url && !/^https?:\/\//i.test(c.url)) return setError('Use a link starting with https:// or http://.');
        onSave({ ...c, name: c.name.trim(), base: (c.base ?? '').trim() });
      }}
    >
      <div className="grid-2">
        <Field label="Name">
          <input value={c.name} onChange={(e) => set({ name: e.target.value })} autoFocus placeholder="Give your idea a name" />
        </Field>
        <Field label="Time">
          <input type="time" value={c.time ?? ''} onChange={e => set({ time: e.target.value })} />
        </Field>
      </div>
      <div className="grid-2">
        <div>
          <Field label="Where">
            <input value={c.location} onChange={(e) => setPlace(e.target.value)} placeholder="A meeting point or place" />
          </Field>
          <Reveal open={hasPlace} lazy>
            <div className="stack-sm place-kind">
              <div className="chips" role="group" aria-label="Kind of place">
                {(['public', 'home'] as const).map((kind) => (
                  <button key={kind} type="button" className={`chip${c.placeKind === kind ? ' on' : ''}`} aria-pressed={c.placeKind === kind}
                    onClick={() => set({ placeKind: c.placeKind === kind ? undefined : kind })}>
                    {kind === 'home' ? 'Someone’s home' : 'Public place'}
                  </button>
                ))}
              </div>
              {c.placeKind === 'home' && <p className="field-hint">Only people you approve on Who can see it. Keep it out of the name.</p>}
            </div>
          </Reveal>
        </div>
        {(c.base || c.category === 'lodging') && <Field label="Base" hint="The town where you stay">
          <input value={c.base ?? ''} onChange={(e) => set({ base: e.target.value })} placeholder="e.g. Kyoto" />
        </Field>}
        <Field label="Link">
          <input type="url" value={c.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://" />
        </Field>
      </div>
      <div className="grid-2">
        <Field label={`Price (${currency})`}>
          <NumberInput value={c.price || null} onChange={(v) => set({ price: v ?? 0 })} step={0.01} aria-label="Price" />
        </Field>
        <Field label="Charged">
          <select value={c.basis} onChange={(e) => set({ basis: e.target.value as Candidate['basis'] })}>
            {PRICE_BASES.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
        </Field>
        {(c.basis !== 'total' || c.category === 'lodging') && <Field
          label={c.category === 'lodging' ? 'Nights here' : 'How many'}
          hint={c.category === 'lodging' ? 'Blank = the whole Venture' : 'Blank = the whole Venture / everyone'}
        >
          <NumberInput value={c.units} onChange={(v) => set({ units: v })} placeholder="auto" aria-label="Units" />
        </Field>}
        <Field label="Price is">
          <select value={c.priceStatus} onChange={(e) => set({ priceStatus: e.target.value as Candidate['priceStatus'] })}>
            <option value="estimated">Estimated</option>
            <option value="verified">Verified quote</option>
          </select>
        </Field>
      </div>
      <Field label="Notes">
        <textarea rows={3} value={c.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="What to bring or anything people should know" />
      </Field>
      {(candidate.status === 'selected' || candidate.booked) && <label className="board-booked">
        <input type="checkbox" checked={!!c.booked} onChange={e => set({ booked: e.target.checked })} /> Booked
      </label>}
      {error && <Banner tone="error">{error}</Banner>}
      <div className="actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Save details
        </button>
      </div>
    </form>
  );
}
