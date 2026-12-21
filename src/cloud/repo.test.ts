import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { createTrip } from '../domain/factory';
import { proposalAvailability } from '../domain/proposal';
import type { Trip } from '../domain/types';
import { CloudError, supabaseRepo, toUser } from './repo';
import { tripToRow, type VentureRow } from './ventures';

describe('Accounts from Supabase (PRD v0.40)', () => {
  it('CREW-01 a Google account brings its name and photo only as suggestions', () => {
    expect(
      toUser({
        id: 'u1',
        email: 'dot@example.test',
        app_metadata: { provider: 'google', providers: ['google'] },
        user_metadata: { full_name: ' Dot Beene ', avatar_url: 'https://lh3.googleusercontent.com/a/x=s96-c', email: 'dot@example.test' },
      }),
    ).toEqual({ id: 'u1', email: 'dot@example.test', suggestedName: 'Dot Beene', suggestedPhotoUrl: 'https://lh3.googleusercontent.com/a/x=s96-c' });
  });

  it('CREW-01 an email-code account has no suggestions, and odd metadata is ignored', () => {
    expect(toUser({ id: 'u2', email: 'a@example.test', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: { name: 'Typed' } })).toEqual({
      id: 'u2',
      email: 'a@example.test',
    });
    expect(
      toUser({ id: 'u3', app_metadata: { providers: ['email', 'google'] }, user_metadata: { name: 'x'.repeat(80), picture: 'http://insecure.example/p.jpg' } }),
    ).toEqual({ id: 'u3', email: '', suggestedName: 'x'.repeat(60) });
    expect(toUser(null)).toBeNull();
  });
});

/** What the server sends back for a Venture this client wrote (as in ventures.test.ts). */
function asRead(trip: Trip): VentureRow {
  const row = tripToRow(trip);
  return {
    ...JSON.parse(JSON.stringify(row)),
    budget_amount: row.budget_amount === null ? null : row.budget_amount.toFixed(2),
    cushion_pct: row.cushion_pct.toFixed(2),
    group_budget: null,
    launched_at: '2027-01-02T03:04:05Z',
    created_at: trip.createdAt,
    updated_at: trip.updatedAt,
  } as VentureRow;
}

/** Just enough of supabase-js for saving Ventures: records each call and answers like the server. */
function stubClient(row: VentureRow) {
  const calls: string[] = [];
  const failRpc = { next: false };
  const query = (table: string) => {
    let op = 'select';
    let one = false;
    const chain = {
      select: () => chain,
      update: () => { op = 'update'; return chain; },
      upsert: () => { op = 'upsert'; return chain; },
      delete: () => { op = 'delete'; return chain; },
      eq: () => chain,
      not: () => chain,
      order: () => chain,
      single: () => { one = true; return chain; },
      then: (done: (r: { data: unknown; error: null }) => void) => {
        calls.push(`${op} ${table}`);
        done({ data: one ? row : [row], error: null });
      },
    };
    return chain;
  };
  const client = {
    from: query,
    rpc: async (name: string, args: { runs?: unknown }) => {
      calls.push(`${name} ${JSON.stringify(args.runs)}`);
      if (failRpc.next) {
        failRpc.next = false;
        return { data: null, error: { message: 'Failed to fetch' } };
      }
      return { data: null, error: null };
    },
  };
  return { calls, failRpc, client: client as unknown as SupabaseClient };
}

function proposing(): Trip {
  const trip = createTrip({
    name: 'Coast weekend', destination: 'Big Sur', region: '', timeZone: 'America/Los_Angeles', currency: 'USD',
    budgetTotal: null, adults: 3, children: 0, flexibility: '', dateOptions: [],
  });
  trip.availability = proposalAvailability({ ranges: [{ start: '2027-06-04', end: '2027-06-06' }], struck: [] }, 2, '2027-05-01T18:00');
  return trip;
}

describe('Autosave sends the proposed dates only when they change', () => {
  const rpcs = (calls: string[]) => calls.filter((c) => c.startsWith('set_proposed_dates'));

  it('LAUNCH-03 an edit that leaves the dates alone saves the row without set_proposed_dates', async () => {
    const trip = proposing();
    const stub = stubClient(asRead(trip));
    const repo = supabaseRepo(async () => stub.client);
    await repo.launchVenture(trip);
    await repo.saveVenture({ ...trip, name: 'Coast weekend!' });
    await repo.saveVenture({ ...trip, name: 'Coast weekend!!' });
    expect(stub.calls.filter((c) => c === 'update ventures')).toHaveLength(2);
    expect(rpcs(stub.calls)).toEqual(['set_proposed_dates [{"start":"2027-06-04","end":"2027-06-06"}]']);

    const moved = { ...trip, availability: proposalAvailability({ ranges: [{ start: '2027-06-11', end: '2027-06-13' }], struck: [] }, 2, '2027-05-01T18:00') };
    await repo.saveVenture(moved);
    await repo.saveVenture({ ...moved, name: 'Later' });
    expect(rpcs(stub.calls)).toEqual([
      'set_proposed_dates [{"start":"2027-06-04","end":"2027-06-06"}]',
      'set_proposed_dates [{"start":"2027-06-11","end":"2027-06-13"}]',
    ]);
  });

  it('LAUNCH-03 the first save after loading, or after a failed send, sends the dates again', async () => {
    const trip = proposing();
    const stub = stubClient(asRead(trip));
    const repo = supabaseRepo(async () => stub.client);
    // First save in this tab: nothing was sent yet (an imported Venture has no windows).
    await repo.saveVenture(trip);
    expect(rpcs(stub.calls)).toHaveLength(1);
    // Loading again forgets what was sent, since another device may have changed the dates.
    await repo.listVentures();
    await repo.saveVenture(trip);
    expect(rpcs(stub.calls)).toHaveLength(2);
    // A failed send is retried by the next save, even one that brings back the earlier dates.
    const moved = { ...trip, availability: proposalAvailability({ ranges: [{ start: '2027-06-11', end: '2027-06-13' }], struck: [] }, 2, '2027-05-01T18:00') };
    stub.failRpc.next = true;
    await expect(repo.saveVenture(moved)).rejects.toBeInstanceOf(CloudError);
    await repo.saveVenture(trip);
    expect(rpcs(stub.calls)).toHaveLength(4);
    await repo.saveVenture(trip);
    expect(rpcs(stub.calls)).toHaveLength(4);
  });

  it('LAUNCH-05 a retried launch always sends the dates', async () => {
    const trip = proposing();
    const stub = stubClient(asRead(trip));
    const repo = supabaseRepo(async () => stub.client);
    await repo.launchVenture(trip);
    await repo.launchVenture(trip);
    expect(rpcs(stub.calls)).toHaveLength(2);
  });
});
