import { useEffect, useState } from 'react';
import { useCloud } from '../state/store';
import { saveResponseToken, savedResponseToken, type CrewApi, type Invitation, type Rsvp } from '../cloud/crew';

type Phase =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'ready'; invite: Invitation }
  | { kind: 'answered'; invite: Invitation & { letBackIn?: boolean }; name: string; token: string | null; confirmedDays: string[]; changesClosed?: boolean };

/** An availability answer (days, or none for **None of these work**) or an RSVP to a fixed or locked date. */
type Answer = { days: string[] } | { rsvp: Rsvp };

/** What this visit last saved, for the confirmation under the buttons; cleared by the next change. */
export type SavedAnswer = 'days' | 'none' | Rsvp;

function sendResponse(
  crew: CrewApi,
  identity: { groupToken: string; name: string; requestKey: string },
  privateToken: string | null,
  answer: Answer,
) {
  if ('rsvp' in answer) {
    return privateToken
      ? crew.submitRsvp(privateToken, answer.rsvp)
      : crew.rsvpVenture({ ...identity, answer: answer.rsvp });
  }
  return privateToken
    ? crew.submitAvailability(privateToken, answer.days)
    : crew.joinVenture({ ...identity, days: answer.days });
}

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
  const [requestKey] = useState(() => crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [nameTaken, setNameTaken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [departed, setDeparted] = useState<{ limit: number | null; lapsed?: boolean } | null>(null);
  const [saved, setSaved] = useState<SavedAnswer | null>(null);
  const account = cloud.mode === 'on' ? cloud.account : null;
  const signedIn = cloud.mode === 'on' && cloud.user !== null;

  useEffect(() => {
    if (!crew) {
      setPhase({ kind: 'missing' });
      return;
    }
    let live = true;
    (async () => {
      // A Manage my response link carries the private token after #r=; keep it here, then drop it.
      const fromLink = new URLSearchParams(window.location.hash.slice(1)).get('r');
      if (fromLink) {
        saveResponseToken(token, fromLink);
        history.replaceState(null, '', window.location.pathname);
      }
      try {
        const invite = await crew.invitation(token);
        if (!live) return;
        if (!invite) return setPhase({ kind: 'missing' });
        const saved = savedResponseToken(token);
        const mine = saved ? await crew.myResponse(saved) : null;
        if (!live) return;
        setDeparted(null);
        if (mine && mine.status === 'active') {
          setDraftDays(null);
          setRsvp(mine.rsvp);
          return setPhase({ kind: 'answered', invite: forMember(invite, mine), name: mine.name, token: saved, confirmedDays: mine.days });
        }
        if (invite.mine) {
          setDraftDays(null);
          setRsvp(invite.mine.rsvp);
          return setPhase({ kind: 'answered', invite: forMember(invite, invite.mine), name: invite.mine.name, token: null, confirmedDays: invite.mine.days });
        }
        // Missed RSVP by (CREW-08): the departure screen, even while new people can still join.
        if (mine?.status === 'lapsed' || invite.lapsed) setDeparted({ limit: null, lapsed: true });
        setPhase({ kind: 'ready', invite });
      } catch (err) {
        if (live) setError((err as Error).message);
      }
    })();
    return () => { live = false; };
  }, [crew, token, signedIn]);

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
    setBusy(true);
    try {
      if (phase.kind === 'ready' && !nameTaken && await crew.nameInUse(token, person)) {
        setNameTaken(true);
        return;
      }
      const result = await sendResponse(crew, { groupToken: token, name: person, requestKey }, privateToken, answer);

      if (result.outcome === 'joined' || result.outcome === 'updated') {
        const saved = result.outcome === 'joined' ? result.token : privateToken;
        if (saved) saveResponseToken(token, saved);
        if ('rsvp' in answer) setRsvp(answer.rsvp);
        setDraftDays(null);
        setSaved('rsvp' in answer ? answer.rsvp : answer.days.length ? 'days' : 'none');
        setPhase({
          kind: 'answered', invite: phase.invite, name: person, token: saved,
          confirmedDays: 'days' in answer ? answer.days : [],
        });
        return;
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
      if (phase.kind === 'answered' && 'days' in answer && fresh?.dated && fresh.rsvpOpen) {
        setDraftDays(null);
        setRsvp(null);
        setPhase({ ...phase, invite: fresh });
        setError(`${fresh.planner || 'The Planner'} locked the date, so your new days weren’t saved. Can you make it?`);
        return;
      }
      if (phase.kind === 'ready' && fresh && (fresh.state !== 'open' || ('days' in answer && fresh.dated))) {
        setPhase({ kind: 'ready', invite: fresh });
        // Nobody had answered, so the locked date still takes new people, with an RSVP.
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
      if (phase.kind === 'answered' && privateToken && message.includes('Response link not found')) {
        setDraftDays(null);
        // The Planner removed this entry (CREW-05): the old answer no longer counts, so start fresh.
        setName(phase.name);
        setRsvp(null);
        setPhase({ kind: 'ready', invite: phase.invite });
        setError(`${phase.invite.planner || 'The Planner'} removed your earlier answer. You can answer again while there’s room.`);
      } else setError(message);
    } finally {
      setBusy(false);
    }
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
  return {
    cloud, signedIn, phase, name, nameTaken, days, rsvp, error, busy, invite, planner, closed, saved,
    changeName, setDraftDays: changeDays, submit,
  };
}
