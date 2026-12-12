/** Whole-Venture supplies. A claim is an offer to bring a quantity, never an RSVP or a vote. */
export type GearKind = 'shared' | 'personal';
export interface GearItem {
  id: string;
  name: string;
  kind: GearKind;
  quantity: number;
  revision: number;
  claims: { memberId: string; count: number }[];
}
export interface GearMember {
  id: string;
  role: 'planner' | 'collaborator' | 'attendee' | 'viewer';
  active: boolean;
}

export type GearAction =
  | { type: 'add'; id: string; name: string; quantity: number; kind: GearKind }
  | { type: 'edit'; id: string; revision: number; name: string; quantity: number }
  | { type: 'remove'; id: string; revision: number }
  | { type: 'claim'; id: string; revision: number; count: number };

export const planner: GearMember = { role: 'planner', id: 'planner', active: true };

const validCount = (n: number) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647;
const validLabel = (s: string) => typeof s === 'string' && !!s.trim();
const key = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
export const claimed = (item: GearItem) => item.claims.reduce((sum, c) => sum + c.count, 0);
export const outstanding = (item: GearItem) => item.kind === 'shared' ? item.quantity - claimed(item) : 0;
export const myShare = (item: GearItem, memberId: string) =>
  item.kind === 'personal' ? item.quantity : (item.claims.find(c => c.memberId === memberId)?.count ?? 0);

export function validGear(items: GearItem[]) {
  if (!Array.isArray(items)) return false;
  const ids = new Set<string>();
  return items.every(i => {
    if (!i || !validLabel(i.id) || ids.has(i.id) || !validLabel(i.name) || !validCount(i.quantity) ||
      !Number.isSafeInteger(i.revision) || i.revision < 0 || !['personal', 'shared'].includes(i.kind) ||
      !Array.isArray(i.claims) || (i.kind === 'personal' && i.claims.length)) return false;
    ids.add(i.id);
    const members = new Set<string>();
    for (const c of i.claims) {
      if (!c || !validLabel(c.memberId) || members.has(c.memberId) || !validCount(c.count)) return false;
      members.add(c.memberId);
    }
    return outstanding(i) >= 0;
  });
}

export function canPack(member: GearMember) {
  return member.active && validLabel(member.id) && ['planner', 'collaborator', 'attendee'].includes(member.role);
}

/**
 * The caller supplies the actor from membership, never from the command.
 * A server integration must check membership and apply the revision and capacity
 * check in one transaction. This reducer handles one serialized local store.
 */
export function changeGear(items: GearItem[], actor: GearMember, action: GearAction): GearItem[] {
  if (!canPack(actor) || !validLabel(action.id)) return items;
  if (action.type !== 'claim' && actor.role !== 'planner') return items;
  const item = items.find(i => i.id === action.id);
  if (action.type === 'add' || action.type === 'edit') {
    if (!validLabel(action.name) || !validCount(action.quantity) ||
      items.some(i => i.id !== action.id && key(i.name) === key(action.name) &&
        i.kind === (action.type === 'add' ? action.kind : item?.kind))) return items;
  }
  if (action.type === 'add') {
    if (item || !['personal', 'shared'].includes(action.kind)) return items;
    return [...items, { id: action.id, name: action.name.trim(), quantity: action.quantity, kind: action.kind, revision: 0, claims: [] }];
  }
  if (!item || item.revision !== action.revision) return items;
  const replace = (fields: Partial<GearItem>) => items.map(i => i === item ? { ...i, ...fields, revision: i.revision + 1 } : i);
  switch (action.type) {
    case 'remove':
      return items.filter(i => i.id !== item.id);
    case 'edit':
      if (action.quantity < claimed(item) || (item.claims.length && action.name.trim() !== item.name)) return items;
      return replace({ name: action.name.trim(), quantity: action.quantity });
    case 'claim': {
      if (item.kind !== 'shared' || (action.count !== 0 && !validCount(action.count))) return items;
      const previous = myShare(item, actor.id);
      if (action.count === previous || action.count > previous + outstanding(item)) return items;
      const claims = item.claims.filter(c => c.memberId !== actor.id);
      if (action.count) claims.push({ memberId: actor.id, count: action.count });
      return replace({ claims });
    }
    default: return items;
  }
}
