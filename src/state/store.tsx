import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { withBudgetTotal } from '../domain/budget';
import { emptyData, nowIso } from '../domain/factory';
import { cloudConfig } from '../cloud/config';
import { CloudError, repoFor, type CloudRepo, type CloudUser } from '../cloud/repo';
import type { AtlasData, ClimateMonth, FamilyProfile, Trip } from '../domain/types';
import {
  createAtlasGist,
  decideSync,
  findAtlasGist,
  readAtlasGist,
  SyncError,
  verifyToken,
  writeAtlasGist,
} from '../storage/gist';
import {
  clearLocal,
  loadLocal,
  loadSyncSettings,
  saveLocal,
  saveSyncSettings,
  type SyncSettings,
} from '../storage/local';

export type SyncStatus =
  | { state: 'off' }
  | { state: 'idle'; at: string }
  | { state: 'working'; label: string }
  | { state: 'error'; message: string }
  | { state: 'conflict'; remote: AtlasData };

/**
 * Sign-in and the signed-in Planner's Ventures (M1 part 2).
 * `off`: this build has no Supabase project, so everything stays in the browser as before.
 * `invalid`: the build's Supabase settings are wrong; the message says which.
 */
export type CloudStatus =
  | { mode: 'off' }
  | { mode: 'invalid'; message: string }
  | {
      mode: 'on';
      /** Still checking for a saved sign-in in this browser. */
      checking: boolean;
      user: CloudUser | null;
      loading: boolean;
      saving: boolean;
      error: string | null;
    };

interface Store {
  /** Every Venture this browser can open: the signed-in account's first, then browser-only ones. */
  data: AtlasData;
  /** Only what is saved in this browser (and the optional Gist). */
  localData: AtlasData;
  cloud: CloudStatus;
  loadError: { error: string; raw: string } | null;
  saveError: string | null;
  sync: SyncStatus;
  syncSettings: SyncSettings | null;
  addTrip(trip: Trip): void;
  /**
   * Launches a new Venture: into the signed-in account when this build has one, otherwise into
   * this browser. Rejects with a CloudError the Planner can read; retrying with the same Venture
   * ID returns the Venture already saved.
   */
  launchTrip(trip: Trip): Promise<void>;
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
  /** Loads the account's Ventures again, and retries any save that failed. */
  refreshCloud(): Promise<void>;
  updateTrip(id: string, fn: (t: Trip) => Trip): void;
  deleteTrip(id: string): void;
  updateProfile(fn: (p: FamilyProfile) => FamilyProfile): void;
  saveClimate(destination: string, climate: Record<string, ClimateMonth>): void;
  replaceAll(data: AtlasData): void;
  resetCorruptLocal(): void;
  connectSync(token: string): Promise<void>;
  disconnectSync(): void;
  syncNow(): Promise<void>;
  resolveConflict(keep: 'local' | 'remote'): Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
}

const PUSH_DELAY_MS = 2500;
/** Cloud saves wait for a pause in typing. */
const CLOUD_SAVE_DELAY_MS = 800;

let defaultRepo: CloudRepo | null | undefined;
function getDefaultRepo(): CloudRepo | null {
  if (defaultRepo === undefined) defaultRepo = repoFor(cloudConfig);
  return defaultRepo;
}

function errorText(e: unknown): string {
  return e instanceof CloudError ? e.message : `Something went wrong talking to your account: ${(e as Error).message}`;
}

export function StoreProvider({ children, repo: repoProp }: { children: ReactNode; repo?: CloudRepo | null }) {
  const repo = useMemo(() => (repoProp === undefined ? getDefaultRepo() : repoProp), [repoProp]);
  const invalidConfig = repoProp === undefined && cloudConfig.state === 'invalid' ? cloudConfig.message : null;
  const initial = useMemo(() => loadLocal(), []);
  const [data, setData] = useState<AtlasData>(initial.ok ? initial.data : emptyData());
  const [loadError, setLoadError] = useState(initial.ok ? null : { error: initial.error, raw: initial.raw });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [cloudChecking, setCloudChecking] = useState(repo !== null);
  const [cloudTrips, setCloudTrips] = useState<Trip[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudSaving, setCloudSaving] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const cloudTripsRef = useRef(cloudTrips);
  cloudTripsRef.current = cloudTrips;
  const cloudUserRef = useRef(cloudUser);
  cloudUserRef.current = cloudUser;
  /** Cloud Ventures changed here and not saved yet. */
  const dirtyIds = useRef(new Set<string>());
  const cloudSaveTimer = useRef<number | undefined>(undefined);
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
  const skipPersist = useRef(!initial.ok);

  const storeSettings = useCallback((s: SyncSettings | null) => {
    saveSyncSettings(s);
    settingsRef.current = s;
    setSyncSettings(s);
  }, []);

  /** Full three-way sync with the Gist. Never overwrites a newer remote silently. */
  const runSync = useCallback(async () => {
    const s = settingsRef.current;
    if (!s || skipPersist.current) return;
    setSync({ state: 'working', label: 'Syncing…' });
    try {
      const remote = await readAtlasGist(fetch, s.token, s.gistId);
      const local = dataRef.current;
      const decision = decideSync(local.updatedAt, remote.updatedAt, s.lastSyncedAt);
      if (decision === 'push') {
        await writeAtlasGist(fetch, s.token, s.gistId, local);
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
      setSync({ state: 'error', message: e instanceof SyncError ? e.message : `Sync failed: ${(e as Error).message}` });
    }
  }, [storeSettings]);

  // Persist locally on every change, then schedule a Gist push.
  useEffect(() => {
    if (skipPersist.current) return; // never overwrite unreadable saved data before the user decides
    try {
      saveLocal(data);
      setSaveError(null);
    } catch (e) {
      setSaveError(`Couldn't save in this browser: ${(e as Error).message}. Export a backup from Settings now.`);
    }
    if (settingsRef.current) {
      window.clearTimeout(pushTimer.current);
      pushTimer.current = window.setTimeout(() => void runSync(), PUSH_DELAY_MS);
    }
  }, [data, runSync]);

  // Pull on open and when the tab regains focus.
  useEffect(() => {
    void runSync();
    const onFocus = () => document.visibilityState === 'visible' && void runSync();
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [runSync]);

  // ---- Account and cloud Ventures (M1 part 2) ----

  const loadCloud = useCallback(async () => {
    if (!repo || !cloudUserRef.current) return;
    setCloudLoading(true);
    try {
      const trips = await repo.listVentures();
      // Edits made while loading win over the copy that was just read.
      setCloudTrips((current) => {
        const dirty = new Map(current.filter((t) => dirtyIds.current.has(t.id)).map((t) => [t.id, t]));
        return trips.map((t) => dirty.get(t.id) ?? t);
      });
      setCloudError(null);
    } catch (e) {
      setCloudError(errorText(e));
    } finally {
      setCloudLoading(false);
    }
  }, [repo]);

  const flushCloud = useCallback(async () => {
    if (!repo) return;
    window.clearTimeout(cloudSaveTimer.current);
    const ids = [...dirtyIds.current];
    if (ids.length === 0) return;
    setCloudSaving(true);
    try {
      for (const id of ids) {
        const trip = cloudTripsRef.current.find((t) => t.id === id);
        dirtyIds.current.delete(id);
        if (!trip) continue;
        try {
          await repo.saveVenture(trip);
        } catch (e) {
          dirtyIds.current.add(id); // kept on screen and retried by the next edit or Try again
          throw e;
        }
      }
      setCloudError(null);
    } catch (e) {
      setCloudError(`${errorText(e)} Your change is still on this screen.`);
    } finally {
      setCloudSaving(false);
    }
  }, [repo]);

  const scheduleCloudSave = useCallback((id: string) => {
    dirtyIds.current.add(id);
    window.clearTimeout(cloudSaveTimer.current);
    cloudSaveTimer.current = window.setTimeout(() => void flushCloud(), CLOUD_SAVE_DELAY_MS);
  }, [flushCloud]);

  // Restore a saved sign-in, and follow sign-ins and sign-outs (other tabs included).
  useEffect(() => {
    if (!repo) return;
    let live = true;
    const apply = (user: CloudUser | null) => {
      if (!live) return;
      if (user?.id === cloudUserRef.current?.id) return;
      cloudUserRef.current = user;
      setCloudUser(user);
      dirtyIds.current.clear();
      setCloudTrips([]);
      setCloudError(null);
      if (user) void loadCloud();
    };
    repo
      .currentUser()
      .then(apply, (e) => live && setCloudError(errorText(e)))
      .finally(() => live && setCloudChecking(false));
    const unsubscribe = repo.onUserChange(apply);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [repo, loadCloud]);

  // Pick up changes from the Planner's other devices when this tab comes back.
  useEffect(() => {
    if (!repo) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible' && dirtyIds.current.size === 0) void loadCloud();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [repo, loadCloud]);

  // Save pending changes before the page closes.
  useEffect(() => {
    const onHide = () => void flushCloud();
    window.addEventListener('pagehide', onHide);
    return () => window.removeEventListener('pagehide', onHide);
  }, [flushCloud]);

  const sendCode = useCallback(async (email: string) => {
    if (!repo) throw new CloudError('This version of ORIVOIR has no account sign-in.');
    await repo.sendCode(email);
  }, [repo]);

  const verifyCode = useCallback(async (email: string, code: string) => {
    if (!repo) throw new CloudError('This version of ORIVOIR has no account sign-in.');
    const user = await repo.verifyCode(email, code);
    if (user.id !== cloudUserRef.current?.id) {
      cloudUserRef.current = user;
      setCloudUser(user);
      dirtyIds.current.clear();
      setCloudTrips([]);
      await loadCloud();
    }
  }, [repo, loadCloud]);

  const signOut = useCallback(async () => {
    if (!repo) return;
    await flushCloud();
    if (dirtyIds.current.size > 0) {
      throw new CloudError('Some changes haven’t saved to your account yet. Try again when you’re back online, or they’ll be lost.');
    }
    await repo.signOut();
    cloudUserRef.current = null;
    setCloudUser(null);
    setCloudTrips([]);
    setCloudError(null);
  }, [repo, flushCloud]);

  const refreshCloud = useCallback(async () => {
    await flushCloud();
    if (dirtyIds.current.size === 0) await loadCloud();
  }, [flushCloud, loadCloud]);

  const mutate = useCallback((fn: (d: AtlasData) => AtlasData) => {
    setData((d) => ({ ...fn(d), updatedAt: nowIso() }));
  }, []);

  const addTrip = useCallback((trip: Trip) => {
    mutate((d) => ({ ...d, trips: [withBudgetTotal(trip), ...d.trips] }));
  }, [mutate]);
  const launchTrip = useCallback(async (trip: Trip) => {
    if (!repo) {
      addTrip(trip);
      return;
    }
    if (!cloudUserRef.current) throw new CloudError('Sign in to launch this Venture.');
    const saved = await repo.launchVenture(withBudgetTotal(trip));
    setCloudTrips((current) => [saved, ...current.filter((t) => t.id !== saved.id)]);
  }, [repo, addTrip]);
  const updateTrip = useCallback((id: string, fn: (t: Trip) => Trip) => {
    if (cloudTripsRef.current.some((t) => t.id === id)) {
      const next = cloudTripsRef.current.map((t) => (t.id === id ? { ...withBudgetTotal(fn(t)), updatedAt: nowIso() } : t));
      cloudTripsRef.current = next; // several updates in one event each see the last
      setCloudTrips(next);
      scheduleCloudSave(id);
      return;
    }
    mutate((d) => ({
      ...d,
      trips: d.trips.map((t) => (t.id === id ? { ...withBudgetTotal(fn(t)), updatedAt: nowIso() } : t)),
    }));
  }, [mutate, scheduleCloudSave]);
  const deleteTrip = useCallback((id: string) => {
    if (repo && cloudTripsRef.current.some((t) => t.id === id)) {
      dirtyIds.current.delete(id);
      setCloudTrips((current) => current.filter((t) => t.id !== id));
      repo.deleteVenture(id).catch((e) => {
        setCloudError(errorText(e));
        void loadCloud(); // show it again: it's still in the account
      });
      return;
    }
    mutate((d) => ({ ...d, trips: d.trips.filter((t) => t.id !== id) }));
  }, [mutate, repo, loadCloud]);
  const updateProfile = useCallback((fn: (p: FamilyProfile) => FamilyProfile) => {
    mutate((d) => ({ ...d, profile: fn(d.profile) }));
  }, [mutate]);
  const saveClimate = useCallback((destination: string, climate: Record<string, ClimateMonth>) => {
    mutate((d) => {
      const key = destination.trim().toLowerCase();
      return { ...d, climateCache: { ...(d.climateCache ?? {}), [key]: { ...(d.climateCache?.[key] ?? {}), ...climate } } };
    });
  }, [mutate]);
  const replaceAll = useCallback((next: AtlasData) => {
    skipPersist.current = false;
    setLoadError(null);
    mutate(() => next);
  }, [mutate]);
  const resetCorruptLocal = useCallback(() => {
    clearLocal();
    skipPersist.current = false;
    setLoadError(null);
    setData(emptyData());
  }, []);
  const connectSync = useCallback(async (token: string) => {
    setSync({ state: 'working', label: 'Checking token…' });
    try {
      await verifyToken(fetch, token);
      setSync({ state: 'working', label: 'Looking for your ORIVOIR Gist…' });
      const existing = await findAtlasGist(fetch, token);
      if (!existing) {
        const created = await createAtlasGist(fetch, token, dataRef.current);
        storeSettings({ token, gistId: created.id, lastSyncedAt: dataRef.current.updatedAt });
        setSync({ state: 'idle', at: nowIso() });
        return;
      }
      const remote = await readAtlasGist(fetch, token, existing.id);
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
      setSync({ state: 'error', message: e instanceof SyncError ? e.message : (e as Error).message });
      throw e;
    }
  }, [storeSettings]);
  const disconnectSync = useCallback(() => {
    window.clearTimeout(pushTimer.current);
    storeSettings(null);
    setSync({ state: 'off' });
  }, [storeSettings]);
  const resolveConflict = useCallback(async (keep: 'local' | 'remote') => {
    const s = settingsRef.current;
    const currentSync = syncRef.current;
    if (!s || currentSync.state !== 'conflict') return;
    const remote = currentSync.remote;
    setSync({ state: 'working', label: 'Resolving…' });
    try {
      if (keep === 'remote') {
        setData(remote);
        storeSettings({ ...s, lastSyncedAt: remote.updatedAt });
      } else {
        const local = { ...dataRef.current, updatedAt: nowIso() };
        await writeAtlasGist(fetch, s.token, s.gistId, local);
        storeSettings({ ...s, lastSyncedAt: local.updatedAt });
        setData(local);
      }
      setSync({ state: 'idle', at: nowIso() });
    } catch (e) {
      setSync({ state: 'error', message: (e as Error).message });
    }
  }, [storeSettings]);

  const merged = useMemo<AtlasData>(
    () => (cloudTrips.length === 0 ? data : { ...data, trips: [...cloudTrips, ...data.trips] }),
    [data, cloudTrips],
  );
  const cloud = useMemo<CloudStatus>(() => {
    if (invalidConfig) return { mode: 'invalid', message: invalidConfig };
    if (!repo) return { mode: 'off' };
    return { mode: 'on', checking: cloudChecking, user: cloudUser, loading: cloudLoading, saving: cloudSaving, error: cloudError };
  }, [invalidConfig, repo, cloudChecking, cloudUser, cloudLoading, cloudSaving, cloudError]);

  const store = useMemo<Store>(() => ({
    data: merged,
    localData: data,
    cloud,
    loadError,
    saveError,
    sync,
    syncSettings,
    addTrip,
    launchTrip,
    sendCode,
    verifyCode,
    signOut,
    refreshCloud,
    updateTrip,
    deleteTrip,
    updateProfile,
    saveClimate,
    replaceAll,
    resetCorruptLocal,
    connectSync,
    disconnectSync,
    syncNow: runSync,
    resolveConflict,
  }), [
    merged,
    data,
    cloud,
    loadError,
    saveError,
    sync,
    syncSettings,
    addTrip,
    launchTrip,
    sendCode,
    verifyCode,
    signOut,
    refreshCloud,
    updateTrip,
    deleteTrip,
    updateProfile,
    saveClimate,
    replaceAll,
    resetCorruptLocal,
    connectSync,
    disconnectSync,
    runSync,
    resolveConflict,
  ]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
