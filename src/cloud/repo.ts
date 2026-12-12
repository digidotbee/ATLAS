/**
 * Sign-in and Venture storage on Supabase (M1 part 2). The store talks to this interface, so
 * tests can stand in a fake without a server.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Trip } from '../domain/types';
import type { CloudConfig } from './config';
import { rowToTrip, tripToRow, VENTURE_COLUMNS, type VentureRow } from './ventures';

export interface CloudUser {
  id: string;
  email: string;
}

export interface CloudRepo {
  /** The signed-in account restored from this browser, if any. */
  currentUser(): Promise<CloudUser | null>;
  /** Calls back on sign-in and sign-out, including from another tab. Returns an unsubscribe. */
  onUserChange(fn: (user: CloudUser | null) => void): () => void;
  /** Emails a one-time code. Creates the account on first use. */
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<CloudUser>;
  signOut(): Promise<void>;
  /** The signed-in Planner's Ventures, newest change first. */
  listVentures(): Promise<Trip[]>;
  /**
   * Creates the Venture, launched. A retry with the same ID (after a network interruption)
   * returns the Venture already saved instead of a second one.
   */
  launchVenture(trip: Trip): Promise<Trip>;
  saveVenture(trip: Trip): Promise<Trip>;
  deleteVenture(id: string): Promise<void>;
}

/** Errors the Planner can act on, in their words. */
export class CloudError extends Error {}

function fail(action: string, error: { message: string } | null): never {
  throw new CloudError(`${action}: ${error?.message ?? 'no response from the server'}`);
}

function toUser(user: { id: string; email?: string } | null | undefined): CloudUser | null {
  return user ? { id: user.id, email: user.email ?? '' } : null;
}

/** `connect` loads supabase-js on first use, so it's a separate download that browser-only builds never fetch. */
export function supabaseRepo(connect: () => Promise<SupabaseClient>): CloudRepo {
  let pending: Promise<SupabaseClient> | null = null;
  const db = () => (pending ??= connect());
  const one = async (id: string): Promise<Trip> => {
    const client = await db();
    const { data, error } = await client.from('ventures').select(VENTURE_COLUMNS).eq('id', id).single();
    if (error || !data) fail("Couldn't read the Venture back", error);
    return rowToTrip(data as unknown as VentureRow);
  };
  return {
    async currentUser() {
      const client = await db();
      const { data, error } = await client.auth.getSession();
      if (error) fail("Couldn't check your sign-in", error);
      return toUser(data.session?.user);
    },
    onUserChange(fn) {
      let unsubscribe: (() => void) | null = null;
      let live = true;
      void db().then((client) => {
        if (!live) return;
        const { data } = client.auth.onAuthStateChange((_event, session) => fn(toUser(session?.user)));
        unsubscribe = () => data.subscription.unsubscribe();
      });
      return () => {
        live = false;
        unsubscribe?.();
      };
    },
    async sendCode(email) {
      const client = await db();
      const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error && 'status' in error && error.status === 429) {
        throw new CloudError('Too many codes have been sent. Wait a few minutes, then try again.');
      }
      if (error) fail("Couldn't send the code", error);
    },
    async verifyCode(email, code) {
      const client = await db();
      const { data, error } = await client.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) fail("That code didn't work", error);
      const user = toUser(data.user);
      if (!user) fail("That code didn't work", null);
      return user;
    },
    async signOut() {
      const client = await db();
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) fail("Couldn't sign out", error);
    },
    async listVentures() {
      const client = await db();
      const { data, error } = await client
        .from('ventures')
        .select(VENTURE_COLUMNS)
        .not('launched_at', 'is', null)
        .order('updated_at', { ascending: false });
      if (error || !data) fail("Couldn't load your Ventures", error);
      return (data as unknown as VentureRow[]).map(rowToTrip);
    },
    async launchVenture(trip) {
      const client = await db();
      // ignoreDuplicates: a retried launch leaves the saved Venture as it is (LAUNCH-05).
      const { error } = await client
        .from('ventures')
        .upsert({ ...tripToRow(trip), launched_at: new Date().toISOString() }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) fail("Couldn't launch the Venture", error);
      return one(trip.id);
    },
    async saveVenture(trip) {
      const client = await db();
      // launched_at is never sent: launch sets it once and the database keeps it (#50).
      const { id, ...changes } = tripToRow(trip);
      const { data, error } = await client.from('ventures').update(changes).eq('id', id).select(VENTURE_COLUMNS);
      if (error || !data) fail("Couldn't save the Venture", error);
      if (data.length === 0) throw new CloudError('Couldn’t save the Venture: it isn’t in your account any more.');
      return rowToTrip(data[0] as unknown as VentureRow);
    },
    async deleteVenture(id) {
      const client = await db();
      const { error } = await client.from('ventures').delete().eq('id', id);
      if (error) fail("Couldn't delete the Venture", error);
    },
  };
}

export function repoFor(config: CloudConfig): CloudRepo | null {
  if (config.state !== 'on') return null;
  return supabaseRepo(async () => {
    const { createClient } = await import('@supabase/supabase-js');
    return createClient(config.url, config.publishableKey, { auth: { persistSession: true, detectSessionInUrl: false } });
  });
}
