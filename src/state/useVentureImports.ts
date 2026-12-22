import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import { CloudError, type CloudRepo, type CloudUser, type ImportResult } from '../cloud/repo';
import type { AtlasData, Trip } from '../domain/types';
import { dismissImportOffer as storeImportDismissal, loadImportDismissals } from '../storage/local';

interface Sources {
  repo: CloudRepo | null;
  cloudUserRef: RefObject<CloudUser | null>;
  cloudTrips: Trip[];
  data: AtlasData;
  mutate: (change: (data: AtlasData) => AtlasData) => void;
  loadCloud: () => Promise<void>;
}

export function useVentureImports({ repo, cloudUserRef, cloudTrips, data, mutate, loadCloud }: Sources) {
  const cloudUser = cloudUserRef.current;
  const [importDismissals, setImportDismissals] = useState<string[]>(() => loadImportDismissals());
  // Use one membership check for the display list and the import offer.
  const localOnly = useMemo(() => {
    const inAccount = new Set(cloudTrips.map((t) => t.id));
    return data.trips.filter((t) => !inAccount.has(t.id));
  }, [cloudTrips, data.trips]);
  const merged = useMemo(() => cloudTrips.length
    ? { ...data, trips: [...cloudTrips, ...localOnly] }
    : data, [data, cloudTrips, localOnly]);
  const importable = useMemo(() => repo && cloudUser ? localOnly : [], [repo, cloudUser, localOnly]);
  const importableRef = useRef(importable);
  importableRef.current = importable;

  const importLocal = useCallback(async (): Promise<ImportResult> => {
    if (!repo || !cloudUserRef.current) throw new CloudError('Sign in to import your Ventures.');
    const trips = importableRef.current;
    const owner = cloudUserRef.current;
    const result = await repo.importVentures(trips);
    if (owner !== cloudUserRef.current) throw new CloudError('Account changed. Check your Ventures before retrying the import.');
    // The browser copy goes only once the account confirmed it holds the Venture (plan 5.5).
    const confirmed = new Set(result.confirmedIds);
    if (confirmed.size > 0) mutate((d) => ({ ...d, trips: d.trips.filter((t) => !confirmed.has(t.id)) }));
    await loadCloud();
    return result;
  }, [repo, mutate, loadCloud, cloudUserRef]);

  const dismissImportOffer = useCallback(() => {
    const user = cloudUserRef.current;
    if (!user) return;
    storeImportDismissal(user.id);
    setImportDismissals(loadImportDismissals());
  }, [cloudUserRef]);
  const importOfferDismissed = cloudUser !== null && importDismissals.includes(cloudUser.id);

  return { merged, importable, importOfferDismissed, importLocal, dismissImportOffer };
}
