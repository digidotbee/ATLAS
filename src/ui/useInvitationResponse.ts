import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useCloud } from '../state/store';
import { deleteGuestAnswer } from '../state/useDeletion';
import { isAsking, isKeeping, saveResponseToken, savedResponseToken, setAsking, setKeeping, type CrewApi, type CrewIdeas, type CrewPlan, type DayRun, type Invitation, type Rsvp, type SpotRequest } from '../cloud/crew';

type Phase =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'ready'; invite: Invitation }
  | { kind: 'answered'; invite: Invitation & { letBackIn?: boolean }; /** Days added since they answered, until they answer again (DATE-02). */ newRuns?: DayRun[]; name: string; token: string | null; confirmedDays: string[]; changesClosed?: boolean };

/** An availability answer (days, or none for **None of these work**) or an RSVP to a fixed or locked date. */
type Answer = { days: string[] } | { rsvp: Rsvp };

/** What this visit last saved, for the confirmation under the buttons; cleared by the next change. */
export type SavedAnswer = 'days' | 'none' | Rsvp;

function sendResponse(
  crew: CrewApi,
  identity: { groupToken: string; name: string; requestKey: string },
  privateToken: string | null,
  answer: Answer,
  party: number,
) {
  if ('rsvp' in answer) {
    return privateToken
      ? crew.submitRsvp(privateToken, answer.rsvp, party)
      : crew.rsvpVenture({ ...identity, answer: answer.rsvp, party });
  }
  return privateToken
    ? crew.submitAvailability(privateToken, answer.days, party)
    : crew.joinVenture({ ...identity, days: answer.days, party });
}

/** What the server answers once the Venture is cancelled (20261229020000_cancel_venture.sql). */
const CANCELLED = 'This Venture was cancelled';

/** Someone let back in can RSVP after RSVP by, when the invitation itself no longer can (CREW-08). */
const forMember = (invite: Invitation, me: { rsvpOpen?: boolean; letBackIn?: boolean }): Invitation & { letBackIn?: boolean } =>
  ({ ...invite, rsvpOpen: me.rsvpOpen ?? invite.rsvpOpen, letBackIn: me.letBackIn });

// Each invite has a separate request key, draft, confirmed answer and manage link.
export function useInvitationResponse(token: string) {
  const { crew, cloud } = useCloud();
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [name, setName] = useState('');
  // A calendar tap edits the draft. Only a successful response advances the confirmed dates.
  const [draftDays, setDraftDays] = useState<string[] | null>(null);
  const days = draftDays ?? (phase.kind === 'answered' ? phase.confirmedDays : []);
  const [rsvp, setRsvp] = useState<Rsvp | null>(null);
  // How many people this answer covers (CREW-06). A new number is a draft until the answer is sent again.
  const [draftParty, setDraftParty] = useState<number | null>(null);
  const [savedParty, setSavedParty] = useState(1);
  const [room, setRoom] = useState<number | null>(null);
  const party = draftParty ?? savedParty;
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  /** This account's request for a spot in a full Venture, or one past RSVP by (CREW-04). */
  const [spot, setSpot] = useState<SpotRequest | null>(null);
  const [visit, setVisit] = useState(0);
  const reload = () => setVisit((n) => n + 1);
  const [error, setError] = useState<string | null>(null);
  const [nameTaken, setNameTaken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [departed, setDeparted] = useState<{ limit: number | null; lapsed?: boolean } | null>(null);
  const [saved, setSaved] = useState<SavedAnswer | null>(null);
  /** This browser's private link, while it still opens an answer: one the Planner removed no longer does (CREW-15). */
  const [held, setHeld] = useState<string | null>(null);
  const account = cloud.mode === 'on' ? cloud.account : null;
  const signedIn = cloud.mode === 'on' && cloud.user !== null;

  useEffect(() => {
    if (!crew) {
      setPhase({ kind: 'missing' });
      return;
    }
    let live = true;
    (async () => {
      // A private link carries the private token after #r=; keep it here, then drop it.
      const fromLink = new URLSearchParams(window.location.hash.slice(1)).get('r');
      if (fromLink) {
        saveResponseToken(token, fromLink);
        history.replaceState(null, '', window.location.pathname);
      }
      try {
        let invite = await crew.invitation(token);
        if (!live) return;
        if (!invite) return setPhase({ kind: 'missing' });
        const saved = savedResponseToken(token);
        if (invite.cancelled) {
          const mine = saved ? await crew.myResponse(saved).catch(() => null) : null;
          if (!live) return;
          setHeld(mine && saved);
          return setPhase({ kind: 'ready', invite });
        }
        // They logged in from this page to keep the plan, so their guest answer becomes the account's.
        if (signedIn && isKeeping(token)) {
          setKeeping(token, false);
          if (saved && !invite.mine) {
            try {
              const { outcome } = await crew.keepResponse(token, saved);
              if (outcome === 'kept') invite = await crew.invitation(token) ?? invite;
            } catch (err) {
              // The page still opens, with a button to try again.
              if (live) setError((err as Error).message);
            }
            if (!live) return;
          }
        }
        const mine = saved ? await crew.myResponse(saved) : null;
        if (!live) return;
        setHeld(mine && saved);
        setDeparted(null);
        const answered = mine?.status === 'active' ? mine : invite.mine;
        setRoom((answered ?? invite).room ?? null);
        if (answered) {
          setDraftParty(null);
          setSavedParty(answered.party ?? 1);
        }
        if (mine && mine.status === 'active') {
          setDraftDays(null);
          setRsvp(mine.rsvp);
          return setPhase({ kind: 'answered', invite: forMember(invite, mine), name: mine.name, token: saved, confirmedDays: mine.days, newRuns: mine.newRuns });
        }
        if (invite.mine) {
          setDraftDays(null);
          setRsvp(invite.mine.rsvp);
          return setPhase({ kind: 'answered', invite: forMember(invite, invite.mine), name: invite.mine.name, token: null, confirmedDays: invite.mine.days, newRuns: invite.mine.newRuns });
        }
        // Missed RSVP by (CREW-08): the departure screen, even while new people can still join.
        const lapsed = mine?.status === 'lapsed' || !!invite.lapsed;
        if (lapsed) setDeparted({ limit: null, lapsed: true });
        // Someone who missed RSVP by asks to come back the same way (CREW-08).
        const mayAsk = signedIn && (lapsed || invite.state === 'full' || !!invite.canAsk);
        let asked = mayAsk ? await crew.spotRequest(token) : null;
        // They logged in from this page to ask, so ask now. A page closed meanwhile sends nothing.
        if (live && mayAsk && !asked && isAsking(token) && (lapsed ? invite.canAskBack : invite.canAsk) && !invite.ventureId) {
          setAsking(token, false);
          try {
            const { outcome } = await crew.askForSpot(token, saved);
            if (outcome !== 'asked') return reload();
            asked = await crew.spotRequest(token);
          } catch (err) {
            // The page still opens, with Ask for a spot to try again.
            if (live) setError((err as Error).message);
          }
        }
        if (!live) return;
        if (signedIn) setAsking(token, false);
        setSpot(asked);
        // Room was made for this person, so the invitation is open to them though full to everyone else.
        setPhase({ kind: 'ready', invite: asked?.status === 'ready' ? { ...invite, state: 'open' } : invite });
      } catch (err) {
        if (live) setError((err as Error).message);
      }
    })();
    return () => { live = false; };
  }, [crew, token, signedIn, requestKey, visit]);

  // The plan (D6), for someone who answered and isn't Can't make it. It's an extra under their answer, so
  // if it can't load the page stays as it is; it's read again when they come back to this tab.
  const [plan, setPlan] = useState<CrewPlan | null>(null);
  const [helping, setHelping] = useState<CrewIdeas | null>(null);
  const [looked, setLooked] = useState(0);
  const planFor = phase.kind === 'answered' && rsvp !== 'out' ? phase.token ?? '' : null;
  useEffect(() => {
    if (!crew || planFor === null) {
      setPlan(null);
      return setHelping(null);
    }
    let live = true;
    crew.crewPlan(token, planFor || null).then((next) => { if (live) setPlan(next); }, () => {});
    crew.crewIdeas(token, planFor || null).then((next) => { if (live) setHelping(next); }, () => {});
    return () => { live = false; };
  }, [crew, token, planFor, looked]);
  useLayoutEffect(() => {
    if (planFor === null) return;
    const onShow = () => { if (document.visibilityState === 'visible') setLooked((n) => n + 1); };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [planFor]);

  // Spots may have been added while this page sat in another tab. If it can't check, the server still does.
  const counting = room !== null;
  const answeredWith = phase.kind === 'answered' ? phase.token : null;
  useLayoutEffect(() => {
    if (!crew || !counting) return;
    let live = true;
    const onShow = () => {
      if (document.visibilityState !== 'visible') return;
      (answeredWith ? crew.myResponse(answeredWith) : crew.invitation(token).then((i) => i?.mine ?? i))
        .then((next) => { if (live && typeof next?.room === 'number') setRoom(next.room); }, () => {});
    };
    document.addEventListener('visibilitychange', onShow);
    return () => { live = false; document.removeEventListener('visibilitychange', onShow); };
  }, [crew, token, counting, answeredWith]);

  const waiting = spot?.status === 'asked';
  // The Planner may make room while this page waits in another tab: look again when it comes back.
  // Listening starts as the page says so, so coming back right then isn't missed.
  useLayoutEffect(() => {
    if (!waiting) return;
    const onShow = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [waiting]);

  // Back here still signed out: they left the log in screen, so a later sign-in doesn't ask by itself.
  // A log in tap on this visit stays, even when the sign-in check finishes after it.
  const tappedLogin = useRef(false);
  const settledOut = cloud.mode === 'on' && !cloud.checking && !cloud.user;
  useEffect(() => {
    if (settledOut && !tappedLogin.current) {
      setAsking(token, false);
      setKeeping(token, false);
    }
  }, [settledOut, token]);

  useEffect(() => {
    if (account?.displayName && !name) setName(account.displayName);
  }, [account, name]);

  async function submit(answer: Answer) {
    if (!crew || phase.kind === 'loading' || phase.kind === 'missing') return;
    if (busy || (phase.kind === 'answered' && phase.changesClosed)) return;
    setError(null);
    setSaved(null);
    const person = phase.kind === 'answered' ? phase.name : name.trim();
    const privateToken = phase.kind === 'answered' ? phase.token : null;
    if (!person) return setError('Add your name so the Planner knows who answered.');
    // Can't make it and None of these work are only ever one person's: nobody is coming.
    const covers = ('rsvp' in answer ? answer.rsvp === 'in' : answer.days.length > 0) ? party : 1;
    setBusy(true);
    try {
      if (phase.kind === 'ready' && !nameTaken && await crew.nameInUse(token, person)) {
        setNameTaken(true);
        return;
      }
      const result = await sendResponse(crew, { groupToken: token, name: person, requestKey }, privateToken, answer, covers);

      if (result.outcome === 'joined' || result.outcome === 'updated') {
        const saved = result.outcome === 'joined' ? result.token : privateToken;
        if (saved) saveResponseToken(token, saved);
        // Let in after RSVP by, they can change this answer until the start, as someone let back in can.
        const base = spot?.status === 'ready' && phase.invite.dated && !phase.invite.rsvpOpen ? forMember(phase.invite, { rsvpOpen: true, letBackIn: true }) : phase.invite;
        setSpot(null);
        setDraftParty(null);
        setSavedParty(covers);
        if ('rsvp' in answer) setRsvp(answer.rsvp);
        setDraftDays(null);
        setSaved('rsvp' in answer ? answer.rsvp : answer.days.length ? 'days' : 'none');
        setPhase({
          kind: 'answered', name: person, token: saved,
          // Answering signed in saves to the account, so there's no private link to keep.
          invite: signedIn && result.outcome === 'joined'
            ? { ...base, mine: { name: person, days: 'days' in answer ? answer.days : [], rsvp: 'rsvp' in answer ? answer.rsvp : null, party: covers } } : base,
          confirmedDays: 'days' in answer ? answer.days : [],
        });
        return;
      }
      // Others answered since this page opened, so fewer people fit now.
      if (result.outcome === 'crowded') {
        setRoom(result.room);
        return setError(`Your answer wasn’t saved. There ${result.room === 1 ? 'is only 1 spot' : `are only ${result.room} spots`} for you now.`);
      }
      // This page was open when RSVP by passed without an answer.
      if (result.outcome === 'lapsed') {
        setDeparted({ limit: null, lapsed: true });
        setPhase({ kind: 'ready', invite: phase.invite });
        return;
      }
      // Submitting from a page left open shows the current phase (DATE-03): why joining closed, or
      // for someone who already answered, the date the Planner locked meanwhile.
      const fresh = result.outcome === 'removed' ? null : await crew.invitation(token).catch(() => null);
      if (fresh?.cancelled) return setPhase({ kind: 'ready', invite: fresh });
      if (phase.kind === 'answered' && 'days' in answer && fresh?.dated && fresh.rsvpOpen) {
        setDraftDays(null);
        setRsvp(null);
        setPhase({ ...phase, invite: fresh });
        setError(`${fresh.planner || 'The Planner'} locked the date, so your new days weren’t saved. Can you make it?`);
        return;
      }
      if (phase.kind === 'ready' && fresh && (fresh.state !== 'open' || ('days' in answer && fresh.dated))) {
        setPhase({ kind: 'ready', invite: fresh });
        // A locked date still takes new people, with an RSVP.
        if (fresh.state === 'open') setError(`${fresh.planner || 'The Planner'} locked the date, so your days weren’t saved. Can you make it?`);
        return;
      }
      if (phase.kind === 'ready') {
        setDeparted({ limit: result.outcome === 'full' ? result.limit : null });
        return;
      }
      if (result.outcome === 'removed') throw new Error('Response link not found');
      // The joining deadline and the voting window can differ for an existing member.
      // Only lock this form when the server explicitly refuses the change.
      setDraftDays(null);
      setPhase({ ...phase, changesClosed: true });
      if (result.outcome === 'closed') {
        return setError('rsvp' in answer ? 'RSVPs have closed.' : 'Voting has closed. Your change wasn’t saved.');
      }
      setError(result.outcome === 'full'
        ? 'All spots are filled. Your change wasn’t saved.'
        : 'This invitation isn’t open. Your change wasn’t saved.');
    } catch (err) {
      const message = (err as Error).message;
      // Cancelled while this page was open (CREW-13): the page says so instead of the error.
      if (message.includes(CANCELLED)) return reload();
      if (phase.kind === 'answered' && privateToken && message.includes('Response link not found')) {
        setDraftDays(null);
        // The Planner removed this entry (CREW-05): the old answer no longer counts, so start fresh.
        setName(phase.name);
        setRsvp(null);
        setDraftParty(party);
        setSavedParty(1);
        setPhase({ kind: 'ready', invite: phase.invite });
        setError(`${phase.invite.planner || 'The Planner'} removed your earlier answer. You can answer again while there’s room.`);
      } else setError(message);
    } finally {
      setBusy(false);
    }
  }

  /** Runs one step about the spot or the account, then shows where things stand. */
  async function runStep(step: (api: CrewApi) => Promise<unknown>) {
    if (!crew || busy) return;
    setError(null);
    setBusy(true);
    try {
      await step(crew);
      reload();
    } catch (err) {
      const { message } = err as Error;
      if (message.includes(CANCELLED)) reload();
      else setError(message);
    } finally {
      setBusy(false);
    }
  }
  const askAfterLogin = () => {
    tappedLogin.current = true;
    setAsking(token, true);
  };
  const keepAfterLogin = () => {
    tappedLogin.current = true;
    setKeeping(token, true);
  };
  const keepPlan = () => runStep(async (api) => {
    const { outcome } = await api.keepResponse(token, savedResponseToken(token) ?? '');
    if (outcome === 'answered') throw new Error('Your account already has its own answer here.');
    if (outcome === 'gone') throw new Error('This answer can’t be added to your account.');
  });
  const askForSpot = () => runStep((api) => api.askForSpot(token, savedResponseToken(token)));
  const emailMe = (wanted: boolean) => runStep((api) => api.emailMeAboutSpot(token, wanted));

  /** Set once this guest's answer is deleted (CREW-15), with whether joining is still open. */
  const [erased, setErased] = useState<{ canAnswer: boolean } | null>(null);
  async function deleteAnswer(privateToken: string) {
    if (!crew) return;
    await deleteGuestAnswer(crew, token, privateToken);
    const now = await crew.invitation(token).catch(() => null);
    setErased({ canAnswer: !!now && !now.cancelled && now.state === 'open' });
  }
  /** As someone new: another name, another request and no earlier choice. */
  function answerAgain() {
    setName('');
    setNameTaken(false);
    setDraftDays(null);
    setDraftParty(null);
    setSavedParty(1);
    setRsvp(null);
    setSaved(null);
    setDeparted(null);
    setError(null);
    setRequestKey(crypto.randomUUID());
    setPhase({ kind: 'loading' });
    setErased(null);
    reload();
  }

  /** Asking to help, adding an idea or removing one (CREW-03, BOARD-02). Whoever asked shows what went wrong. */
  async function help(step: (api: CrewApi) => Promise<void>) {
    if (!crew) return;
    await step(crew);
    setHelping(await crew.crewIdeas(token, planFor || null));
  }

  const invite = phase.kind === 'ready' || phase.kind === 'answered' ? phase.invite : null;
  const planner = invite?.planner || 'the Planner';
  const closed: { limit: number | null; lapsed?: boolean } | null = departed ?? (invite && phase.kind === 'ready' && invite.state !== 'open' ? { limit: invite.state === 'full' ? invite.limit : null } : null);
  function changeName(value: string) {
    setName(value);
    setNameTaken(false);
  }
  // A tap after saving makes a new draft, so the confirmation no longer describes the calendar.
  function changeDays(value: string[]) {
    setDraftDays(value);
    setSaved(null);
  }
  function changeParty(value: number) {
    setDraftParty(value === savedParty ? null : value);
    setSaved(null);
  }
  return {
    party, savedParty, room, changeParty,
    cloud, signedIn, phase, name, nameTaken, days, rsvp, error, busy, invite, planner, closed, saved, spot, plan, helping, help,
    changeName, setDraftDays: changeDays, submit, askForSpot, askAfterLogin, emailMe, keepAfterLogin, keepPlan, held, erased, deleteAnswer, answerAgain,
  };
}
