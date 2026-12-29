import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CrewIdea, CrewMember, CrewSpotRequests } from '../cloud/crew';
import { allSpotsFilled, partyOf } from '../domain/crewAnswer';
import type { Trip } from '../domain/types';
import { useCloud } from '../state/store';

/**
 * The Planner's Crew list for a Venture in their account (CREW-05, CREW-09). Loads on open and
 * again whenever the tab comes back into view, so new answers appear without a reload.
 * `members` holds the active Crew, and is null while loading or when the Venture isn't in an account.
 * People who missed RSVP by are apart in `lapsed`, so they stay out of every count (CREW-08), and
 * `asking` holds whoever asked for a spot in a full Venture, who isn't in the Crew yet (CREW-05).
 * `ideas` holds what people who help plan suggested, leaving out what's already in the plan (BOARD-02).
 */
export function useCrewRoster(trip: Trip) {
  const { crew } = useCloud();
  const inAccount = !!crew && !!trip.groupToken;
  const [roster, setRoster] = useState<CrewMember[] | null>(null);
  const members = useMemo(() => roster?.filter((m) => !m.lapsed) ?? null, [roster]);
  const lapsed = useMemo(() => roster?.filter((m) => m.lapsed) ?? [], [roster]);
  const [asking, setAsking] = useState<CrewSpotRequests>({ open: false, requests: [] });
  const [suggested, setSuggested] = useState<CrewIdea[]>([]);
  const ideas = useMemo(() => suggested.filter((i) => !trip.candidates.some((c) => c.id === i.id)), [suggested, trip.candidates]);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    if (!crew || !trip.groupToken) return;
    try {
      const [people, spots, suggestions] = await Promise.all([crew.crewRoster(trip.id), crew.crewSpotRequests(trip.id), crew.plannerIdeas(trip.id)]);
      setRoster(people);
      setAsking(spots);
      setSuggested(suggestions);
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
      setRoster((list) => list?.filter((m) => m.id !== id) ?? null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  /** **Let back in** (CREW-08): the entry is active again with its earlier answers. */
  const letBackIn = async (member: CrewMember) => {
    if (!crew) return;
    try {
      const result = await crew.letBackIn(member.id);
      await reload();
      if (result.outcome === 'full') setError(`${partyOf(member) > 1 ? `${member.name} answered for ${partyOf(member)}, and there aren’t enough spots.` : allSpotsFilled(result.limit)} Raise Max crew opt-ins to let ${member.name} back in.`);
      if (result.outcome === 'started') setError(`The Venture has started, so ${member.name} can’t RSVP any more.`);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  /** Who sees home addresses (BOARD-06). The list changes only once the database has it. */
  const setSeesHomes = async (id: string, allowed: boolean) => {
    if (!crew) return;
    try {
      await crew.setSeesHomes(id, allowed);
      setRoster((list) => list?.map((m) => (m.id === id ? { ...m, seesHomes: allowed } : m)) ?? null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  /** **Approve**, **Not now**, and changing it later on their row (CREW-03). */
  const setHelpsPlan = async (id: string, allowed: boolean) => {
    if (!crew) return;
    try {
      await crew.setHelpsPlan(id, allowed);
      setRoster((list) => list?.map((m) => (m.id === id ? { ...m, help: allowed ? 'yes' : 'declined' } : m)) ?? null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  /** **Set aside** (BOARD-02), or bringing it back. True once the database has it. */
  const setIdeaAside = async (idea: CrewIdea, aside: boolean): Promise<boolean> => {
    if (!crew) return false;
    try {
      await crew.setIdeaAside(idea.id, aside);
      setSuggested((list) => (aside ? list.filter((i) => i.id !== idea.id) : [...list, idea]));
      setError(null);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  };
  return { inAccount, ideas, setHelpsPlan, setIdeaAside, members, lapsed, asking, error, reload, remove, letBackIn, setSeesHomes };
}

/** Spots filled on each of the Planner's Ventures, for the Venture cards; empty when signed out. */
export function useCrewCounts(): Record<string, number> {
  const { crew, cloud } = useCloud();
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
