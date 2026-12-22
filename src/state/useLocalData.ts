import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emptyData, nowIso } from '../domain/factory';
import type { AtlasData, ClimateMonth, FamilyProfile, Trip } from '../domain/types';
import { withBudgetTotal } from '../domain/budget';
import { clearLocal, loadLocal, saveLocal } from '../storage/local';

/** Keep unreadable backups intact until the planner explicitly restores or resets them. */
export function useLocalData() {
  const initial = useMemo(() => loadLocal(), []);
  const [data, setData] = useState<AtlasData>(initial.ok ? initial.data : emptyData());
  const [loadError, setLoadError] = useState(initial.ok ? null : { error: initial.error, raw: initial.raw });
  const [saveError, setSaveError] = useState<string | null>(null);
  const skipPersist = useRef(!initial.ok);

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

  const mutate = useCallback((fn: (d: AtlasData) => AtlasData) => {
    setData((d) => ({ ...fn(d), updatedAt: nowIso() }));
  }, []);

  const addTrip = useCallback((trip: Trip) => {
    mutate((d) => ({ ...d, trips: [withBudgetTotal(trip), ...d.trips] }));
  }, [mutate]);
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

  return {
    data, setData, loadError, saveError, skipPersist, mutate, addTrip,
    updateProfile, saveClimate, replaceAll, resetCorruptLocal,
  };
}
