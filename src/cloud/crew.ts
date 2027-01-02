/**
 * The Crew side of the group link (M2 part 4, CREW-01, CREW-02, CREW-04). Guests act only
 * through these database functions; the group token reads preview-safe fields and joins, and the
 * private response token, kept in this browser, changes the member's own answer.
 */

export type JoinState = 'open' | 'full' | 'closed' | 'not_open';

/** Count me in (`in`) or Can't make it (`out`), for the whole fixed or locked date (DATE-04, D6). */
export type Rsvp = 'in' | 'out';

/** Why joining closed: Opt in by passed with no date set yet, or a fixed or locked date's RSVP by (DATE-02, DATE-04). */
export type ClosedReason = 'cutoff' | 'rsvp';

/** An unbroken run of days. */
export interface DayRun { start: string; end: string }

export interface Invitation {
  title: string;
  /** The Planner's first name, or empty before they've added one. */
  planner: string;
  timeZone: string;
  lengthNights: number | null;
  optInBy: string | null;
  state: JoinState;
  limit: number | null;
  /** The most people a new answer can cover, this visitor included (CREW-06). Missing on a database from before it. */
  room?: number;
  /** Set when `state` is closed. */
  closedReason?: ClosedReason | null;
  /** The proposed dates, one unbroken run each, in order. */
  runs: { start: string; end: string }[];
  /** A fixed or locked date, answered with an RSVP instead of the calendar (DATE-04). */
  dated: { start: string; end: string } | null;
  /** When RSVPs close: RSVP by, or the start when it was never set. */
  rsvpBy: string | null;
  /** Whether the dated Venture still takes RSVPs. */
  rsvpOpen: boolean;
  /** The signed-in account's own entry, if it has one. */
  mine: { name: string; days: string[]; rsvp: Rsvp | null; rsvpOpen?: boolean; letBackIn?: boolean; newRuns?: DayRun[]; party?: number; room?: number } | null;
  /** The signed-in account missed RSVP by, and the Planner hasn't let it back in (CREW-08). */
  lapsed?: boolean;
  /** The Venture is full, or its date is set and it hasn't started, so a visitor can ask to join (CREW-04). */
  canAsk?: boolean;
  /** Someone who missed RSVP by can still ask to come back, until the Venture starts (CREW-08). */
  canAskBack?: boolean;
  /** Set only for the Planner's own account, which gets **Open Plan Board**. */
  ventureId?: string | null;
  /** The Planner cancelled it: no plan, no answers, only what it was (CREW-13). */
  cancelled?: boolean;
  /** The card's photo, by its ID, which the invitation's address turns into a picture (CREW-07). */
  photo?: string;
}

/**
 * Where an account's **Ask for a spot** stands: `ready` once the Planner has made room for them.
 * `notified` says ifcancan emailed the Planner; `emailMe` is this person's choice to hear back.
 */
export interface SpotRequest { status: 'asked' | 'ready'; notified: boolean; emailMe: boolean }

/** Someone who asked for a spot, as the Planner sees them; `made` once **Make room** holds one, `emailed` if they were told, `back` for someone who missed RSVP by. */
export interface CrewSpotRequest { id: string; name: string; made: boolean; emailed: boolean; back?: boolean }

/**
 * Who asked, first come first, and whether they can still be let in (CREW-05). `late` says joining has
 * closed (RSVP by passed), so only the Planner's OK brings someone new in.
 */
export interface CrewSpotRequests { open: boolean; late?: boolean; requests: CrewSpotRequest[] }

/**
 * Notices in the app. `asked` is one of the Planner's Ventures with requests waiting: how many, who
 * asked first, and `back` when all of them missed RSVP by. `letIn` is a Venture this account was let into
 * and hasn't answered yet, `back` when it was let back in.
 */
export interface Notices {
  asked: { ventureId: string; title: string; count: number; name: string; back: boolean }[];
  letIn: { token: string; title: string; planner: string; back: boolean }[];
}

/** More people than there are spots left, so nothing was saved; `room` is how many would fit (CREW-04). */
export interface Crowded { outcome: 'crowded'; room: number }

export type JoinResult =
  | { outcome: 'joined'; membershipId: string; token: string }
  | { outcome: 'updated'; membershipId: string }
  | { outcome: 'full'; limit: number }
  | Crowded
  | { outcome: 'closed' }
  | { outcome: 'lapsed' }
  | { outcome: 'not_open' };

export interface MyResponse {
  name: string;
  status: 'active' | 'removed' | 'lapsed';
  days: string[];
  rsvp: Rsvp | null;
  /** Whether this person can still RSVP; someone let back in can until the start (CREW-08). */
  rsvpOpen?: boolean;
  letBackIn?: boolean;
  /** Days proposed since this answer, while voting (DATE-02). */
  newRuns?: DayRun[];
  /** How many people the answer covers, and the most it could (CREW-06). */
  party?: number;
  room?: number;
}

/** Something the Planner has decided. `day` counts from 0; null is **Whole Venture**. */
export interface CrewPlanItem {
  day: number | null;
  name: string;
  /** HH:mm in the Venture's time zone. */
  time?: string;
  /** A part of the day instead of an exact time. */
  part?: string;
  /** Only a place the Planner said is public. */
  place?: string;
  /** The place is someone's home, which is all the Crew learns about it here. */
  home?: boolean;
  /** Marked **Booked**, which only the Planner's own view of a cancelled Venture says. */
  booked?: boolean;
}

/** The plan as someone who answered sees it (D6): what's decided, what to bring and the shared note. */
export interface CrewPlan {
  items: CrewPlanItem[];
  bring: { name: string; quantity: number }[];
  feel: string;
  avoid: string;
  notes: string;
}

/**
 * Someone's idea for the plan (BOARD-02). `when` is a part of the day or HH:mm, and null with no day.
 * `by` is a first name for the Crew, and the name on **Who** for the Planner.
 */
export interface CrewIdea { id: string; day: number | null; when: string | null; name: string; url: string | null; by: string; mine?: boolean }

/**
 * Helping plan (CREW-03): the ideas, and where this person stands. `help` is null without an account's own
 * answer. After **Not now** it still reads `asked`, because the member isn't told.
 */
export interface CrewIdeas { help: 'ask' | 'asked' | 'yes' | null; ideas: CrewIdea[] }

/** What someone types into **Add an idea**; the browser makes the ID, so a repeated send is one idea. */
export type NewIdea = Pick<CrewIdea, 'id' | 'day' | 'when' | 'name' | 'url'>;

/** One member as the Planner sees them on **Who** (CREW-05, CREW-09). */
export interface CrewMember {
  id: string;
  /** The account's own name for members who logged in, otherwise the name they entered. */
  name: string;
  loggedIn: boolean;
  /** A short-lived signed address of the account's photo, or null. */
  photoUrl: string | null;
  /** False only before a first answer is saved; an answer with no days is None of these work. */
  answered: boolean;
  days: string[];
  /** The Planner has proposed days since this answer (DATE-02). */
  outdated?: boolean;
  /** How many people this answer covers, this member included. */
  party?: number;
  /** The member's RSVP to a fixed or locked date, or null while pending. */
  rsvp: Rsvp | null;
  /** **Didn't respond**: RSVP by passed without an answer, so they hold no spot (CREW-08). */
  lapsed?: boolean;
  /** The Planner let them back in after RSVP by; they can RSVP until the start. */
  letBackIn?: boolean;
  /** The Planner approved them to see home addresses in this Venture (BOARD-06). */
  seesHomes?: boolean;
  /** They asked to help plan (`asked`), do (`yes`), or were told **Not now** (`declined`) (CREW-03). */
  help?: 'asked' | 'yes' | 'declined' | null;
}

/** **Let back in**: done, no spot free under Max crew opt-ins, or the Venture has started. */
export type LetBackInResult = { outcome: 'let_in' } | { outcome: 'full'; limit: number } | { outcome: 'started' };

/** Taps counted for the pilot (D15): what was tapped, in which Venture and when, never who tapped. */
export type Tap = 'subscribe_tapped' | 'add_to_calendar_tapped' | 'reminder_tapped';

export interface CrewApi {
  invitation(groupToken: string): Promise<Invitation | null>;
  nameInUse(groupToken: string, name: string): Promise<boolean>;
  joinVenture(input: { groupToken: string; name: string; days: string[]; requestKey: string; party: number }): Promise<JoinResult>;
  submitAvailability(token: string, days: string[], party: number): Promise<{ outcome: 'updated' | 'closed' | 'removed' } | Crowded>;
  /** A first RSVP from the group link joins, as a first answer does (DATE-04, CREW-04). */
  rsvpVenture(input: { groupToken: string; name: string; answer: Rsvp; requestKey: string; party: number }): Promise<JoinResult>;
  /** A later RSVP with the private response token. */
  submitRsvp(token: string, answer: Rsvp, party: number): Promise<{ outcome: 'updated' | 'closed' | 'lapsed' | 'removed' } | Crowded>;
  myResponse(token: string): Promise<MyResponse | null>;
  /** **Delete my answer** (CREW-15), with the private link: `gone` when nothing is left behind it. */
  deleteAnswer(token: string): Promise<{ outcome: 'deleted' | 'gone' }>;
  /** The decided plan, for someone who answered and isn't **Can’t make it**; null for anyone else (D6). */
  crewPlan(groupToken: string, responseToken?: string | null): Promise<CrewPlan | null>;
  /** The ideas and this person's place in planning, for whoever sees the plan; null for anyone else. */
  crewIdeas(groupToken: string, responseToken?: string | null): Promise<CrewIdeas | null>;
  /** **Ask to help plan** (CREW-03), signed in. Asking again changes nothing. */
  askToHelp(groupToken: string): Promise<void>;
  addIdea(groupToken: string, idea: NewIdea): Promise<void>;
  /** Takes back this account's own idea. */
  removeIdea(ideaId: string): Promise<void>;
  /** Lets a member who logged in help plan, asked or not, or takes it back (CREW-03). */
  setHelpsPlan(memberId: string, allowed: boolean): Promise<void>;
  /** The ideas still waiting for the Planner. */
  plannerIdeas(ventureId: string): Promise<CrewIdea[]>;
  /** **Set aside**, or undoing it. */
  setIdeaAside(ideaId: string, aside: boolean): Promise<void>;
  /**
   * Links a guest's answer to the signed-in account (CREW-01): `answered` when the account already has
   * its own answer here, `gone` when this one isn't theirs to take.
   */
  keepResponse(groupToken: string, responseToken: string): Promise<{ outcome: 'kept' | 'answered' | 'gone' }>;
  /** The Planner's Crew list, people who didn't respond included: members who logged in first, then by when they joined. */
  crewRoster(ventureId: string, options?: { photos?: boolean }): Promise<CrewMember[]>;
  /** Frees the member's spot and revokes their private response access (CREW-05). */
  removeFromCrew(memberId: string): Promise<void>;
  /** A new secret address for the Planner's own calendar (CREW-12). */
  plannerCalendar(ventureId: string): Promise<string>;
  /** Counts a tap during the pilot. It never fails: whatever was tapped works without it. */
  recordTap(groupToken: string, tap: Tap): Promise<void>;
  /** Makes a lapsed member active again with their earlier answers and private access (CREW-08). */
  letBackIn(memberId: string): Promise<LetBackInResult>;
  /** Approves a member to see home addresses, or takes it back (BOARD-06). */
  setSeesHomes(memberId: string, allowed: boolean): Promise<void>;
  /**
   * **Ask for a spot** (CREW-04), or to come back after missing RSVP by (CREW-08), signed in: `open`
   * when they can answer after all. `responseToken` is the private link of a guest's earlier answer.
   */
  askForSpot(groupToken: string, responseToken?: string | null): Promise<{ outcome: 'asked' | 'open' | 'closed' }>;
  /** This account's request, or null. */
  spotRequest(groupToken: string): Promise<SpotRequest | null>;
  /** **Email me if there’s room**, or taking that back. */
  emailMeAboutSpot(groupToken: string, wanted: boolean): Promise<void>;
  crewSpotRequests(ventureId: string): Promise<CrewSpotRequests>;
  /** **Make room** (CREW-05), raising the limit by one unless a spot is free: holds it, or lets someone back in. */
  makeRoom(requestId: string): Promise<{ outcome: 'made'; limit: number; emailed?: boolean } | { outcome: 'closed' }>;
  /** **Not now**, or taking back a held spot; returns the limit, lower again if **Make room** raised it. */
  dismissSpotRequest(requestId: string): Promise<{ limit: number }>;
  /** What this account should see in the app: requests to answer, and answers to its own (CREW-04, CREW-05, CREW-08). */
  myNotices(): Promise<Notices>;
  /** Spots filled on each of the signed-in Planner's Ventures, by Venture ID. */
  crewCounts(): Promise<Record<string, number>>;
}

/** The private response token for a group link, kept only in this browser (CREW-02). */
const PREFIX = 'atlas:response:';
const KEY = (groupToken: string) => `${PREFIX}${groupToken}`;
export const savedResponseToken = (groupToken: string): string | null => {
  try {
    return localStorage.getItem(KEY(groupToken));
  } catch {
    return null;
  }
};
export const saveResponseToken = (groupToken: string, token: string): void => {
  try {
    localStorage.setItem(KEY(groupToken), token);
  } catch {
    // Private browsing can refuse storage; the private link still works.
  }
};

export const forgetResponseToken = (groupToken: string): void => {
  try {
    localStorage.removeItem(KEY(groupToken));
  } catch {
    // Nothing was kept.
  }
};
/** Every private link this browser holds. */
export function savedResponses(): { groupToken: string; token: string }[] {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX))
      .map((k) => ({ groupToken: k.slice(PREFIX.length), token: localStorage.getItem(k) ?? '' })).filter((r) => r.token);
  } catch {
    return [];
  }
}

/** A step someone chose by tapping a log in choice, kept only for this tab, so coming back signed in finishes it. */
const afterLogin = (step: string) => {
  const key = (groupToken: string) => `atlas:${step}:${groupToken}`;
  return {
    is: (groupToken: string): boolean => {
      try {
        return sessionStorage.getItem(key(groupToken)) !== null;
      } catch {
        return false;
      }
    },
    set: (groupToken: string, on: boolean): void => {
      try {
        if (on) sessionStorage.setItem(key(groupToken), '1');
        else sessionStorage.removeItem(key(groupToken));
      } catch {
        // Without storage, they tap once more when they're back.
      }
    },
  };
};
/** Logging in under **This Venture is full.** asks for the spot (CREW-04). */
export const { is: isAsking, set: setAsking } = afterLogin('asking');
/** Logging in to keep the plan links this browser's guest answer to the account (CREW-01). */
export const { is: isKeeping, set: setKeeping } = afterLogin('keeping');

export const rsvpFrom = (value: unknown): Rsvp | null => (value === 'in' || value === 'out' ? value : null);

export function invitationFrom(raw: Record<string, unknown> | null): Invitation | null {
  if (!raw) return null;
  const mine = raw.mine as { name: string; days: string[]; rsvp?: unknown; rsvp_open?: unknown; let_back_in?: unknown; new_runs?: DayRun[]; party?: number; room?: number } | null;
  const dated = raw.dated as { start: string; end: string } | null | undefined;
  return {
    title: String(raw.title ?? ''),
    planner: String(raw.planner ?? ''),
    timeZone: String(raw.time_zone ?? 'UTC'),
    lengthNights: typeof raw.length_nights === 'number' ? raw.length_nights : null,
    optInBy: typeof raw.opt_in_by === 'string' ? raw.opt_in_by : null,
    state: raw.state as JoinState,
    closedReason: raw.closed_reason === 'cutoff' || raw.closed_reason === 'rsvp' ? raw.closed_reason : null,
    limit: typeof raw.limit === 'number' ? raw.limit : null,
    ...(typeof raw.room === 'number' ? { room: raw.room } : {}),
    runs: (raw.runs as { start: string; end: string }[]) ?? [],
    dated: dated ? { start: dated.start, end: dated.end ?? dated.start } : null,
    rsvpBy: typeof raw.rsvp_by === 'string' ? raw.rsvp_by : null,
    rsvpOpen: raw.rsvp_open === true,
    mine: mine ? { name: mine.name, days: mine.days ?? [], rsvp: rsvpFrom(mine.rsvp),
      ...(typeof mine.rsvp_open === 'boolean' ? { rsvpOpen: mine.rsvp_open } : {}), letBackIn: mine.let_back_in === true, newRuns: mine.new_runs ?? [], party: mine.party, room: mine.room } : null,
    lapsed: raw.lapsed === true,
    canAsk: raw.can_ask === true,
    canAskBack: raw.can_ask_back === true,
    ventureId: typeof raw.venture_id === 'string' ? raw.venture_id : null,
    ...(raw.cancelled === true ? { cancelled: true } : {}),
  };
}

export function joinResultFrom(raw: Record<string, unknown>): JoinResult {
  switch (raw.outcome) {
    case 'joined': return { outcome: 'joined', membershipId: String(raw.membership_id), token: String(raw.token) };
    case 'updated': return { outcome: 'updated', membershipId: String(raw.membership_id) };
    case 'full': return { outcome: 'full', limit: Number(raw.limit) };
    case 'crowded': return { outcome: 'crowded', room: Number(raw.room) };
    case 'closed': return { outcome: 'closed' };
    case 'lapsed': return { outcome: 'lapsed' };
    default: return { outcome: 'not_open' };
  }
}
