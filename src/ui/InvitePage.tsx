import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Check, CircleCheck } from 'lucide-react';
import type { Invitation, Rsvp, SpotRequest } from '../cloud/crew';
import type { CardDateOrder } from '../domain/card/dates';
import type { CardFields } from '../domain/card/fields';
import { cardLayout } from '../domain/card/layout';
import { ventureSlideSvg } from '../domain/card/svg';
import { allSpotsFilled } from '../domain/crewAnswer';
import { plannerZoneSuffix, wallTimeAt } from '../domain/timeZone';
import { useStoreActions } from '../state/store';
import { useCardPhoto } from './useCardPhoto';
import { useInvitationResponse, type SavedAnswer } from './useInvitationResponse';
import { Wordmark } from './Masthead';
import { CrewCalendar } from './CrewCalendar';
import { CrewPlan } from './CrewPlan';
import { runText } from './ProposedDates';
import { AddToCalendar, Reminders } from './Reminders';
import { DeleteAnswer, LostLink } from './DeleteAnswer';
import { AgreeNote } from './AgreeNote';
import { PartySize } from './PartySize';
import { HelpPlanAsk, HelpPlanGuest } from './HelpPlan';
import { href } from './router';

/** The app's own title, as in index.html, for when the invitation closes. */
const APP_TITLE = 'ifcancan · Adventure Planner';
/** Opt in by in the Venture's time zone, like the chat preview, naming the zone when this device's differs. */
const deadline = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone })
  + plannerZoneSuffix(timeZone, wallTimeAt(Date.parse(iso), timeZone));
/** RSVP by as a day in the Venture's time zone, the way the card shows it (DATE-04). */
const rsvpDay = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone });

/** Keeps a date, or RSVP by and its date, on one line; a range may break at its dash. */
const whole = (text: string) => text.split(' – ').map((part) => part.replace(/ /g, '\u00a0')).join(' – ');

/** "Jan 29 – Jan 31", or several with commas and "and". */
const listed = new Intl.ListFormat('en-GB', { type: 'conjunction' });
const sentence = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);

/** Months before days, or after, as this visitor's own dates read (CREW-01). */
const visitorOrder = (): CardDateOrder => {
  const parts = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).formatToParts(new Date(2027, 0, 31));
  return parts.findIndex((p) => p.type === 'day') < parts.findIndex((p) => p.type === 'month') ? 'day_first' : 'month_first';
};

/**
 * The invitation (PRD *The invitation page*): the Venture's slide, the question, and one sentence
 * with who invited you, the dates and the deadline. Once joining has closed, the reason takes the
 * question's place (`Departed`).
 */
function YourVenture({ id }: { id: string }) {
  return (
    <div className="signin-box">
      <p>This is your Venture.</p>
      <a href={href({ page: 'trip', id, tab: 'plan' })}>Open Plan Board</a>
    </div>
  );
}

/** The page around an invitation, whatever it says. */
function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="signin-screen invite-screen">
      <header className="signin-head">
        <a className="signin-wordmark" href={href({ page: 'trips' })} aria-label="ifcancan home">
          <Wordmark />
          <span className="signin-sub">Adventure planner</span>
        </a>
      </header>
      <main className="signin-main invite-main">{children}</main>
    </div>
  );
}

/** A cancelled Venture (CREW-13): what it was, when it was, and who called it off. Nothing to answer. */
function Cancelled({ invite }: { invite: Invitation }) {
  const slide = useId().replace(/[^a-zA-Z0-9]/g, '');
  const fields: CardFields = { title: invite.title, planner: invite.planner, runs: [], dated: null, deadline: null, dateOrder: visitorOrder(), cancelled: true };
  const dates = invite.dated ? [invite.dated] : invite.runs;
  return (
    <section className="invite-asked" aria-label="Invitation">
      <figure className="venture-slide" role="img" aria-label={`${invite.title}, cancelled`} dangerouslySetInnerHTML={{ __html: ventureSlideSvg(fields, 'invite', slide) }} />
      <h1>{invite.title} was cancelled.</h1>
      <p>
        {invite.planner && <span>{invite.planner} cancelled it.</span>}{' '}
        {dates.length > 0 && <>{invite.dated ? 'It was set for ' : 'The dates to pick from were '}<strong>{dates.map((run) => whole(runText(run))).join(' · ')}</strong>.</>}
      </p>
    </section>
  );
}

/** After the Planner deleted their account: that it was cancelled, and nothing else (CREW-14). */
function BareNotice() {
  const slide = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <section className="invite-asked" aria-label="Invitation">
      <figure className="venture-slide" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ventureSlideSvg({ title: '', planner: '', runs: [], dated: null, deadline: null, dateOrder: 'month_first', cancelled: true }, 'invite', slide) }} />
      <h1>This Venture was cancelled.</h1>
    </section>
  );
}

/** Once a guest's answer is gone (CREW-15). While joining is open they can answer again, as someone new. */
function AnswerDeleted({ planner, onAgain }: { planner: string; onAgain: (() => void) | null }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <div className="signin-form" role="status">
      <h1 ref={heading} tabIndex={-1}>Your answer is deleted.</h1>
      <p className="signin-hint">{sentence(planner)} no longer sees it.{onAgain && ' Changed your mind? You can answer again.'}</p>
      {onAgain && <button type="button" className="signin-secondary" onClick={onAgain}>Answer again</button>}
    </div>
  );
}

function Asked({ invite, token, closed, showDeadline, answered }: { invite: Invitation; token: string; closed: string | null; showDeadline: boolean; answered: boolean }) {
  // Only a Venture that asked for dates has an Opt in by, so its date was locked, not fixed (DATE-03).
  const locked = !!invite.dated && !!invite.optInBy;
  // The Worker answers this address with the photo, for as long as the Venture has it (src/worker/invite.ts).
  const photo = useCardPhoto(invite.photo, async (id) => `${href({ page: 'invite', token })}/photo.jpg?v=${id}`);
  const slide = useId().replace(/[^a-zA-Z0-9]/g, '');
  const fields: CardFields = {
    title: invite.title, planner: invite.planner, runs: invite.dated ? [] : invite.runs, dated: invite.dated ?? null, locked, deadline: null, dateOrder: visitorOrder(), photo,
  };
  const cut = cardLayout(fields, 'invite').title !== invite.title.trim();
  const to = cut ? ` to ${invite.title}` : '';
  return (
    <section className="invite-asked" aria-label="Invitation">
      <figure className="venture-slide" role="img" aria-label={invite.title} dangerouslySetInnerHTML={{ __html: ventureSlideSvg(fields, 'invite', slide) }} />
      <h1>{closed ?? (invite.dated ? <>Can you <em>make it?</em></> : <>Which dates <em>work?</em></>)}</h1>
      <p>
        <span>{invite.planner ? `${invite.planner} invited you${to}.` : `You’re invited${to}.`}</span>{' '}
        {invite.dated ? <>
          {/* The chat's invitation may have asked for dates, so say these are settled (Dot, December 28, 2026). */}
          {locked && `The ${invite.dated.start === invite.dated.end ? 'date is' : 'dates are'} ${answered ? '' : 'already '}locked in for `}
          <strong>{whole(runText(invite.dated))}</strong>.
          {invite.rsvpBy && showDeadline && <> <span>{whole(`RSVP by ${rsvpDay(invite.rsvpBy, invite.timeZone)}.`)}</span></>}
        </> : <>
          {invite.runs.length > 0 && <><strong>{invite.runs.map((run) => whole(runText(run))).join(' · ')}</strong>.</>}
          {invite.optInBy && !closed && <> <span>Pick your dates by {whole(deadline(invite.optInBy, invite.timeZone))}.</span></>}
        </>}
      </p>
    </section>
  );
}

/**
 * **Get a reminder before [the deadline]** (CREW-11), under the answer and never in its way. Someone who
 * picked their dates has met that deadline, so they're offered the date itself, once it's set.
 * Someone who's in gets `AddToCalendar` in the answer's box instead.
 */
function InviteReminders({ invite, token, answered }: { invite: Invitation; token: string; answered: boolean }) {
  if (started(invite)) return null;
  const by = invite.dated ? invite.rsvpBy : invite.optInBy;
  const waiting = answered && !invite.dated;
  return <Reminders token={token} later={waiting}
    label={waiting ? 'Get the date in your calendar' : by ? `Get a reminder before ${whole(rsvpDay(by, invite.timeZone))}` : 'Add it to your calendar'}
    note={waiting ? `It shows up after ${invite.planner || 'the Planner'} sets it.` : 'Your own calendar reminds you the day before.'} />;
}

/** Asking to come back is open on every dated Venture until it starts, so this is whether it has. */
const started = (invite: Invitation) => !!invite.dated && !invite.canAskBack;

/**
 * The heading once this person can't answer: what they asked for, or why they're too late. A full
 * Venture and a missed deadline read differently (Dot, December 28, 2026).
 */
function departedTitle(invite: Invitation, limit: number | null, lapsed: boolean, asked: boolean): string {
  if (asked) return lapsed ? 'You asked to come back.' : 'You asked to join.';
  if (limit) return 'This Venture is full.';
  if (started(invite)) return 'This Venture has departed.';
  if (!lapsed && invite.state === 'not_open') return 'Not open yet.';
  // Missing Opt in by isn't missing the RSVP: once there's a date, they can answer it.
  if (!lapsed && !invite.dated) return 'The date isn’t set yet.';
  return 'You missed the RSVP.';
}

/**
 * The reason under that heading: a full Venture, **Opt in by** passed with the date still to come,
 * or **RSVP by** passed, for someone new or a member who never answered (CREW-08). `children` is
 * **Ask for a spot** (CREW-04), offered on a full Venture and, after RSVP by, until it starts.
 */
function Departed({ invite, limit, lapsed, planner, children }:
  { invite: Invitation; limit: number | null; lapsed?: boolean; planner: string; children?: ReactNode }) {
  const alone = !children && !invite.ventureId;
  const askThem = alone && ` Ask ${planner} if there’s still room.`;
  return (
    <div className="signin-form invite-departed">
      <div className="invite-departed-why" role="status">
        {limit ? <p>{allSpotsFilled(limit)}{askThem}</p>
          : started(invite) ? <p>{lapsed ? 'RSVPs closed before you answered.' : 'Joining closed when it started.'}</p>
          : !lapsed && invite.state === 'not_open' ? <p>{sentence(planner)} hasn’t opened this invitation yet.{askThem}</p>
          : !lapsed && !invite.dated ? <p>The time to pick dates has passed. Once {planner} sets the date, you can RSVP from this link.</p>
          : <p>RSVPs closed{invite.rsvpBy ? ` ${whole(rsvpDay(invite.rsvpBy, invite.timeZone))}` : ''}.{alone && ` Ask ${planner} to let you ${lapsed ? 'back in' : 'in'}.`}</p>}
      </div>
      {children}
    </div>
  );
}

/** What asking is for: a spot in a full Venture, to be let in after **RSVP by**, or back in (CREW-08). */
type Asking = 'spot' | 'in' | 'back';
const ASKING: Record<Asking, { want: string; ask: string; button: string; email: string; then: string }> = {
  spot: { want: 'Want in?', ask: 'for a spot', button: 'Ask for a spot', email: 'Email me if there’s room', then: 'makes room' },
  in: { want: 'Want in?', ask: 'to let you in', button: 'Ask to join', email: 'Email me if I’m in', then: 'lets you in' },
  back: { want: 'Want back in?', ask: 'to let you back in', button: 'Ask to come back', email: 'Email me if I’m back in', then: 'lets you back in' },
};

/**
 * **Ask for a spot** (CREW-04), which needs an account. Signed out, logging in or signing up asks;
 * signed in, one tap does. `login` is null once they're signed in with a name.
 */
function AskForSpot({ asking, planner, busy, error, login, onGoogle, onLogin, onAsk }: {
  asking: Asking; planner: string; busy: boolean; error: string | null; login: string | null; onGoogle: (() => void) | null; onLogin: () => void; onAsk: () => void;
}) {
  const words = ASKING[asking];
  return (
    <div className="signin-form">
      <p>{words.want} {login ? 'Log in or sign up, and we’ll ask' : 'Ask'} {planner} {words.ask}.</p>
      {error && <p className="signin-error" role="alert">{error}</p>}
      {login ? <>
        {onGoogle && <button type="button" className="signin-secondary" disabled={busy} onClick={onGoogle}>
          <span className="signin-g" aria-hidden="true">G</span>Continue with Google
        </button>}
        <a className="signin-primary" href={login} onClick={onLogin}>Log in or sign up with email</a>
      </> : <button type="button" className="signin-primary" disabled={busy} onClick={onAsk}>{busy ? 'Asking…' : words.button}</button>}
    </div>
  );
}

/**
 * After asking (CREW-04): **[Planner] has been notified.** and the choice to be emailed with a yes.
 * When ifcancan couldn't email the Planner, it says only that they can see the request.
 */
function AskedForSpot({ asking, spot, planner, email, busy, error, onEmailMe }: {
  asking: Asking; spot: SpotRequest; planner: string; email: string; busy: boolean; error: string | null; onEmailMe: (wanted: boolean) => void;
}) {
  const words = ASKING[asking];
  return (
    <div className="signin-form">
      <p className="invite-saved" role="status">
        <CircleCheck size={20} aria-hidden="true" />
        <span><strong>{sentence(planner)} {spot.notified ? 'has been notified' : 'can see your request'}.</strong> Check back here or on your ifcancan home page for the answer.</span>
      </p>
      {error && <p className="signin-error" role="alert">{error}</p>}
      {spot.notified && (spot.emailMe ? <div className="signin-box" role="status">
        <p>We’ll email {email} if {planner} {words.then}.</p>
        <button type="button" className="invite-link" disabled={busy} onClick={() => onEmailMe(false)}>Don’t email me</button>
      </div> : <button type="button" className="signin-primary" disabled={busy} onClick={() => onEmailMe(true)}>{words.email}</button>)}
    </div>
  );
}

/** The way back for someone who already answered: their account, their device, or their private link. */
function AlreadyAnswered({ login }: { login: string | null }) {
  return (
    <div className="signin-box">
      <p>Already answered?</p>
      {login && <a href={login}>Log in</a>}
      <p>{login ? 'Without an account, open' : 'Open'} this link on the device you answered from, or use your private link.</p>
    </div>
  );
}

/**
 * A fixed or locked date's one-tap answer (DATE-04, PRD *Group link*): **Count me in** or
 * **Can’t make it**, for the whole Venture (D6). Once answered, the chosen one is sky with a
 * check and reads as pressed; tapping the other changes the answer until RSVP by.
 */
function RsvpButtons({ value, party, disabled, onAnswer }: { party: number; value: Rsvp | null; disabled: boolean; onAnswer: (answer: Rsvp) => void }) {
  const button = (answer: Rsvp, label: string) => {
    const leads = value ? value === answer : answer === 'in';
    return (
      <button type="button" className={`${leads ? 'signin-primary' : 'signin-secondary'}${value === answer ? ' is-chosen' : ''}`} disabled={disabled}
        aria-pressed={value ? value === answer : undefined} onClick={() => onAnswer(answer)}>
        {value === answer && <Check size={20} strokeWidth={2.6} aria-hidden="true" />}{label}
      </button>
    );
  };
  return <div className="invite-rsvp">{button('in', party > 1 ? 'Count us in' : 'Count me in')}{button('out', 'Can’t make it')}</div>;
}

/**
 * The confirmation under the buttons once an answer saves. ifcancan sends the Planner no message,
 * so it says only what is true: the answer is saved where the Planner sees it (**Who**, **Review
 * dates**). It scrolls into view because on a phone the first answer redraws the form above it.
 */
function SavedNote({ saved, party, planner }: { party: number; saved: SavedAnswer; planner: string }) {
  const note = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    note.current?.scrollIntoView?.({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [saved]);
  const what = saved === 'in' ? (party > 1 ? `all ${party} are in` : 'you’re in') : saved === 'out' ? 'you can’t make it' : 'your answer';
  return (
    <p ref={note} className="invite-saved" role="status">
      <CircleCheck size={20} aria-hidden="true" />
      <span><strong>Saved.</strong> {planner} can see {what}.</span>
    </p>
  );
}

/**
 * The page the group link opens (M2 part 4, CREW-01, CREW-02, CREW-04, CREW-06): the wordmark,
 * the Venture's slide, the question, the name and the calendar or RSVP, then **Log in or sign up**. The first
 * answer joins; the private token it returns stays in this browser, and the private link
 * carries it to another device in the address's fragment, which never reaches a server.
 */
export function InvitePage({ token }: { token: string }) {
  return <InvitationScreen key={token} token={token} />;
}

function InvitationScreen({ token }: { token: string }) {
  const {
    party, savedParty, room, changeParty,
    cloud, signedIn, phase, name, nameTaken, days, rsvp, error, busy, invite, planner, closed, saved, spot, plan, helping, help,
    changeName, setDraftDays, submit, askForSpot, askAfterLogin, emailMe, keepAfterLogin, keepPlan, held, erased, deleteAnswer, answerAgain,
  } = useInvitationResponse(token);
  const { signInWithGoogle } = useStoreActions();
  const [copied, setCopied] = useState(false);
  const answered = phase.kind === 'answered';
  const size = invite && room !== null && !(answered && (phase.changesClosed || (invite.dated && !invite.rsvpOpen)))
    && <PartySize value={party} room={room} planner={sentence(planner)} addSpots={invite.ventureId ? href({ page: 'trip', id: invite.ventureId, tab: 'who' }) : undefined} dates={!invite.dated} answered={answered} unsaved={answered && party !== savedParty} disabled={busy} onChange={changeParty} />;
  const back = `/invite/${encodeURIComponent(token)}`;

  // The page's own title is the chat's line under the preview (dates and deadline, PRD v0.54);
  // once the invitation opens, the browser tab names the Venture.
  const title = phase.kind === 'ready' || phase.kind === 'answered' ? phase.invite.title : null;
  useEffect(() => {
    document.title = title ? `${title} · ifcancan` : 'ifcancan';
    return () => { document.title = APP_TITLE; };
  }, [title]);

  const letBackIn = phase.kind === 'answered' && !!phase.invite.letBackIn && phase.invite.rsvpOpen;

  // Let in after RSVP by: that deadline has passed, and this person can answer until the start.
  const letInLate = phase.kind === 'ready' && spot?.status === 'ready' && !!phase.invite.dated && !phase.invite.rsvpOpen;

  const google = () => void signInWithGoogle(`${window.location.origin}${href({ page: 'login', next: back })}`);
  const account = cloud.mode === 'on' ? cloud.account : null;
  // An account that never finished signing up goes through the log in screen, which asks its name.
  const needsLogin = !signedIn || account === null || (!!account && !account.displayName);
  const asked = spot?.status === 'asked';
  const missedRsvp = !!closed?.lapsed;
  const asking: Asking = missedRsvp ? 'back' : closed?.limit ? 'spot' : 'in';
  const canAsk = !invite?.ventureId && (missedRsvp ? !!invite?.canAskBack : !!closed && !!invite?.canAsk);

  // An answer sent without a name goes back to the name field, which the message describes.
  const nameField = useRef<HTMLInputElement>(null);
  const nameMissing = phase.kind === 'ready' && !!error && !name.trim();
  useEffect(() => { if (nameMissing) nameField.current?.focus(); }, [nameMissing]);

  function sendDays(event: FormEvent) {
    event.preventDefault();
    if (invite && !invite.dated) void submit({ days });
  }

  async function copyManageLink(privateToken: string) {
    const url = `${window.location.origin}${href({ page: 'invite', token })}#r=${privateToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt('Copy your private link', url);
    }
  }

  if (erased) return <Shell><AnswerDeleted planner={planner} onAgain={erased.canAnswer ? answerAgain : null} /></Shell>;
  if (invite?.cancelled && !invite.title) return <Shell><BareNotice /></Shell>;

  // Whoever holds a guest's private link can delete that answer, whatever has happened to the Venture (CREW-15).
  const guestToken = phase.kind === 'answered' ? (phase.invite.mine ? null : phase.token) : phase.kind === 'ready' && !invite?.mine ? held : null;
  const deleteOwn = guestToken ? <DeleteAnswer planner={planner} onDelete={() => deleteAnswer(guestToken)} />
    : phase.kind === 'ready' && !invite?.ventureId && !signedIn ? <LostLink /> : null;

  if (invite?.cancelled) return (
    <Shell>
      <Cancelled invite={invite} />
      {deleteOwn}
      {invite.ventureId && <YourVenture id={invite.ventureId} />}
    </Shell>
  );

  return (
    <Shell>
        {phase.kind === 'loading' && !error && <p className="signin-note" role="status">Opening the invitation…</p>}
        {phase.kind === 'missing' && (
          <div className="signin-form">
            <h1>This invitation isn’t available</h1>
            <p className="signin-hint">Ask whoever sent it for a new link.</p>
          </div>
        )}
        {invite && <Asked invite={invite} token={token} closed={closed ? departedTitle(invite, closed.limit, !!closed.lapsed, asked) : null} answered={phase.kind === 'answered'} showDeadline={!closed && !letBackIn && !letInLate} />}
        {invite?.ventureId && (
          <YourVenture id={invite.ventureId} />
        )}
        {closed && asked && (
          <AskedForSpot asking={asking} spot={spot} planner={planner} email={(cloud.mode === 'on' && cloud.user?.email) || 'you'} busy={busy} error={error}
            onEmailMe={(wanted) => void emailMe(wanted)} />
        )}
        {invite && closed && !asked && (
          <Departed invite={invite} limit={closed.limit} lapsed={closed.lapsed} planner={planner}>
            {canAsk && <AskForSpot asking={asking} planner={planner} busy={busy} error={error}
                login={needsLogin ? href({ page: 'login', next: back }) : null}
                onGoogle={!signedIn && cloud.mode === 'on' && cloud.google ? () => { askAfterLogin(); google(); } : null}
                onLogin={askAfterLogin} onAsk={() => void askForSpot()} />}
          </Departed>
        )}
        {invite && closed && !closed.lapsed && !invite.ventureId && invite.state !== 'not_open' && !asked && (
          <AlreadyAnswered login={cloud.mode === 'on' && !signedIn && !canAsk ? href({ page: 'login', next: back }) : null} />
        )}
        {phase.kind === 'answered' && (
          <form className="signin-form invite-answer" onSubmit={sendDays}>
            <p className="invite-responding" role="status">Responding as <strong>{phase.name}{savedParty > 1 && ` + ${savedParty - 1}`}</strong></p>
            {phase.invite.dated ? <>
              {letBackIn && <p className="signin-hint">{rsvp ? 'You can change your answer until it starts.' : `${sentence(planner)} let you back in. You can answer until it starts.`}</p>}
              {error && <p className="signin-error" role="alert">{error}</p>}
              {size}<RsvpButtons party={party} value={party === savedParty ? rsvp : null} disabled={busy || phase.changesClosed || !phase.invite.rsvpOpen} onAnswer={(a) => void submit({ rsvp: a })} />
            </> : <>
              {!!phase.newRuns?.length && !phase.changesClosed && <p className="invite-new-dates">
                <strong>{sentence(planner)} added {listed.format(phase.newRuns.map((r) => whole(runText(r))))}.</strong> Do those work for you?
              </p>}
              {size}
              <CrewCalendar runs={phase.invite.runs} selected={days} onChange={setDraftDays} readOnly={phase.changesClosed} />
              {error && <p className="signin-error" role="alert">{error}</p>}
              <button type="submit" className="signin-primary" disabled={busy || phase.changesClosed}>{busy ? 'Saving…' : 'Save my answer'}</button>
              <button type="button" className="signin-secondary" disabled={busy || phase.changesClosed} onClick={() => void submit({ days: [] })}>None of these work</button>
            </>}
            {saved && <SavedNote party={party} saved={saved} planner={invite?.planner || 'The Planner'} />}
            {rsvp === 'in' && !started(phase.invite) && <AddToCalendar token={token} />}
            {/* An account's own answer opens wherever they log in, so only a guest's has anything to keep. */}
            {phase.token && !phase.invite.mine && (
              <div className="signin-box">
                <p>Keep this private link to change your answer on another device.</p>
                <button type="button" className="invite-link" onClick={() => void copyManageLink(phase.token!)}>
                  {copied ? 'Copied' : 'Copy your private link'}
                </button>
                {deleteOwn}
              </div>
            )}
          </form>
        )}
        {phase.kind === 'answered' && !rsvp && <InviteReminders invite={phase.invite} token={token} answered={!phase.invite.dated} />}
        {/* The Planner already plans it, so their own answer isn't asked to help. */}
        {phase.kind === 'answered' && !invite?.ventureId && phase.token && !phase.invite.mine && rsvp !== 'out' && cloud.mode === 'on' && (
          <HelpPlanGuest login={signedIn ? null : href({ page: 'login', next: back })} onLogin={keepAfterLogin} onKeep={() => void keepPlan()} busy={busy} />
        )}
        {phase.kind === 'answered' && !invite?.ventureId && plan && (helping?.help === 'ask' || helping?.help === 'asked') && (
          <HelpPlanAsk asked={helping.help === 'asked'} planner={planner} onAsk={() => help((api) => api.askToHelp(token))} />
        )}
        {phase.kind === 'answered' && plan && <CrewPlan plan={plan} dated={phase.invite.dated} planner={planner} ideas={helping?.ideas} nights={phase.invite.lengthNights}
          helping={helping?.help === 'yes' ? { onAdd: (idea) => help((api) => api.addIdea(token, idea)), onRemove: (id) => help((api) => api.removeIdea(id)) } : undefined} />}
        {phase.kind === 'ready' && !closed && (
          <form className="signin-form invite-answer" onSubmit={sendDays} noValidate>
            {spot?.status === 'ready' && (
              <p className="invite-saved" role="status">
                <CircleCheck size={20} aria-hidden="true" />
                {letInLate ? <span><strong>{sentence(planner)} let you in.</strong> You can answer until it starts.</span>
                  : <span><strong>There’s room for you.</strong> {sentence(planner)} made a spot. Answer to take it.</span>}
              </p>
            )}
            <div className="signin-field">
              <label htmlFor="invite-name">Give {planner} your name</label>
              <input id="invite-name" ref={nameField} value={name} maxLength={60} autoComplete="given-name"
                onChange={(e) => changeName(e.target.value)}
                aria-invalid={nameMissing || undefined}
                aria-describedby={nameMissing ? 'invite-error' : nameTaken ? 'invite-name-taken' : undefined} />
              {nameTaken && (
                <p id="invite-name-taken" className="signin-hint" role="status">
                  Someone in this Crew is already called {name.trim()}. Add an initial, such as {name.trim()} {'B.'}, or keep it and send.
                </p>
              )}
            </div>
            {phase.invite.dated ? <>
              {error && <p id="invite-error" className="signin-error" role="alert">{error}</p>}
              {size}<RsvpButtons party={party} value={null} disabled={busy} onAnswer={(a) => void submit({ rsvp: a })} />
            </> : <>
              {size}
              <CrewCalendar runs={phase.invite.runs} selected={days} onChange={setDraftDays} />
              {error && <p id="invite-error" className="signin-error" role="alert">{error}</p>}
              <button type="submit" className="signin-primary" disabled={busy || days.length === 0}>{busy ? 'Sending…' : 'Send my answer'}</button>
              <button type="button" className="signin-secondary" disabled={busy} onClick={() => void submit({ days: [] })}>None of these work</button>
            </>}
            <AgreeNote doing="answering" />
          </form>
        )}
        {phase.kind === 'ready' && !closed && !signedIn && (
          <p className="invite-account"><a href={href({ page: 'login', next: back })}>Log in or sign up</a></p>
        )}
        {phase.kind === 'ready' && !closed && <InviteReminders invite={phase.invite} token={token} answered={false} />}
        {phase.kind === 'ready' && deleteOwn}
        {error && phase.kind === 'loading' && <p className="signin-error" role="alert">{error}</p>}
    </Shell>
  );
}
