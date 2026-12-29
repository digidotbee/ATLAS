import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { reduceBoard, type BoardAction } from '../domain/board';
import { withBudgetTotal } from '../domain/budget';
import { nowIso } from '../domain/factory';
import type { Trip } from '../domain/types';
import { cloudConfig } from '../cloud/config';
import { repoFor, type CloudRepo } from '../cloud/repo';
import { useAccount } from './useAccount';
import { useGistSync } from './useGistSync';
import { useLocalData } from './useLocalData';
import { useVentureImports } from './useVentureImports';
import type { Store, StoreActions, StoreCloud, StoreSync, StoreVentures } from './storeTypes';

export type * from './storeTypes';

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

let defaultRepo: CloudRepo | null | undefined;
function getDefaultRepo(): CloudRepo | null {
  if (defaultRepo === undefined) defaultRepo = repoFor(cloudConfig);
  return defaultRepo;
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
  const {
    data, setData, loadError, saveError, skipPersist, mutate, addTrip,
    updateProfile, saveClimate, replaceAll, resetCorruptLocal,
  } = useLocalData();
  const {
    cloud, cloudUser, cloudUserRef, cloudTrips, loadCloud, launchCloud, updateCloud, deleteCloud, saveInvitation, saveCloudChange, cancelVenture, savePhoto, flushCloud,
    sendCode, verifyCode, signInWithGoogle, signOut, deletionSummary, sendDeletionCode, deleteAccount, dismissDeleted, saveAccountProfile, refreshCloud, dismissReplaced,
  } = useAccount(repo, invalidConfig, googleProp);
  const { merged, importable, importOfferDismissed, importLocal, dismissImportOffer } =
    useVentureImports({ repo, cloudUser, cloudUserRef, cloudTrips, data, mutate, loadCloud });
  const gistExportOnly = repo !== null;
  const { syncSettings, sync, runSync, disconnectSync, connectSync, resolveConflict } =
    useGistSync({ data, merged, setData, skipPersist, gistExportOnly });

  const launchTrip = useCallback(async (trip: Trip) => {
    if (!repo) {
      addTrip(trip);
      return;
    }
    await launchCloud(trip);
  }, [repo, addTrip, launchCloud]);
  const updateTrip = useCallback((id: string, fn: (t: Trip) => Trip) => {
    if (updateCloud(id, fn)) return;
    mutate((d) => ({
      ...d,
      trips: d.trips.map((t) => (t.id === id ? { ...withBudgetTotal(fn(t)), updatedAt: nowIso() } : t)),
    }));
  }, [mutate, updateCloud]);
  const saveChange = useCallback(async (trip: Trip, fn: (t: Trip) => Trip) => {
    if (await saveCloudChange(trip, fn)) return;
    updateTrip(trip.id, fn);
  }, [saveCloudChange, updateTrip]);
  const dispatchBoard = useCallback((id: string, action: BoardAction) => {
    updateTrip(id, trip => reduceBoard(trip, action));
  }, [updateTrip]);
  const deleteTrip = useCallback((id: string) => {
    if (deleteCloud(id)) return;
    mutate((d) => ({ ...d, trips: d.trips.filter((t) => t.id !== id) }));
  }, [mutate, deleteCloud]);

  const ventures = useMemo<StoreVentures>(() => ({ data: merged, localData: data, importable }), [merged, data, importable]);
  const cloudPart = useMemo<StoreCloud>(() => ({ cloud, crew: repo, photos: repo, importOfferDismissed }), [cloud, repo, importOfferDismissed]);
  const syncPart = useMemo<StoreSync>(
    () => ({ loadError, saveError, sync, syncSettings, gistExportOnly }),
    [loadError, saveError, sync, syncSettings, gistExportOnly],
  );
  const actions = useMemo<StoreActions>(() => ({
    importLocal,
    dismissImportOffer,
    addTrip,
    launchTrip,
    saveInvitation,
    saveChange,
    cancelVenture,
    savePhoto,
    savePending: flushCloud,
    sendCode,
    verifyCode,
    signInWithGoogle,
    signOut,
    deletionSummary,
    sendDeletionCode,
    deleteAccount,
    dismissDeleted,
    saveAccountProfile,
    refreshCloud,
    reloadVentures: loadCloud,
    dismissReplaced,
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
    saveInvitation,
    saveChange,
    cancelVenture,
    savePhoto,
    flushCloud,
    sendCode,
    verifyCode,
    signInWithGoogle,
    signOut,
    deletionSummary,
    sendDeletionCode,
    deleteAccount,
    dismissDeleted,
    saveAccountProfile,
    refreshCloud,
    loadCloud,
    dismissReplaced,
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
