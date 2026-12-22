import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { FAKE_CODE } from '../cloud/fakeRepo';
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
