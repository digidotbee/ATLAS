import { describe, expect, it } from 'vitest';
import { changeGear, claimed, myShare, outstanding, planner, validGear, type GearItem, type GearMember } from './gear';
import { createTrip, duplicateTrip, emptyData } from './factory';
import { parseAtlasData } from './validate';

const a: GearMember = { id: 'a', role: 'attendee', active: true };
const b: GearMember = { id: 'b', role: 'collaborator', active: true };
const add = { type: 'add', kind: 'shared', id: 'chair', name: 'Folding chairs', quantity: 2 } as const;
const start = () => changeGear([], planner, add);
const take = (items: GearItem[], actor: GearMember, count: number, revision = items[0].revision) =>
  changeGear(items, actor, { type: 'claim', id: items[0].id, revision, count });

describe('BOARD-09 · What to bring', () => {
  it('allows the Planner, Attendees and Collaborators to claim and release only their own quantity', () => {
    const first = take(start(), a, 1);
    const both = take(first, b, 1);
    expect(claimed(both[0])).toBe(2);
    expect(outstanding(both[0])).toBe(0);
    expect(take(both, planner, 1)).toBe(both);
    expect(take(both, planner, 0)).toBe(both);
    const released = take(both, a, 0);
    expect(myShare(released[0], b.id)).toBe(1);
    expect(myShare(released[0], a.id)).toBe(0);
    expect(take(released, planner, 1)[0].claims).toHaveLength(2);
  });

  it('checks the revision for two requests for the last item, replay and stale release', () => {
    const one = take(start(), planner, 1);
    const winner = take(one, a, 1);
    expect(take(winner, a, 1, one[0].revision)).toBe(winner);
    expect(take(winner, b, 1, one[0].revision)).toBe(winner);
    const another = take(winner, a, 0);
    const reclaimed = take(another, a, 1);
    expect(take(reclaimed, a, 0, winner[0].revision)).toBe(reclaimed);
    expect(take(reclaimed, b, 1)).toBe(reclaimed);
  });

  it('does not accept a claim from a Viewer, lapsed member or non-member', () => {
    const list = start();
    for (const member of [{ ...a, role: 'viewer' as const }, { ...a, active: false }, { ...a, id: '' }])
      expect(take(list, member, 1)).toBe(list);
    for (const member of [a, b]) {
      expect(changeGear([], member, add)).toEqual([]);
      expect(changeGear(list, member, { type: 'remove', id: 'chair', revision: 0 })).toBe(list);
    }
    for (const qty of [-1, 0.5, 3, Infinity, NaN]) expect(take(list, a, qty)).toBe(list);
  });

  it('gives every member their personal quantity without creating any claims', () => {
    const list = changeGear([], planner, { ...add, kind: 'personal' });
    for (const member of [a, b, planner]) {
      expect(myShare(list[0], member.id)).toBe(2);
      expect(take(list, member, 1)).toBe(list);
    }
    expect(outstanding(list[0])).toBe(0);
    expect(list[0].claims).toEqual([]);
  });

  it('prevents duplicate names, replacing claimed gear or reducing the count below its claims', () => {
    const all = take(start(), a, 2);
    expect(changeGear(all, planner, { ...add, name: ' folding   CHAIRS ', id: 'x' })).toBe(all);
    const edit = { type: 'edit', revision: 1, id: add.id, name: add.name, quantity: 1 } as const;
    expect(changeGear(all, planner, edit)).toBe(all);
    expect(changeGear(all, planner, { ...edit, quantity: 3, name: 'Water' })).toBe(all);
    expect(outstanding(changeGear(all, planner, { ...edit, quantity: 3 })[0])).toBe(1);
  });

  it('keeps valid claims across saves, rejects invalid imports, and clears claims on a fresh Venture', () => {
    const trip = createTrip({ name: 'Park', destination: 'Park', region: '', adults: 2, children: 0, flexibility: '',
      currency: 'USD', budgetTotal: null, dateOptions: [] });
    trip.gear = take(start(), b, 1);
    const raw = { ...emptyData(), trips: [trip] };
    const [restored] = parseAtlasData(JSON.parse(JSON.stringify(raw)), 'gear').trips;
    expect(restored.gear).toEqual(trip.gear);
    const copy = duplicateTrip(restored);
    expect(copy.gear?.[0].id).not.toBe(add.id);
    expect(copy.gear?.[0]).toMatchObject({ quantity: 2, claims: [], revision: 0 });
    expect(validGear([trip.gear[0], trip.gear[0]])).toBe(false);
    trip.gear[0].claims.push({ memberId: 'a', count: 2 });
    expect(() => parseAtlasData(raw, 'gear')).toThrow(/Invalid gear list/);
  });
});
