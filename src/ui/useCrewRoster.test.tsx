import { act, cleanup, renderHook } from '@testing-library/react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CrewMember } from '../cloud/crew';
import { fakeRepo, type FakeRepo } from '../cloud/fakeRepo';
import { supabaseRepo, type CloudUser } from '../cloud/repo';
import { newIdea } from '../domain/board';
import { createTrip } from '../domain/factory';
import { StoreProvider } from '../state/store';
import { useCrewCounts, useCrewRoster } from './useCrewRoster';

const planner = { id: 'p1', email: 'planner@example.test' };
const trip = {
  ...createTrip({ name: 'Cabin', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 2, children: 0, flexibility: '', dateOptions: [] }),
  groupToken: 'linked',
};
const member: CrewMember = { id: 'm', name: 'Kai', loggedIn: true, photoUrl: null, answered: true, days: [], rsvp: null };
const idea = { id: 'i', day: null, when: null, name: 'Surf', url: null, by: 'Kai' };
const wrapper = (repo: FakeRepo) => ({ children }: { children: ReactNode }) => <StoreProvider repo={repo}>{children}</StoreProvider>;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// Exercise the real RPC and storage adapter, with only the transport and account stubbed.
function transport(photos: number) {
  const repo = fakeRepo(planner);
  const rows = Array.from({ length: photos || 1 }, (_, i) => ({ id: String(i), name: 'Kai', photo_path: photos ? String(i) : null }));
  const rpc = vi.fn(async (name: string) => ({
    data: name === 'crew_roster' ? rows : name === 'crew_spot_requests' ? { open: true, requests: [] } : [idea], error: null,
  }));
  const sign = vi.fn(async (paths: string[]) => ({ data: paths.map(path => ({ path, signedUrl: 'signed-' + path })) }));
  const client = { rpc, storage: { from: () => ({ createSignedUrls: sign }) } };
  const remote = supabaseRepo(async () => client as unknown as SupabaseClient);
  repo.crewRoster = remote.crewRoster;
  repo.crewSpotRequests = remote.crewSpotRequests;
  repo.plannerIdeas = remote.plannerIdeas;
  return { repo, rpc, sign };
}

const calls = {
  dates: ['crew_roster'],
  who: ['crew_roster', 'crew_spot_requests'],
  plan: ['crew_roster', 'crew_spot_requests', 'planner_ideas'],
};
const views = ['dates', 'who', 'plan'] as const;
describe.each(views)('%s Crew reads', view => {
  for (const linked of [true, false]) {
    it.each([0, 1, 10, 100])((linked ? 'linked' : 'unlinked') + ' with %i photo paths', async photos => {
      const { repo, rpc, sign } = transport(photos);
      const venture = linked ? trip : { ...trip, groupToken: undefined };
      const { result } = renderHook(() => useCrewRoster(venture, view), { wrapper: wrapper(repo) });
      await act(async () => {});
      expect(rpc.mock.calls.map(([name]) => name)).toEqual(linked ? calls[view] : []);
      const signed = linked && view === 'who' && photos > 0;
      expect(sign).toHaveBeenCalledTimes(signed ? 1 : 0);
      if (signed) expect(sign.mock.calls[0][0]).toHaveLength(photos);
      expect(result.current.members?.[0].photoUrl).toBe(linked ? signed ? 'signed-0' : null : undefined);
      expect(result.current.asking.open).toBe(linked && view !== 'dates');
      expect(result.current.ideas).toEqual(linked && view === 'plan' ? [idea] : []);
    });
  }

  it.each(calls[view])('reports a failed %s and clears it on retry', async endpoint => {
    const { repo, rpc } = transport(0);
    const respond = rpc.getMockImplementation()!;
    let failing = true;
    rpc.mockImplementation(async name => {
      if (!calls[view].includes(name) || (failing && name === endpoint)) throw new Error(name);
      return respond(name);
    });
    const { result } = renderHook(() => useCrewRoster(trip, view), { wrapper: wrapper(repo) });
    await act(async () => {});
    expect(result.current.error).toBe(endpoint);
    failing = false;
    await act(() => result.current.reload());
    expect(result.current.error).toBeNull();
    expect(result.current.members).toHaveLength(1);
  });
});

it('keeps all reads and photos by default, with initials available if signing fails', async () => {
  const { repo, rpc, sign } = transport(1);
  const { result } = renderHook(() => useCrewRoster(trip), { wrapper: wrapper(repo) });
  await act(async () => {});
  expect(rpc.mock.calls.map(([name]) => name)).toEqual(calls.plan);
  expect(result.current.members?.[0].photoUrl).toBe('signed-0');
  sign.mockRejectedValueOnce(new Error('offline'));
  await act(() => result.current.reload());
  expect(result.current.members?.[0]).toMatchObject({ name: 'Kai', photoUrl: null });
  expect(result.current.error).toBeNull();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

it('refreshes only on becoming visible and ignores older successes and failures', async () => {
  const repo = fakeRepo(planner);
  const first = deferred<CrewMember[]>(), second = deferred<CrewMember[]>();
  const load = vi.spyOn(repo, 'crewRoster').mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise).mockResolvedValue([member]);
  const { result } = renderHook(() => useCrewRoster(trip, 'who'), { wrapper: wrapper(repo) });
  await act(async () => {});
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  const show = () => { document.dispatchEvent(new Event('visibilitychange')); };
  await act(show);
  expect(load).toHaveBeenCalledTimes(1);
  visibility.mockReturnValue('visible');
  await act(show);
  expect(load).toHaveBeenCalledTimes(2);
  await act(() => result.current.reload());
  await act(async () => { second.resolve([]); first.reject(new Error('old')); });
  expect(result.current.members).toEqual([member]);
  expect(result.current.error).toBeNull();
});

it('drops previous tabs and Ventures even when their reads finish last', async () => {
  const repo = fakeRepo(planner);
  const old = deferred<CrewMember[]>();
  vi.spyOn(repo, 'crewRoster').mockReturnValueOnce(old.promise).mockResolvedValue([member]);
  const { result, rerender } = renderHook(({ id, view }: { id: string; view: typeof views[number] }) =>
    useCrewRoster({ ...trip, id }, view), { wrapper: wrapper(repo), initialProps: { id: 'a', view: 'plan' } });
  await act(async () => {});
  rerender({ id: 'a', view: 'who' });
  await act(async () => {});
  expect(result.current.members).toEqual([member]);
  rerender({ id: 'b', view: 'dates' });
  expect(result.current.members).toBeNull();
  await act(async () => { old.resolve([]); });
  expect(result.current.members).toEqual([member]);
});

it('clears private data on switching accounts and sign-out, including pending actions and card counts', async () => {
  const repo = fakeRepo(planner);
  let change!: (user: CloudUser | null) => void;
  repo.onUserChange = fn => { change = fn; return () => {}; };
  repo.rosters.set(trip.id, [member, { ...member, id: 'late', lapsed: true }]);
  repo.helping.set('linked', { venture: trip.id, help: {}, ideas: [idea] });
  repo.spots.set('linked', { venture: trip.id, requests: [{ id: 's', name: 'Pat', made: false, account: 'p3', emailed: false }] });
  const { result } = renderHook(() => ({ ...useCrewRoster(trip, 'plan'), counts: useCrewCounts() }), { wrapper: wrapper(repo) });
  await act(async () => {});
  const before = result.current;
  expect(before.counts[trip.id]).toBe(1);
  expect(before.asking.requests).toHaveLength(1);
  expect(before.lapsed).toHaveLength(1);
  expect(before.ideas).toEqual([idea]);
  const old = deferred<CrewMember[]>(), current = deferred<CrewMember[]>(), save = deferred<void>();
  const load = vi.spyOn(repo, 'crewRoster').mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
  repo.setIdeaAside = () => save.promise;
  repo.crewCounts = async () => ({});
  const pending = before.reload();
  const undo = before.setIdeaAside(idea, false);
  await act(async () => { change({ id: 'p2', email: 'next@example.test' }); });
  const empty = { members: null, lapsed: [], ideas: [], asking: { requests: [] }, counts: {}, error: null };
  expect(result.current).toMatchObject(empty);
  await act(async () => {
    old.resolve([member]);
    save.resolve();
    await pending;
    expect(await undo).toBe(false);
    await before.reload();
  });
  expect(result.current).toMatchObject(empty);
  await act(async () => { change(null); current.resolve([member]); });
  await act(() => result.current.reload());
  expect(load).toHaveBeenCalledTimes(2);
  expect(result.current).toMatchObject({ ...empty, inAccount: false });
});

it('hides an idea as soon as it is in the local plan, even before a save', async () => {
  const { repo, rpc } = transport(0);
  const { result, rerender } = renderHook((venture: typeof trip) => useCrewRoster(venture, 'plan'), { wrapper: wrapper(repo), initialProps: trip });
  await act(async () => {});
  expect(result.current.ideas).toEqual([idea]);
  rerender({ ...trip, candidates: [{ ...newIdea(idea.name, 'activities'), id: idea.id }] });
  expect(result.current.ideas).toEqual([]);
  expect(rpc).toHaveBeenCalledTimes(3);
});

it('a refresh started before a successful save cannot bring a removed member back', async () => {
  const repo = fakeRepo(planner);
  repo.rosters.set(trip.id, [member]);
  const { result } = renderHook(() => useCrewRoster(trip, 'who'), { wrapper: wrapper(repo) });
  await act(async () => {});
  const old = deferred<CrewMember[]>();
  vi.spyOn(repo, 'crewRoster').mockReturnValueOnce(old.promise);
  const pending = result.current.reload();
  await act(() => result.current.remove(member.id));
  expect(result.current.members).toEqual([]);
  await act(async () => { old.resolve([member]); await pending; });
  expect(result.current.members).toEqual([]);
});

it('keeps required reads parallel and never requests data when signed out', async () => {
  const repo = fakeRepo(planner);
  const old = deferred<CrewMember[]>();
  const roster = vi.spyOn(repo, 'crewRoster').mockReturnValue(old.promise);
  const spots = vi.spyOn(repo, 'crewSpotRequests');
  const ideas = vi.spyOn(repo, 'plannerIdeas');
  const { result } = renderHook(() => useCrewRoster(trip, 'plan'), { wrapper: wrapper(repo) });
  await act(async () => {});
  expect(spots).toHaveBeenCalledTimes(1);
  expect(ideas).toHaveBeenCalledTimes(1);
  await act(() => repo.signOut());
  await act(async () => { old.resolve([member]); document.dispatchEvent(new Event('visibilitychange')); });
  expect(result.current.members).toBeNull();
  expect(roster).toHaveBeenCalledTimes(1);
});
