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
