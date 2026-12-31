import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { createTrip } from '../domain/factory';
import { proposalAvailability } from '../domain/proposal';
import type { Trip } from '../domain/types';
import { accountDeleted, CloudError, fetchPastClose, supabaseRepo, toUser } from './repo';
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

function proposing(): Trip {
  const trip = createTrip({
    name: 'Coast weekend', destination: 'Big Sur', region: '', timeZone: 'America/Los_Angeles', currency: 'USD',
    budgetTotal: null, adults: 3, children: 0, flexibility: '', dateOptions: [],
  });
  trip.availability = proposalAvailability({ ranges: [{ start: '2027-06-04', end: '2027-06-06' }], struck: [] }, 2, '2027-05-01T18:00');
  return trip;
}

describe('Atomic Venture writes', () => {
  function setup() {
    const trip = proposing();
    const rpc = vi.fn().mockResolvedValue({ data: asRead(trip), error: null });
    const repo = supabaseRepo(async () => ({ rpc }) as unknown as SupabaseClient);
    return { trip, rpc, repo };
  }

  it('LAUNCH-05 sends one complete request per attempt and uses the original returned row', async () => {
    const { trip, rpc, repo } = setup();
    await repo.launchVenture(trip);
    const retry = await repo.launchVenture({ ...trip, name: 'Changed before retry' });
    expect(retry.name).toBe(trip.name);
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenNthCalledWith(1, 'write_venture', {
      payload: tripToRow(trip), launching: true, runs: [{ start: '2027-06-04', end: '2027-06-06' }],
    });
  });

  it('LAUNCH-03 submits the edited dates together with the row, including removal', async () => {
    const { trip, rpc, repo } = setup();
    const moved = { ...trip, availability: proposalAvailability({
      ranges: [{ start: '2027-06-11', end: '2027-06-13' }], struck: [],
    }, 2, '2027-05-01T18:00') };
    await repo.saveVenture(moved);
    expect(rpc).toHaveBeenCalledWith('write_venture', {
      payload: tripToRow(moved), launching: false, runs: [{ start: '2027-06-11', end: '2027-06-13' }],
    });
    await repo.saveVenture({ ...trip, availability: undefined });
    expect(rpc).toHaveBeenLastCalledWith('write_venture', expect.objectContaining({ runs: [] }));
  });

  it('LAUNCH-03 a save names the versions it was made from, and reads back a newer or deleted Venture', async () => {
    const { trip, rpc, repo } = setup();
    const version = { madeFrom: ['r1'], savingAs: 'r2' };
    rpc.mockResolvedValueOnce({ data: { ...asRead({ ...trip, name: 'Newer' }), revision: 'r9', outdated: true }, error: null });
    expect(await repo.saveVenture(trip, version)).toMatchObject({ outcome: 'outdated', trip: { name: 'Newer', revision: 'r9' } });
    expect(rpc).toHaveBeenLastCalledWith('write_venture', expect.objectContaining({ made_from: ['r1'], saving_as: 'r2' }));
    rpc.mockResolvedValueOnce({ data: { gone: true }, error: null });
    expect(await repo.saveVenture(trip, version)).toEqual({ outcome: 'gone' });
    // The version is the account's to keep, never part of what the board saves.
    expect(tripToRow({ ...trip, revision: 'r9' })).toEqual(tripToRow(trip));
  });

  it('surfaces a failed transaction and retries the whole write', async () => {
    const { trip, rpc, repo } = setup();
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'Failed to fetch' } });
    await expect(repo.saveVenture(trip)).rejects.toBeInstanceOf(CloudError);
    await repo.saveVenture(trip);
    expect(rpc.mock.calls[1]).toEqual(rpc.mock.calls[0]);
  });
});

describe('Requests as the page closes', () => {
  it('M1 a small save outlives a hidden page; a large one, or one on a visible page, is an ordinary request', async () => {
    const sent = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', sent);
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    const keepalive = async (state: DocumentVisibilityState, body: string) => {
      visibility.mockReturnValue(state);
      await fetchPastClose('https://example.test', { method: 'POST', body });
      return ((sent.mock.lastCall as unknown[])[1] as RequestInit).keepalive ?? false;
    };
    expect(await keepalive('hidden', '{}')).toBe(true);
    expect(await keepalive('hidden', 'é'.repeat(40_000))).toBe(false);
    expect(await keepalive('visible', '{}')).toBe(false);
    visibility.mockRestore();
    vi.unstubAllGlobals();
  });
});

describe('A deleted account', () => {
  it('CREW-14 only the refusal for a deleted account signs this browser out', async () => {
    const said = (status: number, message: string) => accountDeleted(Response.json({ code: 'PT401', message }, { status }));
    expect(await said(401, 'This account was deleted.')).toBe(true);
    expect(await said(401, 'JWT expired')).toBe(false);
    expect(await said(200, 'This account was deleted.')).toBe(false);
  });

  it('CREW-14 the status is asked as a visitor, because the login is refused by then', async () => {
    const mine = vi.fn();
    const visitor = vi.fn(async () => ({ data: 'done', error: null }));
    const repo = supabaseRepo(async () => ({ rpc: mine }) as unknown as SupabaseClient, async () => ({ rpc: visitor }) as unknown as SupabaseClient);
    expect(await repo.deletionStatus('r')).toBe('done');
    expect(visitor).toHaveBeenCalledWith('deletion_status', { receipt: 'r' });
    expect(mine).not.toHaveBeenCalled();
  });
});

describe('How many people an answer covers', () => {
  it('CREW-06 every answer sends its number, and a refusal says how many would fit', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { outcome: 'crowded', room: 2 }, error: null });
    const repo = supabaseRepo(async () => ({ rpc }) as unknown as SupabaseClient);
    const who = { groupToken: 'g', name: 'Linda', requestKey: 'k', party: 3 };
    expect(await repo.joinVenture({ ...who, days: ['2027-06-05'] })).toEqual({ outcome: 'crowded', room: 2 });
    expect(await repo.rsvpVenture({ ...who, answer: 'in' })).toEqual({ outcome: 'crowded', room: 2 });
    expect(await repo.submitAvailability('t', [], 1)).toEqual({ outcome: 'crowded', room: 2 });
    expect(await repo.submitRsvp('t', 'in', 3)).toEqual({ outcome: 'crowded', room: 2 });
    expect(rpc.mock.calls).toEqual([
      ['join_venture', { group_token: 'g', display_name: 'Linda', days: ['2027-06-05'], request_key: 'k', party_size: 3 }],
      ['rsvp_venture', { group_token: 'g', display_name: 'Linda', answer: 'in', request_key: 'k', party_size: 3 }],
      ['submit_availability', { token: 't', days: [], party_size: 1 }],
      ['submit_rsvp', { token: 't', answer: 'in', party_size: 3 }],
    ]);
  });
});

describe('Usage events (D15)', () => {
  it('CREW-11 a tap sends the link and what was tapped, and one that can’t be recorded is ignored', async () => {
    const rpc = vi.fn(async (_name: string, _args: object) => ({ data: null, error: null }));
    await supabaseRepo(async () => ({ rpc }) as unknown as SupabaseClient).recordTap('g1', 'subscribe_tapped');
    expect(rpc.mock.calls).toEqual([['record_tap', { group_token: 'g1', event: 'subscribe_tapped' }]]);
    await expect(supabaseRepo(async () => { throw new Error('offline'); }).recordTap('g1', 'reminder_tapped')).resolves.toBeUndefined();
  });
});
