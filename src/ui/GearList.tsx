import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Backpack, Check, ChevronDown, Pencil, Plus } from 'lucide-react';
import {
  canPack, changeGear, claimed, myShare, outstanding, planner,
  type GearAction, type GearItem, type GearKind, type GearMember,
} from '../domain/gear';
import { newId } from '../domain/factory';
import { Field } from './common';
import { Reveal, scrollWhenRevealed } from './Reveal';
import type { TabProps } from './TripView';

type EditorProps = {
  item?: GearItem;
  items: GearItem[];
  save: (action: GearAction) => void;
  cancel: () => void;
};

function GearEditor({ item, items, save, cancel }: EditorProps) {
  const [name, setName] = useState(item?.name ?? '');
  const [kind, setKind] = useState<GearKind>(item?.kind ?? 'shared');
  const [qty, setQty] = useState(String(item?.quantity ?? 1));
  const [error, setError] = useState('');
  const minimum = item ? Math.max(1, claimed(item)) : 1;
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { scrollWhenRevealed(form.current); }, []);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Name the item you need.');
    const clean = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
    if (items.some(i => i.kind === kind && i.id !== item?.id && clean(i.name) === clean(name)))
      return setError('That’s already listed. Edit the quantity instead.');
    const quantity = Number(qty);
    if (item) save({ type: 'edit', id: item.id, revision: item.revision, name, quantity });
    else save({ type: 'add', id: newId(), kind, name, quantity });
  }
  return (
    <form ref={form} className="gear-editor stack-sm" onSubmit={submit} onKeyDown={e => { if (e.key === 'Escape') cancel(); }}>
      {!item && <div className="gear-switch" role="group" aria-label="Who needs this?">
        <button type="button" aria-pressed={kind === 'shared'} onClick={() => setKind('shared')}>Shared gear</button>
        <button type="button" aria-pressed={kind === 'personal'} onClick={() => setKind('personal')}>Bring your own</button>
      </div>}
      <p className="small">{kind === 'shared' ? 'The Crew can split the quantity between them.' : 'This goes on everyone’s personal list.'}</p>
      <div className="gear-fields">
        <Field label="Item">
          <input autoFocus={!item?.claims.length} required value={name} readOnly={!!item?.claims.length}
            onChange={e => setName(e.target.value)} placeholder={kind === 'shared' ? 'Folding chairs' : 'Water bottle'} />
        </Field>
        <Field label={kind === 'shared' ? 'How many?' : 'Per person'}>
          <input type="number" inputMode="numeric" required min={minimum} max={2147483647} step={1} value={qty}
            autoFocus={!!item?.claims.length} onChange={e => setQty(e.target.value)} />
        </Field>
      </div>
      {!!item?.claims.length && <p className="small">Keep the item name and at least {minimum} already claimed.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="board-actions">
        <button type="submit" className="btn btn-primary">{item ? 'Save item' : 'Add item'}</button>
        <button type="button" className="board-link" onClick={cancel}>Cancel</button>
        {item && <button type="button" className="board-link" onClick={() => {
          if (confirm('Remove “' + item.name + '” from the list?' + (item.claims.length ? ' This also clears its claims.' : '')))
            save({ type: 'remove', id: item.id, revision: item.revision });
        }}>Remove</button>}
      </div>
    </form>
  );
}

// Packed checkmarks are private to this person on this device. No shared
// Venture, backup, printed page or account payload receives them.
function Packed({ storageKey, name, count }: { storageKey: string; name: string; count: number }) {
  const [packed, setPacked] = useState(() => {
    try { return localStorage.getItem(storageKey) === String(count); } catch { return false; }
  });
  const [temporary, setTemporary] = useState(false);
  return <>
    <label className="gear-packed">
      <input type="checkbox" checked={packed} aria-label={'Packed ' + name} onChange={e => {
        const checked = e.target.checked;
        setPacked(checked);
        try {
          if (checked) localStorage.setItem(storageKey, String(count));
          else localStorage.removeItem(storageKey);
        } catch { setTemporary(true); }
      }} />
      {packed ? 'Packed' : 'Mark packed'}
    </label>
    {temporary && <small role="status">Checkmark kept until you leave this list.</small>}
  </>;
}

interface GearProps {
  tripId: string;
  items: GearItem[];
  member: GearMember;
  nameFor: (id: string) => string;
  send: (action: GearAction) => void;
  expanded: boolean;
  toggle: () => void;
  intro?: ReactNode;
}

export function GearList({ tripId, items, member, nameFor, send, expanded, toggle, intro }: GearProps) {
  const id = useId();
  const isPlanner = member.role === 'planner';
  const [mine, setMine] = useState(false);
  const [editing, setEditing] = useState<string>();
  const [message, setMessage] = useState('');
  const heading = useRef<HTMLButtonElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const myButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (expanded) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start' });
    } else {
      setEditing(undefined);
      setMessage('');
    }
  }, [expanded]);
  if (!canPack(member)) return null;
  const shared = items.filter(i => i.kind === 'shared');
  const own = items.filter(i => i.kind === 'personal');
  const personal = items.filter(i => myShare(i, member.id) > 0);
  const needed = shared.reduce((n, i) => n + outstanding(i), 0);
  const summary = needed ? needed + ' still needed' : shared.length ? 'Shared gear covered' : '';
  const packedKey = (item: GearItem) => 'orivoir:packed:' + JSON.stringify([tripId, member.id, item.id]);
  const editItem = items.find(i => i.id === editing);
  function closeEditor() {
    setEditing(undefined);
    requestAnimationFrame(() => (addButton.current ?? heading.current)?.focus({ preventScroll: true }));
  }
  function save(action: GearAction) {
    send(action);
    if (action.type !== 'claim') {
      if (action.type !== 'add' && editItem) {
        try { localStorage.removeItem(packedKey(editItem)); } catch { /* Optional device-only state. */ }
      }
      setMessage(action.type === 'remove' ? 'Item removed.' : action.name.trim() + (action.type === 'add' ? ' added.' : ' updated.'));
      closeEditor();
    }
  }
  function claim(item: GearItem, count: number) {
    try { localStorage.removeItem(packedKey(item)); } catch { /* Private storage may be unavailable. */ }
    const before = document.activeElement;
    const line = before?.closest('li');
    save({ type: 'claim', id: item.id, revision: item.revision, count });
    // A final claim or release removes its button. Keep keyboard users on the
    // same item, or on My list if the last unit just left their list.
    requestAnimationFrame(() => {
      if (before && !before.isConnected && document.activeElement === document.body) {
        (line?.isConnected ? line.querySelector<HTMLButtonElement>('.board-actions button') ?? line : myButton.current)?.focus();
      }
    });
    setMessage(count ? 'You claimed ' + count + ' · ' + item.name : 'Released · ' + item.name);
  }

  function row(item: GearItem) {
    const qty = myShare(item, member.id);
    const open = outstanding(item);
    const isShared = item.kind === 'shared';
    const owners = item.claims.map(c => (c.memberId === member.id ? 'You' : nameFor(c.memberId)) + (c.count > 1 ? ' × ' + c.count : ''));
    return (
      <li key={item.id} className="gear-item" aria-label={item.name} tabIndex={-1}>
        <div className="board-meta">
          <strong>{item.name}{mine && qty > 1 ? ' × ' + qty : ''}</strong>
          {!mine && isPlanner && !editing && <button type="button" className="board-tool" aria-label={'Edit ' + item.name}
            onClick={() => setEditing(item.id)}><Pencil size={16} aria-hidden /></button>}
        </div>
        <Reveal open={editing === item.id} lazy><GearEditor key={item.id} item={item} items={items} save={save} cancel={closeEditor} /></Reveal>
        <Reveal open={editing !== item.id} lazy>
          {mine ? <p>{isShared ? 'For the group' : 'For yourself'}</p> :
            isShared ? <>
              <p>{claimed(item)} of {item.quantity} claimed · {open > 0 ? open + ' needed' : 'Covered'}</p>
              {!!owners.length && <p className="gear-owners">{owners.join(' · ')}</p>}
            </> : <p>{item.quantity} per person</p>}
          <div className="board-actions">
            {mine && <Packed key={member.id + '-' + qty} storageKey={packedKey(item)} count={qty} name={item.name} />}
            {isShared && <>
              {!mine && open > 0 && <button type="button" className="btn btn-small" onClick={() => claim(item, qty + 1)}>
                {qty ? 'Bring one more' : item.quantity > 1 ? 'I’ll bring one' : 'I’ll bring this'}
              </button>}
              {!!qty && <button type="button" className="board-link" onClick={() => claim(item, qty - 1)}>
                {qty > 1 ? 'Release one' : 'Release'}
              </button>}
            </>}
          </div>
        </Reveal>
      </li>
    );
  }
  return (
    <section className="gear" aria-label="What to bring">
      <h2><button type="button" ref={heading} className="board-toggle" aria-expanded={expanded} aria-controls={id} onClick={toggle}>
        <Backpack size={20} aria-hidden /><span>What to bring</span>
        <small>{summary}</small><ChevronDown size={18} aria-hidden />
      </button></h2>
      <Reveal id={id} open={expanded} lazy><div className="gear-content">
        {intro}
        <div className="gear-switch" role="group" aria-label="Packing list">
          <button type="button" aria-pressed={!mine} onClick={() => { setMine(false); setMessage(''); }}>All gear</button>
          <button ref={myButton} type="button" aria-pressed={mine} onClick={() => { setMine(true); setEditing(undefined); setMessage(''); }}>
            My list · {personal.length}
          </button>
        </div>
        {mine ? <>
          <p className="board-local">Only you see your packed checkmarks on this device.</p>
          <ul>{personal.map(row)}</ul>
          {!personal.length && <p>Claim shared gear to add it to your list.</p>}
        </> : <>
          {!!shared.length && <><h3>Shared gear</h3><ul>{shared.map(row)}</ul></>}
          {!!own.length && <><h3>Bring your own</h3><ul>{own.map(row)}</ul></>}
          {!items.length && !editing && <p>Add gear, food or supplies for this Venture.</p>}
          {isPlanner && !editItem && <div>
            <Reveal open={editing === 'new'} lazy><GearEditor items={items} save={save} cancel={closeEditor} /></Reveal>
            <Reveal open={editing !== 'new'} lazy><button ref={addButton} type="button" className="board-link" onClick={() => setEditing('new')}>
              <Plus size={17} aria-hidden />Add an item
            </button></Reveal>
          </div>}
        </>}
        <div role="status" className="gear-message">{message && <><Check size={16} aria-hidden />{message}</>}</div>
      </div></Reveal>
    </section>
  );
}

export type GearHostProps = TabProps & { expanded: boolean; toggle: () => void };

/** M1's account data is Planner-only. No untrusted role or member input. */
export function VentureGear({ trip, update, expanded, toggle }: GearHostProps) {
  return <GearList tripId={trip.id} items={trip.gear ?? []} member={planner} nameFor={() => 'Crew member'}
    expanded={expanded} toggle={toggle}
    intro={<p className="board-local">This list is private to you until Crew sharing is connected.</p>}
    send={action => update(t => ({ ...t, gear: changeGear(t.gear ?? [], planner, action) }))} />;
}
