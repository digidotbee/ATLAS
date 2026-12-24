/** An in-memory CloudRepo for unit tests: one account's rows, as the server would keep them. */
import type { Trip } from '../domain/types';
import type { CrewMember, Invitation, Rsvp } from './crew';
import { CloudError, PROFILE_NAME_MAX, type AccountProfile, type CloudRepo, type CloudUser } from './repo';
import { importRow, rowToTrip, tripToRow, type VentureImport, type VentureRow } from './ventures';

export interface FakeRepo extends CloudRepo {
  rows: Map<string, VentureRow>;
  /** What each import wrote, by server ID, brief and legacy ID included. */
  imports: Map<string, VentureImport>;
  sentCodes: string[];
  calls: string[];
  /** Makes the next save or launch fail, as a dropped connection would. */
  failNext: boolean;
  /** Each account's profile; photos are stored as `blob:<size>` addresses. */
  profiles: Map<string, AccountProfile>;
  /** What the next code sign-in returns, to stand in for a Google account's suggestions. */
  nextUser: Partial<CloudUser> | null;
  /** Invitations by group token, with the members who joined through them. */
  crew: Map<string, { invitation: Invitation; members: { id: string; token: string; name: string; days: string[]; requestKey: string; rsvp?: Rsvp | null; lapsed?: boolean; letBackIn?: boolean }[] }>;
  /** The Planner's Crew list by Venture ID. */
  rosters: Map<string, CrewMember[]>;
}

export const FAKE_CODE = '123456';

export function fakeRepo(initialUser: CloudUser | null = null): FakeRepo {
  let user = initialUser;
  const listeners = new Set<(u: CloudUser | null) => void>();
  const toRow = (trip: Trip, launchedAt: string | null, createdAt: string): VentureRow => {
    const row = tripToRow(trip);
    const people = row.planning_headcount;
    const groupBudget = row.budget_amount === null ? null : row.budget_basis === 'per_person' ? row.budget_amount * people : row.budget_amount;
    return { ...row, group_token: trip.groupToken, group_budget: groupBudget, launched_at: launchedAt, created_at: createdAt, updated_at: new Date().toISOString() };
  };
  const repo: FakeRepo = {
    rows: new Map(),
    imports: new Map(),
    sentCodes: [],
    calls: [],
    failNext: false,
    profiles: new Map(),
    nextUser: null,
    crew: new Map(),
    rosters: new Map(),
    async currentUser() {
      return user;
    },
    onUserChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    async sendCode(email) {
      repo.calls.push(`sendCode ${email}`);
      repo.sentCodes.push(email);
    },
    async verifyCode(email, code) {
      repo.calls.push(`verifyCode ${email}`);
      if (code !== FAKE_CODE) throw new CloudError("That code didn't work: Token has expired or is invalid");
      user = { id: `user-${email}`, email, ...repo.nextUser };
      repo.nextUser = null;
      return user;
    },
    async signInWithGoogle(redirectTo) {
      repo.calls.push(`signInWithGoogle ${redirectTo}`);
    },
    async signOut() {
      repo.calls.push('signOut');
      user = null;
      listeners.forEach((fn) => fn(null));
    },
    async getAccountProfile() {
      repo.calls.push('getAccountProfile');
      if (!user) throw new CloudError('Not signed in');
      return repo.profiles.get(user.id) ?? null;
    },
    async saveAccountProfile({ displayName, photo }) {
      repo.calls.push(`saveAccountProfile ${displayName}`);
      if (!user) throw new CloudError('Sign in to save your name and photo.');
      if (repo.failNext) {
        repo.failNext = false;
        throw new CloudError("Couldn't save your name and photo: Failed to fetch");
      }
      const name = displayName.trim();
      if (!name || name.length > PROFILE_NAME_MAX) throw new CloudError('Enter your name.');
      const current = repo.profiles.get(user.id);
      const photoUrl = photo === 'keep' ? (current?.photoUrl ?? null) : photo === null ? null : `blob:${photo.size}`;
      const saved = { displayName: name, photoUrl };
      repo.profiles.set(user.id, saved);
      return saved;
    },
    async listVentures() {
      repo.calls.push('listVentures');
      if (!user) throw new CloudError('Not signed in');
      return [...repo.rows.values()].filter((r) => r.launched_at !== null).map(rowToTrip);
    },
    async launchVenture(trip) {
      repo.calls.push(`launchVenture ${trip.id}`);
      if (repo.failNext) {
        repo.failNext = false;
        throw new CloudError("Couldn't launch the Venture: Failed to fetch");
      }
      if (!repo.rows.has(trip.id)) repo.rows.set(trip.id, toRow(trip, new Date().toISOString(), new Date().toISOString()));
      return rowToTrip(repo.rows.get(trip.id)!);
    },
    async saveVenture(trip) {
      repo.calls.push(`saveVenture ${trip.id}`);
      if (repo.failNext) {
        repo.failNext = false;
        throw new CloudError("Couldn't save the Venture: Failed to fetch");
      }
      const existing = repo.rows.get(trip.id);
      if (!existing) throw new CloudError('Couldn’t save the Venture: it isn’t in your account any more.');
      const next = toRow(trip, existing.launched_at, existing.created_at);
      // Like the database (D7): a new fixed or locked date sends every RSVP back to pending.
      const when = (r: typeof next) => [r.schedule_start_date, r.schedule_end_date, r.schedule_start_time, r.schedule_end_time].join('|');
      if (when(existing) !== when(next)) {
        repo.rosters.set(trip.id, (repo.rosters.get(trip.id) ?? []).map((m) => ({ ...m, rsvp: null, letBackIn: false })));
      }
      // Like ventures_lock: decided once, as a date decision locks.
      next.open_after_lock = next.status === 'planning' && (existing.status === 'voting'
        ? (repo.rosters.get(trip.id) ?? []).length === 0 : existing.open_after_lock);
      repo.rows.set(trip.id, next);
      return rowToTrip(repo.rows.get(trip.id)!);
    },
    async deleteVenture(id) {
      repo.calls.push(`deleteVenture ${id}`);
      repo.rows.delete(id);
    },
    // The Crew side, enough for page tests: one Venture per group token in `crew`.
    async invitation(groupToken) {
      return repo.crew.get(groupToken)?.invitation ?? null;
    },
    async nameInUse(groupToken, name) {
      const v = repo.crew.get(groupToken);
      return !!v && v.members.some((m) => m.name.toLowerCase() === name.trim().toLowerCase());
    },
    async joinVenture({ groupToken, name, days, requestKey }) {
      repo.calls.push(`joinVenture ${name.trim()} ${days.join(',')}`);
      const v = repo.crew.get(groupToken);
      if (!v) throw new CloudError("Couldn't send your answer: Invitation not found");
      const again = v.members.find((m) => m.requestKey === requestKey);
      if (again) return { outcome: 'joined', membershipId: again.id, token: again.token };
      if (v.invitation.state !== 'open') return v.invitation.state === 'full'
        ? { outcome: 'full', limit: v.invitation.limit ?? 0 } : { outcome: v.invitation.state };
      if (!name.trim()) throw new CloudError("Couldn't send your answer: A name is required");
      const member = { id: `m${v.members.length + 1}`, token: `t${v.members.length + 1}`, name: name.trim(), days, requestKey };
      v.members.push(member);
      if (v.invitation.limit !== null && v.members.length >= v.invitation.limit) v.invitation.state = 'full';
      return { outcome: 'joined', membershipId: member.id, token: member.token };
    },
    async submitAvailability(token, days) {
      repo.calls.push(`submitAvailability ${days.join(',')}`);
      for (const v of repo.crew.values()) {
        const m = v.members.find((x) => x.token === token);
        if (m) { m.days = days; return { outcome: 'updated' }; }
      }
      throw new CloudError("Couldn't save your answer: Response link not found");
    },
    async rsvpVenture({ groupToken, name, answer, requestKey }) {
      repo.calls.push(`rsvpVenture ${name.trim()} ${answer}`);
      const v = repo.crew.get(groupToken);
      if (!v) throw new CloudError("Couldn't send your answer: Invitation not found");
      const again = v.members.find((m) => m.requestKey === requestKey);
      if (again?.lapsed) return { outcome: 'lapsed' };
      if (again) { again.rsvp = answer; return { outcome: 'joined', membershipId: again.id, token: again.token }; }
      if (v.invitation.state !== 'open') return v.invitation.state === 'full'
        ? { outcome: 'full', limit: v.invitation.limit ?? 0 } : { outcome: v.invitation.state };
      if (!name.trim()) throw new CloudError("Couldn't send your answer: A name is required");
      const member = { id: `m${v.members.length + 1}`, token: `t${v.members.length + 1}`, name: name.trim(), days: [], requestKey, rsvp: answer };
      v.members.push(member);
      if (v.invitation.limit !== null && v.members.length >= v.invitation.limit) v.invitation.state = 'full';
      return { outcome: 'joined', membershipId: member.id, token: member.token };
    },
    async submitRsvp(token, answer) {
      repo.calls.push(`submitRsvp ${answer}`);
      for (const v of repo.crew.values()) {
        const m = v.members.find((x) => x.token === token);
        if (m) {
          if (m.lapsed) return { outcome: 'lapsed' };
          if (!v.invitation.rsvpOpen && !m.letBackIn) return { outcome: 'closed' };
          m.rsvp = answer;
          return { outcome: 'updated' };
        }
      }
      throw new CloudError("Couldn't save your answer: Response link not found");
    },
    async myResponse(token) {
      for (const v of repo.crew.values()) {
        const m = v.members.find((x) => x.token === token);
        if (m) return { name: m.name, status: m.lapsed ? 'lapsed' : 'active', days: m.days, rsvp: m.rsvp ?? null, rsvpOpen: !m.lapsed && (v.invitation.rsvpOpen || !!m.letBackIn), letBackIn: !!m.letBackIn };
      }
      return null;
    },
    async crewRoster(ventureId) {
      repo.calls.push(`crewRoster ${ventureId}`);
      return [...(repo.rosters.get(ventureId) ?? [])];
    },
    async crewCounts() {
      return Object.fromEntries([...repo.rosters].map(([id, list]) => [id, list.filter((m) => !m.lapsed).length]));
    },
    async removeFromCrew(memberId) {
      repo.calls.push(`removeFromCrew ${memberId}`);
      for (const [id, list] of repo.rosters) repo.rosters.set(id, list.filter((m) => m.id !== memberId));
    },
    async letBackIn(memberId) {
      repo.calls.push(`letBackIn ${memberId}`);
      for (const [id, list] of repo.rosters) {
        if (!list.some((m) => m.id === memberId)) continue;
        const limit = repo.rows.get(id)?.max_opt_ins ?? null;
        if (limit !== null && list.filter((m) => !m.lapsed).length >= limit) return { outcome: 'full', limit };
        repo.rosters.set(id, list.map((m) => (m.id === memberId ? { ...m, lapsed: false, letBackIn: true } : m)));
      }
      return { outcome: 'let_in' };
    },
    async importVentures(trips) {
      repo.calls.push(`importVentures ${trips.length}`);
      if (!user) throw new CloudError('Sign in to import your Ventures.');
      if (repo.failNext) {
        repo.failNext = false;
        throw new CloudError("Couldn't import your Ventures: Failed to fetch");
      }
      const held = () => new Set([...repo.imports.values()].map((r) => r.legacy_local_id));
      const before = held();
      const importedAt = new Date().toISOString();
      for (const trip of trips) {
        if (before.has(trip.id)) continue;
        const row = importRow(trip, user.id, importedAt);
        const id = crypto.randomUUID();
        repo.imports.set(id, row);
        repo.rows.set(id, { ...toRow({ ...trip, id }, importedAt, importedAt) });
      }
      const after = held();
      return { confirmedIds: trips.map((t) => t.id).filter((id) => after.has(id)), added: after.size - before.size };
    },
  };
  return repo;
}
