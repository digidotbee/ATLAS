/**
 * Sign-in and Venture storage on Supabase (M1 part 2). The store talks to this interface, so
 * tests can stand in a fake without a server.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Trip } from '../domain/types';
import type { CloudConfig } from './config';
import { invitationFrom, joinResultFrom, rsvpFrom, type CrewApi, type Crowded, type CrewIdea, type CrewIdeas, type CrewMember, type CrewPlan, type CrewSpotRequests, type DayRun, Notices, type LetBackInResult, type SpotRequest } from './crew';
import { photoApi, photoId, type PhotoApi } from './photos';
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
  /** A short-lived signed address of the photo in ifcancan's storage, never Google's. */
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

/** Which saved versions a save may replace, and the ID its own version gets (PRD v0.76). */
export interface SaveVersion {
  madeFrom: string[];
  savingAs: string;
}

/** `outdated`: the account holds a newer version, returned here, and nothing was saved. `gone`: it was deleted. */
export type SaveResult = { outcome: 'saved' | 'outdated'; trip: Trip } | { outcome: 'gone' };

/**
 * What **Delete account** shows first (CREW-14). `answers` are this browser's private links to answers no
 * account holds, which stay unless the person chooses them.
 */
export interface DeletionSummary {
  planned: number;
  crews: number;
  answers: { token: string; name: string; title: string }[];
}

/** `code`: a new one is needed. `active`: these Ventures are cancelled first. Nothing was deleted either way. */
export type DeletionResult = { outcome: 'accepted' | 'code' } | { outcome: 'active'; ventures: { id: string; title: string }[] };

export interface CloudRepo extends CrewApi, PhotoApi {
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
  deletionSummary(answers: string[]): Promise<DeletionSummary>;
  /** Before the code is sent, so only a code asked for here proves it's them. */
  startDeletion(): Promise<void>;
  /** Accepts the deletion or changes nothing. The page keeps `receipt` to ask how it's going. */
  deleteAccount(receipt: string, answers: string[]): Promise<DeletionResult>;
  /** Asked as a visitor, because the account is refused by then. Null for a receipt the server doesn't know. */
  deletionStatus(receipt: string): Promise<'working' | 'late' | 'done' | null>;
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
  /** Without a `version`, the save replaces whatever the account holds. */
  saveVenture(trip: Trip, version?: SaveVersion): Promise<SaveResult>;
  /** Deletes the Venture, then its photo's files. */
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

/** `connect` loads supabase-js on first use, so it's a separate download that browser-only builds never fetch. */
export function supabaseRepo(connect: () => Promise<SupabaseClient>, visit: () => Promise<SupabaseClient> = connect): CloudRepo {
  let pending: Promise<SupabaseClient> | null = null;
  const db = () => (pending ??= connect());
  // One RPC commits the row and its candidate windows. Never retry as separate writes.
  const writeVenture = async (trip: Trip, launching: boolean, version?: SaveVersion): Promise<SaveResult> => {
    const client = await db();
    const { data, error } = await client.rpc('write_venture', {
      payload: tripToRow(trip), runs: proposedRunsOf(trip), launching,
      ...(version ? { made_from: version.madeFrom, saving_as: version.savingAs } : {}),
    });
    if (error || !data) fail(launching ? "Couldn't launch the Venture" : "Couldn't save the Venture", error);
    const reply = data as VentureRow & { outdated?: boolean; gone?: boolean };
    if (reply.gone) return { outcome: 'gone' };
    return { outcome: reply.outdated ? 'outdated' : 'saved', trip: rowToTrip(reply) };
  };
  const photos = photoApi(db, fail);
  return {
    ...photos,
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
    },
    async deletionSummary(answers) {
      const client = await db();
      const { data, error } = await client.rpc('deletion_summary', { answers });
      if (error || !data) fail("Couldn't check what your account holds", error);
      return data as DeletionSummary;
    },
    async startDeletion() {
      const client = await db();
      const { error } = await client.rpc('start_deletion');
      if (error) fail("Couldn't send the code", error);
    },
    async deleteAccount(receipt, answers) {
      const client = await db();
      const { data, error } = await client.rpc('delete_account', { receipt, answers });
      if (error || !data) fail("Couldn't delete your account", error);
      return data as DeletionResult;
    },
    async deletionStatus(receipt) {
      const client = await visit();
      const { data, error } = await client.rpc('deletion_status', { receipt });
      if (error) fail("Couldn't check on the deletion", error);
      return data as 'working' | 'late' | 'done' | null;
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
      return (data as unknown as VentureRow[]).map(rowToTrip);
    },
    async launchVenture(trip) {
      const result = await writeVenture(trip, true);
      if (result.outcome === 'gone') fail("Couldn't launch the Venture", null);
      return result.trip;
    },
    saveVenture: (trip, version) => writeVenture(trip, false, version),
    async deleteVenture(id) {
      const client = await db();
      const { error } = await client.from('ventures').delete().eq('id', id);
      if (error) fail("Couldn't delete the Venture", error);
      // The Venture is gone either way; without it no link shows the files, which stay private to the Planner.
      void photos.clearPhotos(id, null).catch(() => undefined);
    },
    async invitation(groupToken) {
      const client = await db();
      const [{ data, error }, photo] = await Promise.all([
        client.rpc('invitation', { group_token: groupToken }),
        client.rpc('invitation_photo', { group_token: groupToken }),
      ]);
      if (error) fail("Couldn't open the invitation", error);
      const invitation = invitationFrom(data as Record<string, unknown> | null);
      // Without the photo the invitation still opens, with the waves on its card.
      return invitation && typeof photo.data === 'string' ? { ...invitation, photo: photoId(photo.data) } : invitation;
    },
    async nameInUse(groupToken, name) {
      const client = await db();
      const { data, error } = await client.rpc('name_in_use', { group_token: groupToken, display_name: name });
      if (error) fail("Couldn't check the name", error);
      return data === true;
    },
    async joinVenture({ groupToken, name, days, requestKey, party }) {
      const client = await db();
      const { data, error } = await client.rpc('join_venture', { group_token: groupToken, display_name: name, days, request_key: requestKey, party_size: party });
      if (error) fail("Couldn't send your answer", error);
      return joinResultFrom(data as Record<string, unknown>);
    },
    async submitAvailability(token, days, party) {
      const client = await db();
      const { data, error } = await client.rpc('submit_availability', { token, days, party_size: party });
      if (error) fail("Couldn't save your answer", error);
      return data as { outcome: 'updated' | 'closed' | 'removed' } | Crowded;
    },
    async rsvpVenture({ groupToken, name, answer, requestKey, party }) {
      const client = await db();
      const { data, error } = await client.rpc('rsvp_venture', { group_token: groupToken, display_name: name, answer, request_key: requestKey, party_size: party });
      if (error) fail("Couldn't send your answer", error);
      return joinResultFrom(data as Record<string, unknown>);
    },
    async submitRsvp(token, answer, party) {
      const client = await db();
      const { data, error } = await client.rpc('submit_rsvp', { token, answer, party_size: party });
      if (error) fail("Couldn't save your answer", error);
      return data as { outcome: 'updated' | 'closed' | 'lapsed' | 'removed' } | Crowded;
    },
    async myResponse(token) {
      const client = await db();
      const { data, error } = await client.rpc('my_response', { token });
      if (error) fail("Couldn't open your answer", error);
      const row = data as { name: string; status: 'active' | 'removed' | 'lapsed'; days: string[]; rsvp?: unknown; rsvp_open?: boolean; let_back_in?: boolean; new_runs?: DayRun[]; party?: number; room?: number } | null;
      return row ? { name: row.name, status: row.status, days: row.days ?? [], rsvp: rsvpFrom(row.rsvp), rsvpOpen: row.rsvp_open, letBackIn: row.let_back_in === true, newRuns: row.new_runs ?? [], party: row.party, room: row.room } : null;
    },
    async deleteAnswer(token) {
      const client = await db();
      const { data, error } = await client.rpc('delete_answer', { token });
      if (error || !data) fail("Couldn't delete your answer", error);
      return data as { outcome: 'deleted' | 'gone' };
    },
    async crewPlan(groupToken, responseToken = null) {
      const client = await db();
      const { data, error } = await client.rpc('crew_plan', { group_token: groupToken, response_token: responseToken });
      if (error) fail("Couldn't open the plan", error);
      return data as CrewPlan | null;
    },
    async crewIdeas(groupToken, responseToken = null) {
      const client = await db();
      const { data, error } = await client.rpc('crew_ideas', { group_token: groupToken, response_token: responseToken });
      if (error) fail("Couldn't open the ideas", error);
      const found = data as { help: CrewIdeas['help']; ideas: (Omit<CrewIdea, 'day' | 'when' | 'url'> & Partial<CrewIdea>)[] } | null;
      return found && { ...found, ideas: found.ideas.map((i) => ({ day: null, when: null, url: null, ...i })) };
    },
    async askToHelp(groupToken) {
      const client = await db();
      const { error } = await client.rpc('ask_to_help', { group_token: groupToken });
      if (error) fail("Couldn't ask to help plan", error);
    },
    async addIdea(groupToken, idea) {
      const client = await db();
      const { error } = await client.rpc('add_idea', { group_token: groupToken, idea: idea.id, day: idea.day, at_time: idea.when, name: idea.name, url: idea.url });
      if (error) fail("Couldn't add your idea", error);
    },
    async removeIdea(ideaId) {
      const client = await db();
      const { error } = await client.rpc('remove_idea', { idea: ideaId });
      if (error) fail("Couldn't remove your idea", error);
    },
    async setHelpsPlan(memberId, allowed) {
      const client = await db();
      const { error } = await client.rpc('set_helps_plan', { membership: memberId, allowed });
      if (error) fail("Couldn't change who helps plan", error);
    },
    async plannerIdeas(ventureId) {
      const client = await db();
      const { data, error } = await client.rpc('planner_ideas', { venture: ventureId });
      if (error) fail("Couldn't load your Crew's ideas", error);
      return (data as CrewIdea[]) ?? [];
    },
    async setIdeaAside(ideaId, aside) {
      const client = await db();
      const { error } = await client.rpc('set_idea_aside', { idea: ideaId, aside });
      if (error) fail("Couldn't set that idea aside", error);
    },
    async keepResponse(groupToken, responseToken) {
      const client = await db();
      const { data, error } = await client.rpc('keep_response', { group_token: groupToken, response_token: responseToken });
      if (error) fail("Couldn't add this plan to your account", error);
      return data as { outcome: 'kept' | 'answered' | 'gone' };
    },
    async crewRoster(ventureId, { photos = true } = {}) {
      const client = await db();
      const { data, error } = await client.rpc('crew_roster', { venture: ventureId });
      if (error) fail("Couldn't load your Crew", error);
      const rows = (data as { id: string; name: string; logged_in: boolean; photo_path: string | null; answered: boolean; days: string[]; rsvp?: unknown; lapsed?: boolean; let_back_in?: boolean; sees_homes?: boolean; outdated?: boolean; party?: number; help?: CrewMember['help'] }[]) ?? [];
      const paths = photos ? rows.map((r) => r.photo_path).filter((p): p is string => !!p) : [];
      const urls = new Map<string, string>();
      if (paths.length) {
        // Photos are optional. A missing URL or a failed batch leaves the member's initial.
        const { data: signed } = await client.storage.from(PHOTO_BUCKET).createSignedUrls(paths, PHOTO_URL_SECONDS)
          .catch(() => ({ data: null }));
        for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
      }
      return rows.map((r) => ({
        id: r.id, name: r.name, loggedIn: r.logged_in, answered: r.answered, days: r.days ?? [], rsvp: rsvpFrom(r.rsvp),
        lapsed: r.lapsed === true, letBackIn: r.let_back_in === true, seesHomes: r.sees_homes === true, help: r.help ?? null,
        outdated: r.outdated === true, party: r.party ?? 1,
        photoUrl: r.photo_path ? (urls.get(r.photo_path) ?? null) : null,
      }));
    },
    async myNotices() {
      const client = await db();
      const { data, error } = await client.rpc('my_notices');
      if (error) fail("Couldn't check for notices", error);
      const { asked, let_in } = data as { asked: { venture_id: string; title: string; count: number; name: string; back: boolean }[]; let_in: Notices['letIn'] };
      return { asked: asked.map(({ venture_id, ...a }) => ({ ventureId: venture_id, ...a })), letIn: let_in };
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
    async plannerCalendar(ventureId) {
      const client = await db();
      const { data, error } = await client.rpc('planner_calendar', { venture: ventureId });
      if (error) fail("Couldn't open your calendar", error);
      return data as string;
    },
    async recordTap(groupToken, tap) {
      try {
        await (await db()).rpc('record_tap', { group_token: groupToken, event: tap });
      } catch { /* One tap goes uncounted. */ }
    },
    async letBackIn(memberId) {
      const client = await db();
      const { data, error } = await client.rpc('let_back_in', { membership: memberId });
      if (error) fail("Couldn't let them back in", error);
      return data as LetBackInResult;
    },
    async setSeesHomes(memberId, allowed) {
      const client = await db();
      const { error } = await client.rpc('set_sees_homes', { membership: memberId, allowed });
      if (error) fail("Couldn't change who sees the address", error);
    },
    async askForSpot(groupToken, responseToken = null) {
      const client = await db();
      const { data, error } = await client.rpc('ask_for_spot', { group_token: groupToken, response_token: responseToken });
      if (error) fail("Couldn't ask for a spot", error);
      return data as { outcome: 'asked' | 'open' | 'closed' };
    },
    async spotRequest(groupToken) {
      const client = await db();
      const { data, error } = await client.rpc('spot_request', { group_token: groupToken });
      if (error) fail("Couldn't check on your spot", error);
      return data ? { status: data.status, notified: data.notified, emailMe: data.email_me } as SpotRequest : null;
    },
    async emailMeAboutSpot(groupToken, wanted) {
      const client = await db();
      const { error } = await client.rpc('email_me_about_spot', { group_token: groupToken, wanted });
      if (error) fail("Couldn't save that", error);
    },
    async crewSpotRequests(ventureId) {
      const client = await db();
      const { data, error } = await client.rpc('crew_spot_requests', { venture: ventureId });
      if (error) fail("Couldn't check who asked for a spot", error);
      return data as CrewSpotRequests;
    },
    async makeRoom(requestId) {
      const client = await db();
      const { data, error } = await client.rpc('make_room', { request: requestId });
      if (error) fail("Couldn't make room", error);
      return data as { outcome: 'made'; limit: number; emailed?: boolean } | { outcome: 'closed' };
    },
    async dismissSpotRequest(requestId) {
      const client = await db();
      const { data, error } = await client.rpc('dismiss_spot_request', { request: requestId });
      if (error) fail("Couldn't change that request", error);
      return data as { limit: number };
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

/** Browsers refuse a keepalive request whose body passes 64 KiB, so larger saves go without it. */
const KEEPALIVE_MAX_BYTES = 60_000;

/** A request made as the page closes finishes anyway, so the last edit isn't lost with the tab. */
export const fetchPastClose: typeof fetch = (input, init) => {
  const body = init?.body;
  const closing = document.visibilityState === 'hidden' && typeof body === 'string'
    && new Blob([body]).size <= KEEPALIVE_MAX_BYTES;
  return fetch(input, closing ? { ...init, keepalive: true } : init);
};

/** What the database answers a login whose account was deleted, perhaps on another device (`check_request`). */
export async function accountDeleted(response: Response): Promise<boolean> {
  return response.status === 401 && (await response.clone().text().catch(() => '')).includes('This account was deleted');
}

export function repoFor(config: CloudConfig): CloudRepo | null {
  if (config.state !== 'on') return null;
  return supabaseRepo(async () => {
    const { createClient } = await import('@supabase/supabase-js');
    const client: SupabaseClient = createClient(config.url, config.publishableKey, {
      // PKCE: Google's sign-in returns with a one-time code that the client exchanges on load.
      auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' },
      global: {
        fetch: async (input, init) => {
          const response = await fetchPastClose(input, init);
          // This browser still holds the login of an account that's gone, so it signs out (CREW-14).
          if (await accountDeleted(response)) void client.auth.signOut({ scope: 'local' });
          return response;
        },
      },
    });
    return client;
  }, async () => {
    const { createClient } = await import('@supabase/supabase-js');
    return createClient(config.url, config.publishableKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'orivoir-visitor' } });
  });
}
