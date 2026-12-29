import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CrewIdea, CrewMember, CrewSpotRequests } from '../cloud/crew';
import { allSpotsFilled, partyOf } from '../domain/crewAnswer';
import type { Trip } from '../domain/types';
import { useCloud } from '../state/store';

type CrewView = 'dates' | 'who' | 'plan' | 'all';
const noRequests: CrewSpotRequests = { open: false, requests: [] };
const noIdeas: CrewIdea[] = [];

/**
 * The Planner's Crew list for a Venture in their account (CREW-05, CREW-09). Loads on open and
 * again whenever the tab comes back into view, so new answers appear without a reload.
 * `members` holds the active Crew, and is null while loading or when the Venture isn't in an account.
 * People who missed RSVP by are apart in `lapsed`, so they stay out of every count (CREW-08), and
 * `asking` holds whoever asked for a spot in a full Venture, who isn't in the Crew yet (CREW-05).
 * `ideas` holds what people who help plan suggested, leaving out what's already in the plan (BOARD-02).
 */
export function useCrewRoster(trip: Trip, view: CrewView = 'all') {
  const { crew, cloud } = useCloud();
  const userId = cloud.mode === 'on' ? cloud.user?.id : null;
  const source = useMemo(() => crew && userId && trip.groupToken ? { crew, id: trip.id, view } : null,
    [crew, userId, trip.id, trip.groupToken, view]);
  const active = useRef<typeof source>(null);
  const latest = useRef(0);
  const [roster, setRoster] = useState<CrewMember[] | null>(null);
  const members = useMemo(() => roster?.filter((m) => !m.lapsed) ?? null, [roster]);
  const lapsed = useMemo(() => roster?.filter((m) => m.lapsed) ?? [], [roster]);
  const [asking, setAsking] = useState(noRequests);
  const [suggested, setSuggested] = useState(noIdeas);
  const ideas = useMemo(() => suggested.filter((i) => !trip.candidates.some((c) => c.id === i.id)), [suggested, trip.candidates]);
  const [error, setError] = useState<string | null>(null);

  // The repository survives account changes. Clear the previous Crew before paint and retire its callbacks.
  useLayoutEffect(() => {
    active.current = source;
    setRoster(null);
    setAsking(noRequests);
    setSuggested(noIdeas);
    setError(null);
    return () => { active.current = null; };
  }, [source]);

  const reload = useCallback(async () => {
    if (!source || source !== active.current) return;
    const { crew, id, view } = source;
    const request = ++latest.current;
    const current = () => active.current === source && latest.current === request;
    try {
      const [people, spots, suggestions] = await Promise.all([
        crew.crewRoster(id, { photos: view === 'who' || view === 'all' }),
        view === 'dates' ? noRequests : crew.crewSpotRequests(id),
        view === 'plan' || view === 'all' ? crew.plannerIdeas(id) : noIdeas,
      ]);
      if (!current()) return;
      setRoster(people);
      setAsking(spots);
      setSuggested(suggestions);
      setError(null);
    } catch (e) {
      if (current()) setError((e as Error).message);
    }
  }, [source]);
  useEffect(() => {
    if (!source) return;
    void reload();
    const onShow = () => { if (document.visibilityState === 'visible') void reload(); };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [reload, source]);

  // A save may finish after a tab or account change, too.
  async function save(write: () => Promise<void>, apply: () => void) {
    if (!source || source !== active.current) return false;
    try {
      await write();
      if (source !== active.current) return false;
      // An older read can still contain the member or suggestion that just changed.
      latest.current++;
      setError(null);
      apply();
      return true;
    } catch (e) {
      if (source === active.current) setError((e as Error).message);
      return false;
    }
  }
  const remove = async (id: string) => {
    if (crew) await save(() => crew.removeFromCrew(id), () => {
      setRoster((list) => list?.filter((m) => m.id !== id) ?? null);
    });
  };
  /** **Let back in** (CREW-08): the entry is active again with its earlier answers. */
  const letBackIn = async (member: CrewMember) => {
    if (!crew || !source || source !== active.current) return;
    try {
      const result = await crew.letBackIn(member.id);
      await reload();
      if (source !== active.current) return;
      if (result.outcome === 'full') setError(`${partyOf(member) > 1 ? `${member.name} answered for ${partyOf(member)}, and there aren’t enough spots.` : allSpotsFilled(result.limit)} Raise Max crew opt-ins to let ${member.name} back in.`);
      if (result.outcome === 'started') setError(`The Venture has started, so ${member.name} can’t RSVP any more.`);
    } catch (e) {
      if (source === active.current) setError((e as Error).message);
    }
  };
  /** Who sees home addresses (BOARD-06). The list changes only once the database has it. */
  const setSeesHomes = async (id: string, allowed: boolean) => {
    if (crew) await save(() => crew.setSeesHomes(id, allowed), () => {
      setRoster((list) => list?.map((m) => (m.id === id ? { ...m, seesHomes: allowed } : m)) ?? null);
    });
  };
  /** **Approve**, **Not now**, and changing it later on their row (CREW-03). */
  const setHelpsPlan = async (id: string, allowed: boolean) => {
    if (crew) await save(() => crew.setHelpsPlan(id, allowed), () => {
      setRoster((list) => list?.map((m) => (m.id === id ? { ...m, help: allowed ? 'yes' : 'declined' } : m)) ?? null);
    });
  };
  /** **Set aside** (BOARD-02), or bringing it back. True once the database has it. */
  const setIdeaAside = async (idea: CrewIdea, aside: boolean): Promise<boolean> => {
    if (!crew) return false;
    return save(() => crew.setIdeaAside(idea.id, aside), () => {
      setSuggested((list) => (aside ? list.filter((i) => i.id !== idea.id) : [...list, idea]));
    });
  };
  return { inAccount: !!source, ideas, setHelpsPlan, setIdeaAside, members, lapsed, asking, error, reload, remove, letBackIn, setSeesHomes };
}

/** Spots filled on each of the Planner's Ventures, for the Venture cards; empty when signed out. */
export function useCrewCounts(): Record<string, number> {
  const { crew, cloud } = useCloud();
  const userId = cloud.mode === 'on' ? cloud.user?.id : null;
  const [snapshot, setSnapshot] = useState<{ userId: string; counts: Record<string, number> } | null>(null);
  useEffect(() => {
    setSnapshot(null);
    if (!crew || !userId) return;
    let live = true;
    crew.crewCounts().then((counts) => { if (live) setSnapshot({ userId, counts }); }, () => { /* cards just omit the count */ });
    return () => { live = false; };
  }, [crew, userId]);
  return snapshot && snapshot.userId === userId ? snapshot.counts : {};
}
