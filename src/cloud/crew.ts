/**
 * The Crew side of the group link (M2 part 4, CREW-01, CREW-02, CREW-04). Guests act only
 * through these database functions; the group token reads preview-safe fields and joins, and the
 * private response token, kept in this browser, changes the member's own answer.
 */

export type JoinState = 'open' | 'full' | 'closed' | 'not_open';

/** Count me in (`in`) or Can't make it (`out`), for the whole fixed or locked date (DATE-04, D6). */
export type Rsvp = 'in' | 'out';

/** Why joining closed: Opt in by passed, an early lock, or a fixed date's RSVP by (DATE-02, DATE-03). */
export type ClosedReason = 'cutoff' | 'lock' | 'rsvp';

export interface Invitation {
  title: string;
  /** The Planner's first name, or empty before they've added one. */
  planner: string;
  timeZone: string;
  lengthNights: number | null;
  optInBy: string | null;
  state: JoinState;
  limit: number | null;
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
  mine: { name: string; days: string[]; rsvp: Rsvp | null; rsvpOpen?: boolean; letBackIn?: boolean } | null;
  /** The signed-in account missed RSVP by, and the Planner hasn't let it back in (CREW-08). */
  lapsed?: boolean;
  /** The Venture is full, but joining is otherwise open, so a visitor can ask for a spot (CREW-04). */
  canAsk?: boolean;
  /** Someone who missed RSVP by can still ask to come back, until the Venture starts (CREW-08). */
  canAskBack?: boolean;
  /** Set only for the Planner's own account, which gets **Open Plan Board**. */
  ventureId?: string | null;
}

/**
 * Where an account's **Ask for a spot** stands: `ready` once the Planner has made room for them.
 * `notified` says ifcancan emailed the Planner; `emailMe` is this person's choice to hear back.
 */
export interface SpotRequest { status: 'asked' | 'ready'; notified: boolean; emailMe: boolean }

/** Someone who asked for a spot, as the Planner sees them; `made` once **Make room** holds one, `emailed` if they were told, `back` for someone who missed RSVP by. */
export interface CrewSpotRequest { id: string; name: string; made: boolean; emailed: boolean; back?: boolean }

/** Who asked, first come first, and whether joining is still open, so room can be made (CREW-05). */
export interface CrewSpotRequests { open: boolean; requests: CrewSpotRequest[] }

/**
 * Notices in the app. `asked` is one of the Planner's Ventures with requests waiting: how many, who
 * asked first, and `back` when all of them missed RSVP by. `letIn` is a Venture this account was let into
 * and hasn't answered yet, `back` when it was let back in.
 */
export interface Notices {
  asked: { ventureId: string; title: string; count: number; name: string; back: boolean }[];
  letIn: { token: string; title: string; planner: string; back: boolean }[];
}

export type JoinResult =
  | { outcome: 'joined'; membershipId: string; token: string }
  | { outcome: 'updated'; membershipId: string }
  | { outcome: 'full'; limit: number }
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
}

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
  /** The member's RSVP to a fixed or locked date, or null while pending. */
  rsvp: Rsvp | null;
  /** **Didn't respond**: RSVP by passed without an answer, so they hold no spot (CREW-08). */
  lapsed?: boolean;
  /** The Planner let them back in after RSVP by; they can RSVP until the start. */
  letBackIn?: boolean;
  /** The Planner approved them to see home addresses in this Venture (BOARD-06). */
  seesHomes?: boolean;
}

/** **Let back in**: done, no spot free under Max crew opt-ins, or the Venture has started. */
export type LetBackInResult = { outcome: 'let_in' } | { outcome: 'full'; limit: number } | { outcome: 'started' };

export interface CrewApi {
  invitation(groupToken: string): Promise<Invitation | null>;
  nameInUse(groupToken: string, name: string): Promise<boolean>;
  joinVenture(input: { groupToken: string; name: string; days: string[]; requestKey: string }): Promise<JoinResult>;
  submitAvailability(token: string, days: string[]): Promise<{ outcome: 'updated' | 'closed' | 'removed' }>;
  /** A first RSVP from the group link joins, as a first answer does (DATE-04, CREW-04). */
  rsvpVenture(input: { groupToken: string; name: string; answer: Rsvp; requestKey: string }): Promise<JoinResult>;
  /** A later RSVP with the private response token. */
  submitRsvp(token: string, answer: Rsvp): Promise<{ outcome: 'updated' | 'closed' | 'lapsed' | 'removed' }>;
  myResponse(token: string): Promise<MyResponse | null>;
  /** The Planner's Crew list, people who didn't respond included: members who logged in first, then by when they joined. */
  crewRoster(ventureId: string): Promise<CrewMember[]>;
  /** Frees the member's spot and revokes their private response access (CREW-05). */
  removeFromCrew(memberId: string): Promise<void>;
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
const KEY = (groupToken: string) => `atlas:response:${groupToken}`;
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
    // Private browsing can refuse storage; the Manage my response link still works.
  }
};

/**
 * Set when someone taps a log in choice under **This Venture is full.**, so coming back signed in
 * asks for the spot without another tap (CREW-04). It lasts only for this tab.
 */
const ASKING = (groupToken: string) => `atlas:asking:${groupToken}`;
export const isAsking = (groupToken: string): boolean => {
  try {
    return sessionStorage.getItem(ASKING(groupToken)) !== null;
  } catch {
    return false;
  }
};
export const setAsking = (groupToken: string, asking: boolean): void => {
  try {
    if (asking) sessionStorage.setItem(ASKING(groupToken), '1');
    else sessionStorage.removeItem(ASKING(groupToken));
  } catch {
    // Without storage, they tap Ask for a spot once they're back.
  }
};

export const rsvpFrom = (value: unknown): Rsvp | null => (value === 'in' || value === 'out' ? value : null);

export function invitationFrom(raw: Record<string, unknown> | null): Invitation | null {
  if (!raw) return null;
  const mine = raw.mine as { name: string; days: string[]; rsvp?: unknown; rsvp_open?: unknown; let_back_in?: unknown } | null;
  const dated = raw.dated as { start: string; end: string } | null | undefined;
  return {
    title: String(raw.title ?? ''),
    planner: String(raw.planner ?? ''),
    timeZone: String(raw.time_zone ?? 'UTC'),
    lengthNights: typeof raw.length_nights === 'number' ? raw.length_nights : null,
    optInBy: typeof raw.opt_in_by === 'string' ? raw.opt_in_by : null,
    state: raw.state as JoinState,
    closedReason: raw.closed_reason === 'cutoff' || raw.closed_reason === 'lock' || raw.closed_reason === 'rsvp' ? raw.closed_reason : null,
    limit: typeof raw.limit === 'number' ? raw.limit : null,
    runs: (raw.runs as { start: string; end: string }[]) ?? [],
    dated: dated ? { start: dated.start, end: dated.end ?? dated.start } : null,
    rsvpBy: typeof raw.rsvp_by === 'string' ? raw.rsvp_by : null,
    rsvpOpen: raw.rsvp_open === true,
    mine: mine ? { name: mine.name, days: mine.days ?? [], rsvp: rsvpFrom(mine.rsvp),
      ...(typeof mine.rsvp_open === 'boolean' ? { rsvpOpen: mine.rsvp_open } : {}), letBackIn: mine.let_back_in === true } : null,
    lapsed: raw.lapsed === true,
    canAsk: raw.can_ask === true,
    canAskBack: raw.can_ask_back === true,
    ventureId: typeof raw.venture_id === 'string' ? raw.venture_id : null,
  };
}

export function joinResultFrom(raw: Record<string, unknown>): JoinResult {
  switch (raw.outcome) {
    case 'joined': return { outcome: 'joined', membershipId: String(raw.membership_id), token: String(raw.token) };
    case 'updated': return { outcome: 'updated', membershipId: String(raw.membership_id) };
    case 'full': return { outcome: 'full', limit: Number(raw.limit) };
    case 'closed': return { outcome: 'closed' };
    case 'lapsed': return { outcome: 'lapsed' };
    default: return { outcome: 'not_open' };
  }
}
