/** An in-memory CloudRepo for unit tests: one account's rows, as the server would keep them. */
import type { Trip } from '../domain/types';
import { CloudError, type CloudRepo, type CloudUser } from './repo';
import { rowToTrip, tripToRow, type VentureRow } from './ventures';

export interface FakeRepo extends CloudRepo {
  rows: Map<string, VentureRow>;
  sentCodes: string[];
  calls: string[];
  /** Makes the next save or launch fail, as a dropped connection would. */
  failNext: boolean;
}

export const FAKE_CODE = '123456';

export function fakeRepo(initialUser: CloudUser | null = null): FakeRepo {
  let user = initialUser;
  const listeners = new Set<(u: CloudUser | null) => void>();
  const toRow = (trip: Trip, launchedAt: string | null, createdAt: string): VentureRow => {
    const row = tripToRow(trip);
    const people = row.planning_headcount;
    const groupBudget = row.budget_amount === null ? null : row.budget_basis === 'per_person' ? row.budget_amount * people : row.budget_amount;
    return { ...row, group_budget: groupBudget, launched_at: launchedAt, created_at: createdAt, updated_at: new Date().toISOString() };
  };
  const repo: FakeRepo = {
    rows: new Map(),
    sentCodes: [],
    calls: [],
    failNext: false,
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
      user = { id: `user-${email}`, email };
      return user;
    },
    async signOut() {
      repo.calls.push('signOut');
      user = null;
      listeners.forEach((fn) => fn(null));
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
      repo.rows.set(trip.id, toRow(trip, existing.launched_at, existing.created_at));
      return rowToTrip(repo.rows.get(trip.id)!);
    },
    async deleteVenture(id) {
      repo.calls.push(`deleteVenture ${id}`);
      repo.rows.delete(id);
    },
  };
  return repo;
}
