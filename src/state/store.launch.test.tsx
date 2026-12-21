import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Trip } from '../domain/types';
import { mountCloud, venture } from './cloudTestSetup';

async function setup() {
  const { repo, result, trip: first } = await mountCloud();
  // Hold one server snapshot while launches, another read or sign-out can finish.
  async function holdRefresh() {
    const snapshot = await repo.listVentures();
    let release!: (rows: Trip[]) => void;
    const pending = new Promise<Trip[]>((resolve) => { release = resolve; });
    vi.spyOn(repo, 'listVentures').mockReturnValueOnce(pending);
    let reading!: Promise<void>;
    await act(async () => { reading = result.current.refreshCloud(); });
    return () => act(async () => {
      release(snapshot);
      await reading;
    });
  }
  return { repo, result, first, holdRefresh };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it('keeps a completed launch when an older list arrives, then accepts fresh server changes', async () => {
  const { repo, result, first, holdRefresh } = await setup();
  const remote = await repo.launchVenture(venture('Added elsewhere'));
  const finish = await holdRefresh();
  const second = venture('Second');
  await act(() => result.current.launchTrip(second));
  expect(result.current.data.trips.map(t => t.id)).toEqual([second.id, first.id]);
  await finish();
  expect(result.current.data.trips.map(t => t.id)).toEqual([second.id, first.id, remote.id]);
  await repo.deleteVenture(second.id);
  await act(() => result.current.refreshCloud());
  expect(result.current.data.trips.map(t => t.id)).toEqual([first.id, remote.id]);
});

it('ignores an earlier list that completes after a newer list', async () => {
  const { repo, result, first, holdRefresh } = await setup();
  const finish = await holdRefresh();
  await repo.deleteVenture(first.id);
  await act(() => result.current.refreshCloud());
  expect(result.current.data.trips).toEqual([]);
  await finish();
  expect(result.current.data.trips).toEqual([]);
});

it('discards pending list results on sign-out and clears loading immediately', async () => {
  const { result, holdRefresh } = await setup();
  const finish = await holdRefresh();
  expect(result.current.cloud).toMatchObject({ loading: true });
  await act(() => result.current.signOut());
  expect(result.current.cloud).toMatchObject({ loading: false });
  await finish();
  expect(result.current.data.trips).toEqual([]);
});

it('a launch completed after sign-out cannot repopulate the planner', async () => {
  const { repo, result } = await mountCloud();
  const delayed = venture('Delayed');
  let finish!: (trip: Trip) => void;
  repo.launchVenture = () => new Promise((resolve) => { finish = resolve; });
  const launch = result.current.launchTrip(delayed);
  await act(() => result.current.signOut());
  await act(async () => {
    finish(delayed);
    await expect(launch).rejects.toThrow('account changed');
  });
  expect(result.current.data.trips).toEqual([]);
});
