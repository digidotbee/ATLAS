import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { reduceBoard, type BoardAction } from '../domain/board';
import { withBudgetTotal } from '../domain/budget';
import { emptyData, nowIso } from '../domain/factory';
import { cloudConfig } from '../cloud/config';
import type { CrewApi } from '../cloud/crew';
import { CloudError, repoFor, type AccountProfile, type AccountProfileInput, type CloudRepo, type CloudUser, type ImportResult } from '../cloud/repo';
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
  dismissImportOffer as storeImportDismissal,
  loadImportDismissals,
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
      /** This build offers **Continue with Google** (PRD v0.40). */
      google: boolean;
      /** Still checking for a saved sign-in in this browser. */
      checking: boolean;
      user: CloudUser | null;
      /**
       * The signed-in account's name and photo (M2): undefined while loading, null until the
       * sign-up step saves them.
       */
      account: AccountProfile | null | undefined;
      /** Loading the name and photo failed; the message says why. */
      accountError: string | null;
      loading: boolean;
      saving: boolean;
      error: string | null;
    };

/**
 * The store is published as four contexts, so a screen re-renders only when the part it reads
 * changes (refactor audit item 2). Typing in a Venture changes `StoreVentures` only; screens
 * that read just the account, the Gist sync or the actions don't re-render for it.
 */

/** The Ventures this browser can open. Changes with every edit. */
export interface StoreVentures {
  /** Every Venture this browser can open: the signed-in account's first, then browser-only ones. */
  data: AtlasData;
  /** Only what is saved in this browser (and the optional Gist). */
  localData: AtlasData;
  /** Ventures saved only in this browser that the signed-in Planner can import (M1 part 3). */
  importable: Trip[];
}

/** Sign-in, the account and the group link's functions. */
export interface StoreCloud {
  cloud: CloudStatus;
  /** The group link's database functions (M2 part 4), or null in browser-only builds. */
  crew: CrewApi | null;
  /** The signed-in Planner answered **Not now** to the import offer in this browser. */
  importOfferDismissed: boolean;
}

/** Saving in this browser and the optional Gist. */
export interface StoreSync {
  loadError: { error: string; raw: string } | null;
  saveError: string | null;
  sync: SyncStatus;
  syncSettings: SyncSettings | null;
  /**
   * D9: with account sign-in in this build, the Gist only receives a copy of what this browser
   * can open; it's never read back. Browser-only builds keep two-way Gist sync.
   */
  gistExportOnly: boolean;
}

/** Everything that changes the store. Stable for the provider's lifetime. */
export interface StoreActions {
  /**
   * Imports every importable Venture into the account, then removes from this browser only the
   * ones the account confirmed it holds. Rejects with a CloudError and changes nothing locally
   * when the import fails.
   */
  importLocal(): Promise<ImportResult>;
  dismissImportOffer(): void;
  addTrip(trip: Trip): void;
  /**
   * Launches a new Venture: into the signed-in account when this build has one, otherwise into
   * this browser. Rejects with a CloudError the Planner can read; retrying with the same Venture
   * ID returns the Venture already saved.
   */
  launchTrip(trip: Trip): Promise<void>;
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  /** Leaves for Google's sign-in; it returns to `redirectTo`, a full URL of this site. */
  signInWithGoogle(redirectTo: string): Promise<void>;
  signOut(): Promise<void>;
  /** Saves the signed-in account's name and photo (the sign-up step and Your account, M2). */
  saveAccountProfile(input: AccountProfileInput): Promise<void>;
  /** Loads the account's Ventures again, and retries any save that failed. */
  refreshCloud(): Promise<void>;
  updateTrip(id: string, fn: (t: Trip) => Trip): void;
  dispatchBoard(id: string, action: BoardAction): void;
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

/** The whole store, as `useStore` returns it. */
export type Store = StoreVentures & StoreCloud & StoreSync & StoreActions;

const VenturesCtx = createContext<StoreVentures | null>(null);
const CloudCtx = createContext<StoreCloud | null>(null);
const SyncCtx = createContext<StoreSync | null>(null);
const ActionsCtx = createContext<StoreActions | null>(null);

function need<T>(value: T | null): T {
  if (!value) throw new Error('useStore must be used inside <StoreProvider>');
  return value;
}

/** The Ventures. Re-renders on every edit. */
export function useVentures(): StoreVentures {
  return need(useContext(VenturesCtx));
}
/** Sign-in and the account. Doesn't re-render when a Venture is edited. */
export function useCloud(): StoreCloud {
  return need(useContext(CloudCtx));
}
/** Saving in this browser and the Gist. Doesn't re-render when a Venture is edited, except for a save error. */
export function useSync(): StoreSync {
  return need(useContext(SyncCtx));
}
/** The store's actions. Never re-renders a screen on its own. */
export function useStoreActions(): StoreActions {
  return need(useContext(ActionsCtx));
}

/**
 * The whole store. A screen using it re-renders for any change, so prefer the hooks above; this
 * stays for tests and for screens that really read every part.
 */
export function useStore(): Store {
  const ventures = useVentures();
  const cloud = useCloud();
  const sync = useSync();
  const actions = useStoreActions();
  return useMemo(() => ({ ...ventures, ...cloud, ...sync, ...actions }), [ventures, cloud, sync, actions]);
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

export function StoreProvider({
  children,
  repo: repoProp,
  google: googleProp,
}: {
  children: ReactNode;
  repo?: CloudRepo | null;
  /** Tests: offer **Continue with Google** without a build setting. */
  google?: boolean;
}) {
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
  const [account, setAccount] = useState<AccountProfile | null | undefined>(undefined);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [importDismissals, setImportDismissals] = useState<string[]>(() => loadImportDismissals());
  const gistExportOnly = repo !== null;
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
    if (gistExportOnly) {
      // D9: a copy for safekeeping. The account is the source of truth, so nothing is read back.
      setSync({ state: 'working', label: 'Copying to your Gist…' });
      try {
        const copy = mergedRef.current;
        await writeAtlasGist(fetch, s.token, s.gistId, copy);
        storeSettings({ ...s, lastSyncedAt: copy.updatedAt });
        setSync({ state: 'idle', at: nowIso() });
      } catch (e) {
        setSync({ state: 'error', message: e instanceof SyncError ? e.message : `Copy to your Gist failed: ${(e as Error).message}` });
      }
      return;
    }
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
  }, [storeSettings, gistExportOnly]);

  // Persist locally on every change.
  useEffect(() => {
    if (skipPersist.current) return; // never overwrite unreadable saved data before the user decides
    try {
      saveLocal(data);
      setSaveError(null);
    } catch (e) {
      setSaveError(`Couldn't save in this browser: ${(e as Error).message}. Export a backup from Settings now.`);
    }
  }, [data]);

  // Schedule a Gist push after a change: to the browser's data, or with export-only, to anything
  // this browser can open (account Ventures included).
  const pushSource = gistExportOnly ? cloudTrips : null;
  useEffect(() => {
    if (skipPersist.current || !settingsRef.current) return;
    window.clearTimeout(pushTimer.current);
    pushTimer.current = window.setTimeout(() => void runSync(), PUSH_DELAY_MS);
  }, [data, pushSource, runSync]);

  // Two-way sync only: pull on open and when the tab regains focus.
  useEffect(() => {
    if (gistExportOnly) return;
    void runSync();
    const onFocus = () => document.visibilityState === 'visible' && void runSync();
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [runSync, gistExportOnly]);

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

  const loadAccount = useCallback(async () => {
    if (!repo || !cloudUserRef.current) return;
    const forUser = cloudUserRef.current.id;
    setAccount(undefined);
    setAccountError(null);
    try {
      const profile = await repo.getAccountProfile();
      if (cloudUserRef.current?.id === forUser) setAccount(profile);
    } catch (e) {
      if (cloudUserRef.current?.id === forUser) setAccountError(errorText(e));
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
      setAccount(undefined);
      setAccountError(null);
      if (user) {
        void loadCloud();
        void loadAccount();
      }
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
  }, [repo, loadCloud, loadAccount]);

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
      await Promise.all([loadCloud(), loadAccount()]);
    }
  }, [repo, loadCloud, loadAccount]);

  const signInWithGoogle = useCallback(async (redirectTo: string) => {
    if (!repo) throw new CloudError('This version of ORIVOIR has no account sign-in.');
    await repo.signInWithGoogle(redirectTo);
  }, [repo]);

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
    setAccount(undefined);
    setAccountError(null);
  }, [repo, flushCloud]);

  const saveAccountProfile = useCallback(async (input: AccountProfileInput) => {
    if (!repo || !cloudUserRef.current) throw new CloudError('Sign in to save your name and photo.');
    const saved = await repo.saveAccountProfile(input);
    setAccount(saved);
    setAccountError(null);
  }, [repo]);

  const refreshCloud = useCallback(async () => {
    await flushCloud();
    if (dirtyIds.current.size === 0) await Promise.all([loadCloud(), loadAccount()]);
  }, [flushCloud, loadCloud, loadAccount]);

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
  const dispatchBoard = useCallback((id: string, action: BoardAction) => {
    updateTrip(id, trip => reduceBoard(trip, action));
  }, [updateTrip]);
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
      if (gistExportOnly) {
        // Export-only (D9): the Gist gets a copy and is never read. GitHub keeps its earlier revisions.
        const copy = mergedRef.current;
        if (existing) await writeAtlasGist(fetch, token, existing.id, copy);
        const gistId = existing ? existing.id : (await createAtlasGist(fetch, token, copy)).id;
        storeSettings({ token, gistId, lastSyncedAt: copy.updatedAt });
        setSync({ state: 'idle', at: nowIso() });
        return;
      }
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
  }, [storeSettings, gistExportOnly]);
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

  // A browser copy of a Venture the account already holds (from a restored backup) shows once.
  const merged = useMemo<AtlasData>(() => {
    if (cloudTrips.length === 0) return data;
    const inAccount = new Set(cloudTrips.map((t) => t.id));
    return { ...data, trips: [...cloudTrips, ...data.trips.filter((t) => !inAccount.has(t.id))] };
  }, [data, cloudTrips]);
  const mergedRef = useRef(merged);
  mergedRef.current = merged;

  const importable = useMemo<Trip[]>(() => {
    if (!repo || !cloudUser) return [];
    const inAccount = new Set(cloudTrips.map((t) => t.id));
    return data.trips.filter((t) => !inAccount.has(t.id));
  }, [repo, cloudUser, data, cloudTrips]);
  const importableRef = useRef(importable);
  importableRef.current = importable;

  const importLocal = useCallback(async (): Promise<ImportResult> => {
    if (!repo || !cloudUserRef.current) throw new CloudError('Sign in to import your Ventures.');
    const trips = importableRef.current;
    const result = await repo.importVentures(trips);
    // The browser copy goes only once the account confirmed it holds the Venture (plan 5.5).
    const confirmed = new Set(result.confirmedIds);
    if (confirmed.size > 0) mutate((d) => ({ ...d, trips: d.trips.filter((t) => !confirmed.has(t.id)) }));
    await loadCloud();
    return result;
  }, [repo, mutate, loadCloud]);

  const dismissImportOffer = useCallback(() => {
    const user = cloudUserRef.current;
    if (!user) return;
    storeImportDismissal(user.id);
    setImportDismissals(loadImportDismissals());
  }, []);
  const importOfferDismissed = cloudUser !== null && importDismissals.includes(cloudUser.id);
  const cloud = useMemo<CloudStatus>(() => {
    if (invalidConfig) return { mode: 'invalid', message: invalidConfig };
    if (!repo) return { mode: 'off' };
    return { mode: 'on', google: googleProp ?? (cloudConfig.state === 'on' && cloudConfig.google), checking: cloudChecking, user: cloudUser, account, accountError, loading: cloudLoading, saving: cloudSaving, error: cloudError };
  }, [invalidConfig, repo, googleProp, cloudChecking, cloudUser, account, accountError, cloudLoading, cloudSaving, cloudError]);

  const ventures = useMemo<StoreVentures>(() => ({ data: merged, localData: data, importable }), [merged, data, importable]);
  const cloudPart = useMemo<StoreCloud>(() => ({ cloud, crew: repo, importOfferDismissed }), [cloud, repo, importOfferDismissed]);
  const syncPart = useMemo<StoreSync>(
    () => ({ loadError, saveError, sync, syncSettings, gistExportOnly }),
    [loadError, saveError, sync, syncSettings, gistExportOnly],
  );
  const actions = useMemo<StoreActions>(() => ({
    importLocal,
    dismissImportOffer,
    addTrip,
    launchTrip,
    sendCode,
    verifyCode,
    signInWithGoogle,
    signOut,
    saveAccountProfile,
    refreshCloud,
    updateTrip,
    dispatchBoard,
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
    importLocal,
    dismissImportOffer,
    addTrip,
    launchTrip,
    sendCode,
    verifyCode,
    signInWithGoogle,
    signOut,
    saveAccountProfile,
    refreshCloud,
    updateTrip,
    dispatchBoard,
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

  return (
    <ActionsCtx.Provider value={actions}>
      <SyncCtx.Provider value={syncPart}>
        <CloudCtx.Provider value={cloudPart}>
          <VenturesCtx.Provider value={ventures}>{children}</VenturesCtx.Provider>
        </CloudCtx.Provider>
      </SyncCtx.Provider>
    </ActionsCtx.Provider>
  );
}
