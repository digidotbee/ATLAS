import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { CloudError, type CloudRepo, type CloudUser } from '../cloud/repo';
import { withBudgetTotal } from '../domain/budget';
import { withCancel } from '../domain/cancel';
import { nowIso } from '../domain/factory';
import type { StoreActions } from './storeTypes';
import type { Trip } from '../domain/types';

/** Cloud saves wait for a pause in typing. */
const CLOUD_SAVE_DELAY_MS = 800;

export function errorText(e: unknown): string {
  return e instanceof CloudError ? e.message : `Something went wrong talking to your account: ${(e as Error).message}`;
}

/** Named with each save until the account answers; more than this many lost answers in a row isn't expected. */
const MAX_UNCONFIRMED = 50;

/** A tab back in use asks for newer versions at most this often: returning to it can fire two events. */
const RELOAD_GAP_MS = 1000;

/** A Venture whose change here wasn't saved, because the account held a newer version or it was deleted. */
export interface ReplacedVenture {
  title: string;
  deleted: boolean;
}

/** Use server order, retaining any row that changed locally during the request. */
function mergeCloudTrips(current: Trip[], trips: Trip[], settled: ReadonlyMap<string, Trip>): Trip[] {
  const local = new Map(current.filter((t) => settled.get(t.id) !== t).map((t) => [t.id, t]));
  const merged = trips.map((t) => {
    const preferred = local.get(t.id);
    local.delete(t.id);
    return preferred ?? t;
  });
  // Keep local revisions missing from the response, including new launches.
  return [...local.values(), ...merged];
}

// Own all account Venture reads and writes here. A session change detaches outstanding
// work. Within a session, preserve local revisions until a fresh read can replace them.
export function useCloudVentures(repo: CloudRepo | null, cloudUserRef: RefObject<CloudUser | null>) {
  const [cloudTrips, setCloudTrips] = useState<Trip[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudSaving, setCloudSaving] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [replaced, setReplaced] = useState<ReplacedVenture | null>(null);
  const dismissReplaced = useCallback(() => setReplaced(null), []);
  const cloudTripsRef = useRef(cloudTrips);
  // Event handlers and promise completions can run before the next React render.
  const publish = useCallback((trips: Trip[]) => {
    cloudTripsRef.current = trips;
    setCloudTrips(trips);
  }, []);
  /** An ID may be in both sets when a second edit arrives during its save. */
  const dirtyIds = useRef(new Set<string>());
  const inFlightIds = useRef(new Set<string>());
  /**
   * The versions this tab has saved, by Venture: the last one confirmed, then any whose answer never
   * came. The account may hold any of them, and none is someone else's change.
   */
  const ownVersions = useRef(new Map<string, string[]>());
  const replacements = useRef(0);
  const activeFlush = useRef<Promise<void> | null>(null);
  const hasPendingWrites = useCallback(() => dirtyIds.current.size > 0 || inFlightIds.current.size > 0, []);
  const pendingDeletes = useRef(new Map<string, Promise<void>>());
  const cloudSaveTimer = useRef<number | undefined>(undefined);

  // Only the latest list for the current account may update Ventures, errors or loading.
  const listGeneration = useRef(0);
  const invalidateLists = useCallback(() => {
    listGeneration.current++;
    setCloudLoading(false);
  }, []);

  const lastLoad = useRef(0);
  const loadCloud = useCallback(async () => {
    if (!repo || !cloudUserRef.current) return;
    lastLoad.current = Date.now();
    const generation = ++listGeneration.current;
    setCloudLoading(true);
    // updateTrip creates a new object on every edit. Remember only settled revisions
    // so a slow list cannot roll back an edit, even if its save has since finished.
    const settled = new Map(cloudTripsRef.current
      .filter((t) => !dirtyIds.current.has(t.id) && !inFlightIds.current.has(t.id))
      .map((t) => [t.id, t]));
    try {
      const rows = await repo.listVentures();
      if (generation !== listGeneration.current) return;
      const trips = rows.filter((t) => !pendingDeletes.current.has(t.id));
      publish(mergeCloudTrips(cloudTripsRef.current, trips, settled));
      if (!hasPendingWrites()) setCloudError(null);
    } catch (e) {
      if (generation === listGeneration.current) setCloudError(errorText(e));
    } finally {
      if (generation === listGeneration.current) setCloudLoading(false);
    }
  }, [repo, cloudUserRef, hasPendingWrites, publish]);

  // Detach the old queue on an account change. A late response belongs only to that queue.
  const resetVentures = useCallback(() => {
    window.clearTimeout(cloudSaveTimer.current);
    pendingDeletes.current = new Map();
    dirtyIds.current = new Set();
    inFlightIds.current = new Set();
    ownVersions.current = new Map();
    setReplaced(null);
    activeFlush.current = null;
    setCloudSaving(false);
    invalidateLists();
    publish([]);
    setCloudError(null);
  }, [invalidateLists, publish]);

  // Autosave, pagehide, refresh and sign-out must all wait for the same drain.
  const flushCloud = useCallback((): Promise<void> => {
    window.clearTimeout(cloudSaveTimer.current);
    if (activeFlush.current) return activeFlush.current;
    const queued = dirtyIds.current;
    const saving = inFlightIds.current;
    if (!repo || !queued.size) return Promise.resolve();

    setCloudSaving(true);
    const drain = async () => {
      // Set iteration visits IDs requeued during an await, using their latest on-screen value.
      for (const id of queued) {
        if (queued !== dirtyIds.current) return;
        queued.delete(id);
        const trip = cloudTripsRef.current.find((t) => t.id === id);
        if (!trip) continue;
        saving.add(id);
        try {
          const own = ownVersions.current.get(id) ?? [];
          const savingAs = crypto.randomUUID();
          const version = trip.revision ? { madeFrom: [trip.revision, ...own], savingAs } : undefined;
          if (version) ownVersions.current.set(id, [...own, savingAs].slice(-MAX_UNCONFIRMED));
          const result = await repo.saveVenture(trip, version);
          if (queued !== dirtyIds.current) return;
          if (result.outcome === 'saved') {
            if (version) ownVersions.current.set(id, [savingAs]);
          } else {
            // Edits made while this save was on its way started from the same older version, so they go too.
            queued.delete(id);
            ownVersions.current.delete(id);
            if (!cloudTripsRef.current.some((t) => t.id === id)) continue;
            replacements.current++;
            invalidateLists(); // A list asked for before this may be older.
            publish(result.outcome === 'gone'
              ? cloudTripsRef.current.filter((t) => t.id !== id)
              : cloudTripsRef.current.map((t) => (t.id === id ? result.trip : t)));
            setReplaced({ title: result.outcome === 'gone' ? trip.name : result.trip.name, deleted: result.outcome === 'gone' });
          }
        } catch (e) {
          if (queued !== dirtyIds.current) return;
          if (!cloudTripsRef.current.some((t) => t.id === id)) continue;
          queued.add(id);
          setCloudError(`${errorText(e)} Your change is still on this screen.`);
          return; // Retry on the next edit or Try again, never in a tight loop.
        } finally {
          saving.delete(id);
        }
      }
      if (queued === dirtyIds.current) setCloudError(null);
    };
    activeFlush.current = drain().finally(() => {
      if (queued !== dirtyIds.current) return;
      activeFlush.current = null;
      setCloudSaving(false);
    });
    return activeFlush.current;
  }, [repo, publish, invalidateLists]);

  const scheduleCloudSave = useCallback((id: string) => {
    dirtyIds.current.add(id);
    window.clearTimeout(cloudSaveTimer.current);
    cloudSaveTimer.current = window.setTimeout(() => void flushCloud(), CLOUD_SAVE_DELAY_MS);
  }, [flushCloud]);

  // Pick up changes from the Planner's other devices when this tab comes back.
  useEffect(() => {
    if (!repo) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !hasPendingWrites() && Date.now() - lastLoad.current >= RELOAD_GAP_MS) void loadCloud();
    };
    document.addEventListener('visibilitychange', onVisible);
    // Two windows side by side are both visible; the one just clicked takes the other's changes.
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [repo, loadCloud, hasPendingWrites]);

  // Save pending changes before the page closes. Phones often close a hidden tab without a pagehide,
  // so leaving the tab saves too.
  useEffect(() => {
    const onHide = () => void flushCloud();
    const onHidden = () => { if (document.visibilityState === 'hidden') onHide(); };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', onHide);
    };
  }, [flushCloud]);

  const prepareSignOut = useCallback(async () => {
    const queued = dirtyIds.current;
    const replacedBefore = replacements.current;
    // A failed optimistic delete can restore an edit that still needs saving.
    do {
      if (pendingDeletes.current.size) await Promise.all(pendingDeletes.current.values());
      if (queued !== dirtyIds.current) return false;
      await flushCloud();
      if (queued !== dirtyIds.current) return false;
      if (hasPendingWrites()) {
        throw new CloudError('Some changes haven’t saved to your account yet. Try again when you’re back online, or they’ll be lost.');
      }
    } while (pendingDeletes.current.size);
    // Signing out now would hide that the last change wasn't saved.
    if (replacements.current !== replacedBefore) throw new CloudError('Your last change wasn’t saved. Review it, then sign out again.');
    return true;
  }, [flushCloud, hasPendingWrites]);

  const launchCloud = useCallback(async (trip: Trip) => {
    if (!repo || !cloudUserRef.current) throw new CloudError('Sign in to launch this Venture.');
    const session = dirtyIds.current;
    const saved = await repo.launchVenture(withBudgetTotal(trip));
    if (session !== dirtyIds.current) throw new CloudError('The signed-in account changed. Check your Ventures before trying again.');
    publish([saved, ...cloudTripsRef.current.filter((t) => t.id !== saved.id)]);
  }, [repo, cloudUserRef, publish]);

  const updateCloud = useCallback((id: string, fn: (t: Trip) => Trip) => {
    if (!cloudTripsRef.current.some((t) => t.id === id)) return false;
    publish(cloudTripsRef.current.map((t) => t.id === id
      ? { ...withBudgetTotal(fn(t)), updatedAt: nowIso() }
      : t));
    scheduleCloudSave(id);
    return true;
  }, [publish, scheduleCloudSave]);

  // Save one change now and resolve only once the account holds it, through the same queue as
  // any pending edit. A change made meanwhile, or a session change, rejects instead.
  // With `undo`, a failed save puts the Venture back as it was before `fn`, still queued, so the
  // next save sends that and the screen shows what the account most likely holds.
  const saveNow = useCallback(async (trip: Trip, fn: (t: Trip) => Trip, messages: { changed: string; unsaved: string }, undo = false) => {
    const session = dirtyIds.current;
    const current = () => cloudTripsRef.current.find(t => t.id === trip.id);
    if (current() !== trip) throw new CloudError(messages.changed);
    updateCloud(trip.id, fn);
    const submitted = current();
    await flushCloud();
    if (session !== dirtyIds.current || current() !== submitted) throw new CloudError(messages.changed);
    if (session.has(trip.id) || inFlightIds.current.has(trip.id)) {
      if (undo && !inFlightIds.current.has(trip.id)) publish(cloudTripsRef.current.map(t => t.id === trip.id ? trip : t));
      throw new CloudError(messages.unsaved);
    }
  }, [updateCloud, flushCloud, publish]);

  // The share sheet may cause a message preview to be fetched immediately. Save the
  // displayed revision first, through the same queue as any pending capacity edit.
  const saveInvitation = useCallback<StoreActions['saveInvitation']>(async (trip, settings) => {
    const changed = 'This Venture changed. Review the invitation and try again.';
    if (!trip.groupToken) throw new CloudError(changed);
    await saveNow(trip, t => ({ ...t, ...settings }), { changed, unsaved: 'Your invitation hasn’t saved. Please try again.' });
  }, [saveNow]);

  /**
   * A change that must be saved before the screen moves on (Change the date): a failed save leaves
   * the Venture as it was (D7). False when the Venture isn't in the account.
   */
  const saveCloudChange = useCallback(async (trip: Trip, fn: (t: Trip) => Trip): Promise<boolean> => {
    if (!cloudTripsRef.current.some(t => t.id === trip.id)) return false;
    await saveNow(trip, fn, {
      changed: 'This Venture changed. Review it and try again.',
      unsaved: 'Your change didn’t save. Check your connection and try again.',
    }, true);
    return true;
  }, [saveNow]);

  /** The card's photo (CREW-07): upload, save on the Venture, then delete the files it replaced. */
  const savePhoto = useCallback<StoreActions['savePhoto']>(async (id, photo) => {
    if (!repo) throw new CloudError('Log in to add a photo.');
    const session = dirtyIds.current;
    const path = photo ? await repo.uploadPhoto(id, photo) : undefined;
    const trip = cloudTripsRef.current.find((t) => t.id === id);
    if (!trip || session !== dirtyIds.current) throw new CloudError('This Venture changed. Review it and try again.');
    await saveCloudChange(trip, (t) => ({ ...t, photoPath: path, photoPosition: photo ? photo.position : undefined }));
    // Nothing shows the old files now. If this fails, the next photo change or deleting the Venture clears them.
    const clear = () => repo.clearPhotos(id, path ?? null);
    void clear().catch(clear).catch(() => undefined);
  }, [repo, saveCloudChange]);

  /**
   * **Cancel Venture** (CREW-13). Nothing on screen changes until the account holds it, so a failed save
   * leaves the Venture live. A repeat after a lost answer finds it cancelled, which is what was asked for.
   */
  const cancelVenture = useCallback<StoreActions['cancelVenture']>(async (id) => {
    if (!repo) throw new CloudError('Log in to cancel this Venture.');
    const session = dirtyIds.current;
    const find = () => cloudTripsRef.current.find((t) => t.id === id);
    await flushCloud();
    const trip = find();
    if (!trip || session !== dirtyIds.current) throw new CloudError('This Venture changed. Review it and try again.');
    if (session.has(id)) throw new CloudError('Your last change hasn’t saved yet. Check your connection and try again.');
    if (trip.cancelledAt) return;
    const own = ownVersions.current.get(id) ?? [];
    const savingAs = crypto.randomUUID();
    ownVersions.current.set(id, [...own, savingAs].slice(-MAX_UNCONFIRMED));
    const result = await repo.saveVenture(withCancel(trip), trip.revision ? { madeFrom: [trip.revision, ...own], savingAs } : undefined);
    if (session !== dirtyIds.current) return;
    invalidateLists(); // A list asked for before this may be older.
    session.delete(id);
    ownVersions.current.delete(id);
    if (result.outcome === 'gone') publish(cloudTripsRef.current.filter((t) => t.id !== id));
    else publish(cloudTripsRef.current.map((t) => (t.id === id ? result.trip : t)));
    if (result.outcome === 'gone' || !result.trip.cancelledAt) throw new CloudError('This Venture changed. Review it and try again.');
  }, [repo, flushCloud, publish, invalidateLists]);

  const deleteCloud = useCallback((id: string) => {
    const pending = pendingDeletes.current;
    if (pending.has(id)) return true;
    const before = cloudTripsRef.current;
    const index = before.findIndex((t) => t.id === id);
    if (repo && index >= 0) {
      const snapshot = before[index];
      const unsaved = dirtyIds.current.delete(id) || inFlightIds.current.has(id);
      publish(before.filter((t) => t.id !== id));

      const settle = () => {
        pending.delete(id);
        if (pending === pendingDeletes.current) invalidateLists();
      };
      const removal = repo.deleteVenture(id).then(settle, (e) => {
        settle(); // Discard old reads before restoring the snapshot.
        if (pending !== pendingDeletes.current) return;
        // Roll back just this Venture. Reloading would discard unsaved edits and
        // could replace unrelated changes made while the delete was pending.
        const restore = (current: Trip[]) => [
          ...current.slice(0, index), snapshot, ...current.slice(index),
        ];
        publish(restore(cloudTripsRef.current));
        if (unsaved) scheduleCloudSave(id);
        setCloudError(errorText(e));
      });
      pending.set(id, removal);
      return true;
    }
    return false;
  }, [repo, scheduleCloudSave, invalidateLists, publish]);

  return {
    cloudTrips, cloudLoading, cloudSaving, cloudError, setCloudError, replaced, dismissReplaced,
    resetVentures, loadCloud, flushCloud, hasPendingWrites, prepareSignOut,
    launchCloud, updateCloud, deleteCloud, saveInvitation, saveCloudChange, cancelVenture, savePhoto,
  };
}
