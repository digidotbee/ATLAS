import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { FAKE_CODE, fakeRepo } from '../cloud/fakeRepo';
import { GIST_FILE } from '../storage/gist';
import { loadSyncSettings } from '../storage/local';
import { mountCloud, venture } from './cloudTestSetup';
import { StoreProvider, useStore } from './store';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it('disconnect during Gist setup prevents late work from restoring the connection', async () => {
  let reply!: (response: Response) => void;
  const request = vi.fn(() => new Promise<Response>((resolve) => { reply = resolve; }));
  vi.stubGlobal('fetch', request);
  const { result } = renderHook(useStore, {
    wrapper: ({ children }) => <StoreProvider repo={null}>{children}</StoreProvider>,
  });
  await act(async () => {
    const connecting = result.current.connectSync('test-value');
    result.current.disconnectSync();
    reply(Response.json({ login: 'planner' }));
    await connecting;
  });
  expect(request).toHaveBeenCalledTimes(1);
  expect(loadSyncSettings()).toBeNull();
  expect(result.current.sync).toEqual({ state: 'off' });
});

it('a profile save from a previous account cannot overwrite the current profile', async () => {
  const { repo, result } = await mountCloud();
  let finish!: () => void;
  repo.saveAccountProfile = () => new Promise((resolve) => {
    finish = () => resolve({ displayName: 'Previous', photoUrl: null });
  });
  const saving = result.current.saveAccountProfile({ displayName: 'Previous', photo: null });
  await act(() => result.current.verifyCode('second@example.test', FAKE_CODE));
  await act(async () => { finish(); await saving; });
  expect(result.current.cloud).toMatchObject({ account: null, user: { email: 'second@example.test' } });
});

it('a previous account’s import cannot remove browser-only Ventures after a switch', async () => {
  const { repo, result } = await mountCloud();
  const local = venture('Local');
  act(() => result.current.addTrip(local));
  let finish!: () => void;
  repo.importVentures = () => new Promise((resolve) => {
    finish = () => resolve({ confirmedIds: [local.id], added: 1 });
  });
  const pending = result.current.importLocal();
  await act(() => result.current.verifyCode('second@example.test', FAKE_CODE));
  finish();
  await expect(pending).rejects.toThrow('Account changed');
  expect(result.current.localData.trips.map(t => t.id)).toEqual([local.id]);
});

it('a delayed session restore cannot sign out a planner who just signed in', async () => {
  const repo = fakeRepo(null);
  let restored!: () => void;
  repo.currentUser = () => new Promise(resolve => { restored = () => resolve(null); });
  const { result } = renderHook(useStore, {
    wrapper: ({ children }) => <StoreProvider repo={repo}>{children}</StoreProvider>,
  });
  await act(() => result.current.verifyCode('new@example.test', FAKE_CODE));
  await act(async () => restored());
  expect(result.current.cloud).toMatchObject({ checking: false, user: { email: 'new@example.test' } });
});

it('a profile refresh started before a save cannot undo the new name', async () => {
  const { repo, result } = await mountCloud();
  let reply!: () => void;
  repo.getAccountProfile = () => new Promise(resolve => { reply = () => resolve(null); });
  let refresh!: Promise<void>;
  await act(async () => { refresh = result.current.refreshCloud(); });
  await act(() => result.current.saveAccountProfile({ displayName: 'Maya', photo: null }));
  await act(async () => { reply(); await refresh; });
  expect(result.current.cloud).toMatchObject({ account: { displayName: 'Maya' } });
});

it('keeping the local Gist version preserves edits made while the upload is pending', async () => {
  const { result } = renderHook(useStore, {
    wrapper: ({ children }) => <StoreProvider repo={null}>{children}</StoreProvider>,
  });
  const trip = venture('Picnic');
  act(() => result.current.addTrip(trip));
  const remote = { ...result.current.localData, updatedAt: '2024-01-01T00:00:00.000Z' };
  const gist = { id: 'abc', files: { [GIST_FILE]: { content: JSON.stringify(remote) } } };
  let finish!: () => void;
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(Response.json({ login: 'planner' }))
    .mockResolvedValueOnce(Response.json([gist]))
    .mockResolvedValueOnce(Response.json(gist))
    .mockImplementationOnce(() => new Promise(resolve => { finish = () => resolve(Response.json({})); })));
  await act(() => result.current.connectSync('test-value'));
  expect(result.current.sync.state).toBe('conflict');
  let uploading!: Promise<void>;
  act(() => { uploading = result.current.resolveConflict('local'); });
  act(() => result.current.updateTrip(trip.id, t => ({ ...t, name: 'Sunset' })));
  await act(async () => { finish(); await uploading; });
  expect(result.current.localData.trips[0].name).toBe('Sunset');
});
