import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { mountCloud } from './cloudTestSetup';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

async function setup() {
  vi.useFakeTimers();
  const { repo, result, trip } = await mountCloud();
  act(() => result.current.updateTrip(trip.id, (t) => ({ ...t, name: 'Edited' })));
  return { repo, result, trip };
}

it('restores the unsaved edit and resumes autosave after a failed delete', async () => {
  const { repo, result, trip } = await setup();
  repo.deleteVenture = async () => { throw new Error('offline'); };
  await act(async () => result.current.deleteTrip(trip.id));
  expect(result.current.data.trips[0]?.name).toBe('Edited');
  expect(result.current.cloud).toMatchObject({ error: expect.stringContaining('offline') });
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect((await repo.listVentures())[0].name).toBe('Edited');
});

it('keeps a pending deletion hidden on refresh and rolls back only that Venture', async () => {
  const { repo, result, trip } = await setup();
  const other = { ...trip, id: crypto.randomUUID(), name: 'Other' };
  await act(() => result.current.launchTrip(other));
  let fail!: (reason: Error) => void;
  repo.deleteVenture = () => new Promise<void>((_, reject) => { fail = reject; });
  act(() => result.current.deleteTrip(trip.id));
  await act(() => result.current.refreshCloud());
  expect(result.current.data.trips.map((t) => t.name)).toEqual(['Other']);
  act(() => result.current.updateTrip(other.id, (t) => ({ ...t, name: 'Also edited' })));
  await act(async () => fail(new Error('offline')));
  expect(result.current.data.trips.map((t) => t.name)).toEqual(['Also edited', 'Edited']);
});

it('sign-out waits for delete rollback and saves the restored edit', async () => {
  const { repo, result, trip } = await setup();
  let fail!: (reason: Error) => void;
  repo.deleteVenture = () => new Promise<void>((_, reject) => { fail = reject; });
  act(() => result.current.deleteTrip(trip.id));
  let signOut!: Promise<void>;
  await act(async () => { signOut = result.current.signOut(); });
  expect(repo.calls).not.toContain('signOut');
  await act(async () => {
    fail(new Error('offline'));
    await signOut;
  });
  expect(repo.calls.slice(-2)).toEqual([`saveVenture ${trip.id}`, 'signOut']);
});

it('a successful deletion cancels the queued save and rejects an older list response', async () => {
  const { repo, result, trip } = await setup();
  const stale = await repo.listVentures();
  let release!: () => void;
  repo.listVentures = () => new Promise((resolve) => { release = () => resolve(stale); });
  let complete!: () => void;
  repo.deleteVenture = () => new Promise<void>((resolve) => { complete = resolve; });
  let refresh!: Promise<void>;
  act(() => result.current.deleteTrip(trip.id));
  await act(async () => { refresh = result.current.refreshCloud(); });
  await act(async () => complete());
  await act(async () => {
    release();
    await refresh;
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(result.current.data.trips).toEqual([]);
  expect(repo.calls).not.toContain(`saveVenture ${trip.id}`);
});
