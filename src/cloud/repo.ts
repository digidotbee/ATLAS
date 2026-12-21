/**
 * Sign-in and Venture storage on Supabase (M1 part 2). The store talks to this interface, so
 * tests can stand in a fake without a server.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Trip } from '../domain/types';
import type { CloudConfig } from './config';
import { invitationFrom, joinResultFrom, rsvpFrom, type CrewApi } from './crew';
import { importRow, proposedRunsOf, rowToTrip, tripToRow, VENTURE_COLUMNS, type VentureRow } from './ventures';

export interface CloudUser {
  id: string;
  email: string;
  /**
   * Google's name and photo for this account, if it signed in with Google (PRD v0.40). Only
   * suggestions for the sign-up step: nothing is kept unless the person keeps it.
   */
  suggestedName?: string;
  suggestedPhotoUrl?: string;
}

/** The name and optional photo the person chose at sign up (M2, `profiles`). */
export interface AccountProfile {
  displayName: string;
  /** A short-lived signed address of the photo in ORIVOIR's storage, never Google's. */
  photoUrl: string | null;
}

/** What the sign-up step or Your account saves. `photo`: a new JPEG, none, or keep the current one. */
export interface AccountProfileInput {
  displayName: string;
  photo: Blob | null | 'keep';
}

/** Profile names are 1 to 60 characters once trimmed, as the database checks. */
export const PROFILE_NAME_MAX = 60;

/** What an import found in the account afterwards (M1 part 3). */
export interface ImportResult {
  /** Browser Venture IDs the account now holds, whether this import or an earlier one brought them. */
  confirmedIds: string[];
  /** How many of those this import added. */
  added: number;
}

export interface CloudRepo extends CrewApi {
  /** The signed-in account restored from this browser, if any. */
  currentUser(): Promise<CloudUser | null>;
  /** Calls back on sign-in and sign-out, including from another tab. Returns an unsubscribe. */
  onUserChange(fn: (user: CloudUser | null) => void): () => void;
  /** Emails a one-time code. Creates the account on first use. */
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<CloudUser>;
  /** Leaves for Google's sign-in, which returns to `redirectTo` signed in (PRD v0.40). */
  signInWithGoogle(redirectTo: string): Promise<void>;
  signOut(): Promise<void>;
  /** The signed-in account's profile, or null before the sign-up step has saved one. */
  getAccountProfile(): Promise<AccountProfile | null>;
  /** Creates or changes the signed-in account's profile. A replaced photo file is removed. */
  saveAccountProfile(input: AccountProfileInput): Promise<AccountProfile>;
  /** The signed-in Planner's Ventures, newest change first. */
  listVentures(): Promise<Trip[]>;
  /**
   * Creates the Venture, launched. A retry with the same ID (after a network interruption)
   * returns the Venture already saved instead of a second one.
   */
  launchVenture(trip: Trip): Promise<Trip>;
  saveVenture(trip: Trip): Promise<Trip>;
  deleteVenture(id: string): Promise<void>;
  /**
   * Copies Ventures saved in this browser into the account, launched (D9, plan 5.5). Idempotent:
   * a Venture the account already imported is left as it is. Resolves with what the account
   * holds afterwards, so the browser copy is removed only for Ventures the server confirmed.
   */
  importVentures(trips: Trip[]): Promise<ImportResult>;
}

/** Errors the Planner can act on, in their words. */
export class CloudError extends Error {}

function fail(action: string, error: { message: string } | null): never {
  throw new CloudError(`${action}: ${error?.message ?? 'no response from the server'}`);
}

interface AuthUser {
  id: string;
  email?: string;
  app_metadata?: { provider?: string; providers?: string[] };
  user_metadata?: Record<string, unknown>;
}

const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

export function toUser(user: AuthUser | null | undefined): CloudUser | null {
  if (!user) return null;
  const out: CloudUser = { id: user.id, email: user.email ?? '' };
  const providers = user.app_metadata?.providers ?? (user.app_metadata?.provider ? [user.app_metadata.provider] : []);
  if (providers.includes('google')) {
    // Supabase copies Google's OpenID claims into user_metadata.
    const meta = user.user_metadata ?? {};
    const name = text(meta.full_name) ?? text(meta.name);
    const photo = text(meta.avatar_url) ?? text(meta.picture);
    if (name) out.suggestedName = name.slice(0, PROFILE_NAME_MAX);
    if (photo && photo.startsWith('https://')) out.suggestedPhotoUrl = photo;
  }
  return out;
}

const PHOTO_BUCKET = 'profile-photos';
/** Signed photo addresses last an hour; the profile is read again on each sign-in and page load. */
const PHOTO_URL_SECONDS = 3600;

async function signedPhoto(client: SupabaseClient, path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await client.storage.from(PHOTO_BUCKET).createSignedUrl(path, PHOTO_URL_SECONDS);
  if (error || !data) fail("Couldn't load your photo", error);
  return data.signedUrl;
}

/**
 * The proposed dates as `candidate_windows`, one row per unbroken run (M2 part 2, D5).
 * `sent` holds the runs this tab last saved for each Venture, so an autosave that didn't change
 * the dates skips the call. Pass `force` to send them anyway.
 */
async function saveWindows(client: SupabaseClient, trip: Trip, sent: Map<string, string>, force = false): Promise<void> {
  const runs = proposedRunsOf(trip);
  const key = JSON.stringify(runs);
  if (!force && sent.get(trip.id) === key) return;
  const { error } = await client.rpc('set_proposed_dates', { venture: trip.id, runs });
  if (error) {
    sent.delete(trip.id); // unknown what the server holds now, so the next save sends them again
    fail("Couldn't save the proposed dates", error);
  }
  sent.set(trip.id, key);
}

/** `connect` loads supabase-js on first use, so it's a separate download that browser-only builds never fetch. */
export function supabaseRepo(connect: () => Promise<SupabaseClient>): CloudRepo {
  let pending: Promise<SupabaseClient> | null = null;
  const db = () => (pending ??= connect());
  // Only runs this tab saved itself count. Reading the Ventures again forgets them, so a change
  // from another device, or a Venture imported without windows, is sent again on its next save.
  const sentRuns = new Map<string, string>();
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
    async signInWithGoogle(redirectTo) {
      const client = await db();
      // Supabase asks Google for openid, email and profile only: the email address, name and photo.
      const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
      if (error) fail("Couldn't open Google sign-in", error);
    },
    async signOut() {
      const client = await db();
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) fail("Couldn't sign out", error);
      sentRuns.clear();
    },
    async getAccountProfile() {
      const client = await db();
      const { data, error } = await client.from('profiles').select('display_name, photo_path').maybeSingle();
      if (error) fail("Couldn't load your name and photo", error);
      if (!data) return null;
      const row = data as { display_name: string; photo_path: string | null };
      return { displayName: row.display_name, photoUrl: await signedPhoto(client, row.photo_path) };
    },
    async saveAccountProfile({ displayName, photo }) {
      const name = displayName.trim();
      if (!name) throw new CloudError('Enter your name.');
      if (name.length > PROFILE_NAME_MAX) throw new CloudError(`Your name can be at most ${PROFILE_NAME_MAX} characters.`);
      const client = await db();
      const { data: session, error: sessionError } = await client.auth.getSession();
      if (sessionError) fail("Couldn't check your sign-in", sessionError);
      const id = session.session?.user.id;
      if (!id) throw new CloudError('Sign in to save your name and photo.');
      const { data: current, error: readError } = await client.from('profiles').select('photo_path').maybeSingle();
      if (readError) fail("Couldn't load your name and photo", readError);
      const oldPath = (current as { photo_path: string | null } | null)?.photo_path ?? null;
      let photoPath = oldPath;
      if (photo === null) photoPath = null;
      else if (photo !== 'keep') {
        photoPath = `${id}/${crypto.randomUUID()}.jpg`;
        const { error } = await client.storage.from(PHOTO_BUCKET).upload(photoPath, photo, { contentType: 'image/jpeg', upsert: false });
        if (error) fail("Couldn't save your photo", error);
      }
      const { error } = await client.from('profiles').upsert({ id, display_name: name, photo_path: photoPath }, { onConflict: 'id' });
      if (error) fail("Couldn't save your name and photo", error);
      if (oldPath && oldPath !== photoPath) {
        // The profile no longer points at it. If this fails the file stays private to its owner.
        await client.storage.from(PHOTO_BUCKET).remove([oldPath]);
      }
      return { displayName: name, photoUrl: await signedPhoto(client, photoPath) };
    },
    async listVentures() {
      const client = await db();
      const { data, error } = await client
        .from('ventures')
        .select(VENTURE_COLUMNS)
        .not('launched_at', 'is', null)
        .order('updated_at', { ascending: false });
      if (error || !data) fail("Couldn't load your Ventures", error);
      sentRuns.clear();
      return (data as unknown as VentureRow[]).map(rowToTrip);
    },
    async launchVenture(trip) {
      const client = await db();
      // ignoreDuplicates: a retried launch leaves the saved Venture as it is (LAUNCH-05).
      const { error } = await client
        .from('ventures')
        .upsert({ ...tripToRow(trip), launched_at: new Date().toISOString() }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) fail("Couldn't launch the Venture", error);
      await saveWindows(client, trip, sentRuns, true);
      return one(trip.id);
    },
    async saveVenture(trip) {
      const client = await db();
      // launched_at is never sent: launch sets it once and the database keeps it (#50).
      const { id, ...changes } = tripToRow(trip);
      const { data, error } = await client.from('ventures').update(changes).eq('id', id).select(VENTURE_COLUMNS);
      if (error || !data) fail("Couldn't save the Venture", error);
      if (data.length === 0) throw new CloudError('Couldn’t save the Venture: it isn’t in your account any more.');
      await saveWindows(client, trip, sentRuns);
      return rowToTrip(data[0] as unknown as VentureRow);
    },
    async deleteVenture(id) {
      const client = await db();
      const { error } = await client.from('ventures').delete().eq('id', id);
      if (error) fail("Couldn't delete the Venture", error);
      sentRuns.delete(id);
    },
    async invitation(groupToken) {
      const client = await db();
      const { data, error } = await client.rpc('invitation', { group_token: groupToken });
      if (error) fail("Couldn't open the invitation", error);
      return invitationFrom(data as Record<string, unknown> | null);
    },
    async nameInUse(groupToken, name) {
      const client = await db();
      const { data, error } = await client.rpc('name_in_use', { group_token: groupToken, display_name: name });
      if (error) fail("Couldn't check the name", error);
      return data === true;
    },
    async joinVenture({ groupToken, name, days, requestKey }) {
      const client = await db();
      const { data, error } = await client.rpc('join_venture', { group_token: groupToken, display_name: name, days, request_key: requestKey });
      if (error) fail("Couldn't send your answer", error);
      return joinResultFrom(data as Record<string, unknown>);
    },
    async submitAvailability(token, days) {
      const client = await db();
      const { data, error } = await client.rpc('submit_availability', { token, days });
      if (error) fail("Couldn't save your answer", error);
      return data as { outcome: 'updated' | 'closed' | 'removed' };
    },
    async rsvpVenture({ groupToken, name, answer, requestKey }) {
      const client = await db();
      const { data, error } = await client.rpc('rsvp_venture', { group_token: groupToken, display_name: name, answer, request_key: requestKey });
      if (error) fail("Couldn't send your answer", error);
      return joinResultFrom(data as Record<string, unknown>);
    },
    async submitRsvp(token, answer) {
      const client = await db();
      const { data, error } = await client.rpc('submit_rsvp', { token, answer });
      if (error) fail("Couldn't save your answer", error);
      return data as { outcome: 'updated' | 'closed' | 'removed' };
    },
    async myResponse(token) {
      const client = await db();
      const { data, error } = await client.rpc('my_response', { token });
      if (error) fail("Couldn't open your answer", error);
      const row = data as { name: string; status: 'active' | 'removed' | 'lapsed'; days: string[]; rsvp?: unknown } | null;
      return row ? { name: row.name, status: row.status, days: row.days ?? [], rsvp: rsvpFrom(row.rsvp) } : null;
    },
    async crewRoster(ventureId) {
      const client = await db();
      const { data, error } = await client.rpc('crew_roster', { venture: ventureId });
      if (error) fail("Couldn't load your Crew", error);
      const rows = (data as { id: string; name: string; logged_in: boolean; photo_path: string | null; answered: boolean; days: string[]; rsvp?: unknown }[]) ?? [];
      const paths = rows.map((r) => r.photo_path).filter((p): p is string => !!p);
      const urls = new Map<string, string>();
      if (paths.length) {
        const { data: signed } = await client.storage.from(PHOTO_BUCKET).createSignedUrls(paths, PHOTO_URL_SECONDS);
        // A photo that can't be signed falls back to the member's initial.
        for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
      }
      return rows.map((r) => ({
        id: r.id, name: r.name, loggedIn: r.logged_in, answered: r.answered, days: r.days ?? [], rsvp: rsvpFrom(r.rsvp),
        photoUrl: r.photo_path ? (urls.get(r.photo_path) ?? null) : null,
      }));
    },
    async crewCounts() {
      const client = await db();
      const { data, error } = await client.rpc('crew_counts');
      if (error) fail("Couldn't count your Crews", error);
      return (data as Record<string, number> | null) ?? {};
    },
    async removeFromCrew(memberId) {
      const client = await db();
      const { error } = await client.rpc('remove_from_crew', { membership: memberId });
      if (error) fail("Couldn't remove them from the Crew", error);
    },
    async importVentures(trips) {
      if (trips.length === 0) return { confirmedIds: [], added: 0 };
      const client = await db();
      const { data: session, error: sessionError } = await client.auth.getSession();
      if (sessionError) fail("Couldn't check your sign-in", sessionError);
      const plannerId = session.session?.user.id;
      if (!plannerId) throw new CloudError('Sign in to import your Ventures.');
      const browserIds = trips.map((t) => t.id);
      const imported = async (): Promise<Set<string>> => {
        const { data, error } = await client.from('ventures').select('legacy_local_id').in('legacy_local_id', browserIds);
        if (error || !data) fail("Couldn't check which Ventures your account has", error);
        return new Set((data as { legacy_local_id: string }[]).map((r) => r.legacy_local_id));
      };
      const before = await imported();
      const importedAt = new Date().toISOString();
      const rows = trips.filter((t) => !before.has(t.id)).map((t) => importRow(t, plannerId, importedAt));
      if (rows.length > 0) {
        // ignoreDuplicates: a Venture another tab or a retry already imported stays as it is.
        const { error } = await client
          .from('ventures')
          .upsert(rows, { onConflict: 'planner_id,legacy_local_id', ignoreDuplicates: true });
        if (error) fail("Couldn't import your Ventures", error);
      }
      const after = await imported();
      return { confirmedIds: browserIds.filter((id) => after.has(id)), added: [...after].filter((id) => !before.has(id)).length };
    },
  };
}

export function repoFor(config: CloudConfig): CloudRepo | null {
  if (config.state !== 'on') return null;
  return supabaseRepo(async () => {
    const { createClient } = await import('@supabase/supabase-js');
    return createClient(config.url, config.publishableKey, {
      // PKCE: Google's sign-in returns with a one-time code that the client exchanges on load.
      auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' },
    });
  });
}
