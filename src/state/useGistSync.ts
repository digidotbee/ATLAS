import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { AtlasData } from '../domain/types';
import { nowIso } from '../domain/factory';
import type { SyncStatus } from './storeTypes';
import { loadSyncSettings, saveSyncSettings, type SyncSettings } from '../storage/local';
import {
  createAtlasGist,
  decideSync,
  findAtlasGist,
  readAtlasGist,
  SyncError,
  verifyToken,
  writeAtlasGist,
} from '../storage/gist';

const PUSH_DELAY_MS = 2500;
interface SyncSource {
  data: AtlasData;
  merged: AtlasData;
  setData: Dispatch<SetStateAction<AtlasData>>;
  skipPersist: RefObject<boolean>;
  gistExportOnly: boolean;
}

export function useGistSync({ data, merged, setData, skipPersist, gistExportOnly }: SyncSource) {
  const mergedRef = useRef(merged);
  mergedRef.current = merged;
  const initialSync = useMemo((): { settings: SyncSettings | null; error: string | null } => {
    try {
      return { settings: loadSyncSettings(), error: null };
    } catch (e) {
      return { settings: null, error: (e as Error).message };
    }
  }, []);
  const [syncSettings, setSyncSettings] = useState<SyncSettings | null>(initialSync.settings);
  const [sync, setSync] = useState<SyncStatus>(
    initialSync.error
      ? { state: 'error', message: initialSync.error }
      : initialSync.settings
        ? { state: 'idle', at: '' }
        : { state: 'off' },
  );
  const dataRef = useRef(data);
  dataRef.current = data;
  const syncRef = useRef(sync);
  syncRef.current = sync;
  const settingsRef = useRef(syncSettings);
  settingsRef.current = syncSettings;
  const pushTimer = useRef<number | undefined>(undefined);
  // Ignore completions from a disconnected or superseded sync.
  const operation = useRef(0);

  const storeSettings = useCallback((s: SyncSettings | null) => {
    saveSyncSettings(s);
    settingsRef.current = s;
    setSyncSettings(s);
  }, []);

  /** Full three-way sync with the Gist. Never overwrites a newer remote silently. */
  const runSync = useCallback(async () => {
    const s = settingsRef.current;
    if (!s || skipPersist.current) return;
    const id = ++operation.current;
    if (gistExportOnly) {
      // D9: a copy for safekeeping. The account is the source of truth, so nothing is read back.
      setSync({ state: 'working', label: 'Copying to your Gist…' });
      try {
        const copy = mergedRef.current;
        await writeAtlasGist(fetch, s.token, s.gistId, copy);
        if (id !== operation.current) return;
        storeSettings({ ...s, lastSyncedAt: copy.updatedAt });
        setSync({ state: 'idle', at: nowIso() });
      } catch (e) {
        if (id !== operation.current) return;
        setSync({ state: 'error', message: e instanceof SyncError ? e.message : `Copy to your Gist failed: ${(e as Error).message}` });
      }
      return;
    }
    setSync({ state: 'working', label: 'Syncing…' });
    try {
      const remote = await readAtlasGist(fetch, s.token, s.gistId);
      if (id !== operation.current) return;
      const local = dataRef.current;
      const decision = decideSync(local.updatedAt, remote.updatedAt, s.lastSyncedAt);
      if (decision === 'push') {
        await writeAtlasGist(fetch, s.token, s.gistId, local);
        if (id !== operation.current) return;
        storeSettings({ ...s, lastSyncedAt: local.updatedAt });
      } else if (decision === 'pull') {
        setData(remote);
        storeSettings({ ...s, lastSyncedAt: remote.updatedAt });
      } else if (decision === 'inSync') {
        storeSettings({ ...s, lastSyncedAt: local.updatedAt });
      } else {
        setSync({ state: 'conflict', remote });
        return;
      }
      setSync({ state: 'idle', at: nowIso() });
    } catch (e) {
      if (id !== operation.current) return;
      setSync({ state: 'error', message: e instanceof SyncError ? e.message : `Sync failed: ${(e as Error).message}` });
    }
  }, [storeSettings, gistExportOnly, setData, skipPersist]);

  // Schedule a Gist push after a change: to the browser's data, or with export-only, to anything
  // this browser can open (account Ventures included).
  const pushSource = gistExportOnly ? merged : null;
  useEffect(() => {
    if (skipPersist.current || !settingsRef.current) return;
    window.clearTimeout(pushTimer.current);
    pushTimer.current = window.setTimeout(() => void runSync(), PUSH_DELAY_MS);
    return () => window.clearTimeout(pushTimer.current);
  }, [data, pushSource, runSync, skipPersist]);

  // Two-way sync only: pull on open and when the tab regains focus.
  useEffect(() => {
    if (gistExportOnly) return;
    void runSync();
    const onFocus = () => document.visibilityState === 'visible' && void runSync();
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [runSync, gistExportOnly]);

  const connectSync = useCallback(async (token: string) => {
    const id = ++operation.current;
    setSync({ state: 'working', label: 'Checking token…' });
    try {
      await verifyToken(fetch, token);
      if (id !== operation.current) return;
      setSync({ state: 'working', label: 'Looking for your ifcancan Gist…' });
      const existing = await findAtlasGist(fetch, token);
      if (id !== operation.current) return;
      if (gistExportOnly) {
        // Export-only (D9): the Gist gets a copy and is never read. GitHub keeps its earlier revisions.
        const copy = mergedRef.current;
        if (existing) await writeAtlasGist(fetch, token, existing.id, copy);
        if (id !== operation.current) return;
        const gistId = existing ? existing.id : (await createAtlasGist(fetch, token, copy)).id;
        if (id !== operation.current) return;
        storeSettings({ token, gistId, lastSyncedAt: copy.updatedAt });
        setSync({ state: 'idle', at: nowIso() });
        return;
      }
      if (!existing) {
        const copy = dataRef.current;
        const created = await createAtlasGist(fetch, token, copy);
        if (id !== operation.current) return;
        storeSettings({ token, gistId: created.id, lastSyncedAt: copy.updatedAt });
        setSync({ state: 'idle', at: nowIso() });
        return;
      }
      const remote = await readAtlasGist(fetch, token, existing.id);
      if (id !== operation.current) return;
      const local = dataRef.current;
      // A brand-new device (no trips yet) simply adopts the Gist.
      if (local.trips.length === 0 || local.updatedAt === remote.updatedAt) {
        setData(remote);
        storeSettings({ token, gistId: existing.id, lastSyncedAt: remote.updatedAt });
        setSync({ state: 'idle', at: nowIso() });
      } else {
        storeSettings({ token, gistId: existing.id, lastSyncedAt: '' });
        setSync({ state: 'conflict', remote });
      }
    } catch (e) {
      if (id !== operation.current) return;
      setSync({ state: 'error', message: e instanceof SyncError ? e.message : (e as Error).message });
      throw e;
    }
  }, [storeSettings, gistExportOnly, setData]);
  const disconnectSync = useCallback(() => {
    window.clearTimeout(pushTimer.current);
    operation.current++;
    storeSettings(null);
    setSync({ state: 'off' });
  }, [storeSettings]);
  const resolveConflict = useCallback(async (keep: 'local' | 'remote') => {
    const s = settingsRef.current;
    const currentSync = syncRef.current;
    if (!s || currentSync.state !== 'conflict') return;
    const id = ++operation.current;
    const remote = currentSync.remote;
    setSync({ state: 'working', label: 'Resolving…' });
    try {
      if (keep === 'remote') {
        setData(remote);
        storeSettings({ ...s, lastSyncedAt: remote.updatedAt });
      } else {
        const original = dataRef.current;
        const local = { ...original, updatedAt: nowIso() };
        await writeAtlasGist(fetch, s.token, s.gistId, local);
        if (id !== operation.current) return;
        storeSettings({ ...s, lastSyncedAt: local.updatedAt });
        // Keep newer local edits queued for the next sync.
        setData(current => current === original ? local : current);
      }
      setSync({ state: 'idle', at: nowIso() });
    } catch (e) {
      if (id !== operation.current) return;
      setSync({ state: 'error', message: (e as Error).message });
    }
  }, [storeSettings, setData]);

  return { syncSettings, sync, runSync, disconnectSync, connectSync, resolveConflict };
}
