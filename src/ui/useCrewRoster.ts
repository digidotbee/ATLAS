import { useCallback, useEffect, useState } from 'react';
import type { CrewMember } from '../cloud/crew';
import type { Trip } from '../domain/types';
import { useStore } from '../state/store';

/**
 * The Planner's Crew list for a Venture in their account (CREW-05, CREW-09). Loads on open and
 * again whenever the tab comes back into view, so new answers appear without a reload.
 * `members` is null while loading, or when the Venture isn't in an account.
 */
export function useCrewRoster(trip: Trip) {
  const { crew } = useStore();
  const inAccount = !!crew && !!trip.groupToken;
  const [members, setMembers] = useState<CrewMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    if (!crew || !trip.groupToken) return;
    try {
      setMembers(await crew.crewRoster(trip.id));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [crew, trip.id, trip.groupToken]);
  useEffect(() => {
    void reload();
    const onShow = () => { if (document.visibilityState === 'visible') void reload(); };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [reload]);
  const remove = async (id: string) => {
    if (!crew) return;
    try {
      await crew.removeFromCrew(id);
      setMembers((list) => list?.filter((m) => m.id !== id) ?? null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return { inAccount, members, error, reload, remove };
}

/** Spots filled on each of the Planner's Ventures, for the Venture cards; empty when signed out. */
export function useCrewCounts(): Record<string, number> {
  const { crew, cloud } = useStore();
  const signedIn = cloud.mode === 'on' && cloud.user !== null;
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!crew || !signedIn) return;
    let live = true;
    crew.crewCounts().then((c) => { if (live) setCounts(c); }, () => { /* cards just omit the count */ });
    return () => { live = false; };
  }, [crew, signedIn]);
  return counts;
}
