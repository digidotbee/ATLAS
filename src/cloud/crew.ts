/**
 * The Crew side of the group link (M2 part 4, CREW-01, CREW-02, CREW-04). Guests act only
 * through these database functions; the group token reads preview-safe fields and joins, and the
 * private response token, kept in this browser, changes the member's own answer.
 */

export type JoinState = 'open' | 'full' | 'closed' | 'not_open';

export interface Invitation {
  title: string;
  /** The Planner's first name, or empty before they've added one. */
  planner: string;
  timeZone: string;
  lengthNights: number | null;
  optInBy: string | null;
  state: JoinState;
  limit: number | null;
  /** The proposed dates, one unbroken run each, in order. */
  runs: { start: string; end: string }[];
  /** The signed-in account's own entry, if it has one. */
  mine: { name: string; days: string[] } | null;
}

export type JoinResult =
  | { outcome: 'joined'; membershipId: string; token: string }
  | { outcome: 'updated'; membershipId: string }
  | { outcome: 'full'; limit: number }
  | { outcome: 'closed' }
  | { outcome: 'not_open' };

export interface MyResponse {
  name: string;
  status: 'active' | 'removed' | 'lapsed';
  days: string[];
}

/** One active member as the Planner sees them on **Who** (CREW-05, CREW-09). */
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
}

export interface CrewApi {
  invitation(groupToken: string): Promise<Invitation | null>;
  nameInUse(groupToken: string, name: string): Promise<boolean>;
  joinVenture(input: { groupToken: string; name: string; days: string[]; requestKey: string }): Promise<JoinResult>;
  submitAvailability(token: string, days: string[]): Promise<{ outcome: 'updated' | 'closed' | 'removed' }>;
  myResponse(token: string): Promise<MyResponse | null>;
  /** The Planner's Crew list: members who logged in first, then everyone else, by when they joined. */
  crewRoster(ventureId: string): Promise<CrewMember[]>;
  /** Frees the member's spot and revokes their private response access (CREW-05). */
  removeFromCrew(memberId: string): Promise<void>;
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

export function invitationFrom(raw: Record<string, unknown> | null): Invitation | null {
  if (!raw) return null;
  const mine = raw.mine as { name: string; days: string[] } | null;
  return {
    title: String(raw.title ?? ''),
    planner: String(raw.planner ?? ''),
    timeZone: String(raw.time_zone ?? 'UTC'),
    lengthNights: typeof raw.length_nights === 'number' ? raw.length_nights : null,
    optInBy: typeof raw.opt_in_by === 'string' ? raw.opt_in_by : null,
    state: raw.state as JoinState,
    limit: typeof raw.limit === 'number' ? raw.limit : null,
    runs: (raw.runs as { start: string; end: string }[]) ?? [],
    mine: mine ? { name: mine.name, days: mine.days ?? [] } : null,
  };
}

export function joinResultFrom(raw: Record<string, unknown>): JoinResult {
  switch (raw.outcome) {
    case 'joined': return { outcome: 'joined', membershipId: String(raw.membership_id), token: String(raw.token) };
    case 'updated': return { outcome: 'updated', membershipId: String(raw.membership_id) };
    case 'full': return { outcome: 'full', limit: Number(raw.limit) };
    case 'closed': return { outcome: 'closed' };
    default: return { outcome: 'not_open' };
  }
}
