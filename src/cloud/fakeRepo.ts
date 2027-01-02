/** An in-memory CloudRepo for unit tests: one account's rows, as the server would keep them. */
import { canCancel } from '../domain/cancel';
import { partyOf, peopleIn } from '../domain/crewAnswer';
import type { Trip } from '../domain/types';
import type { CrewIdea, CrewIdeas, CrewMember, CrewPlan, CrewSpotRequest, DayRun, Invitation, Notices, Rsvp } from './crew';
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
  crew: Map<string, { invitation: Invitation; members: { id: string; token: string; name: string; days: string[]; requestKey: string; rsvp?: Rsvp | null; lapsed?: boolean; letBackIn?: boolean; account?: string; newRuns?: DayRun[]; party?: number }[]; plan?: CrewPlan }>;
  /** Helping plan: ideas by group token, each with the account whose it is, and where accounts stand. `venture` is the ID the Planner's board asks by. */
  helping: Map<string, { venture?: string; ideas: (CrewIdea & { account?: string; aside?: boolean })[]; help: Record<string, CrewIdeas['help']> }>;
  /** The Planner's Crew list by Venture ID. */
  rosters: Map<string, CrewMember[]>;
  /** Who asked for a spot, by group token; `venture` is the ID the Planner's screens ask by. */
  spots: Map<string, { venture?: string; open?: boolean; late?: boolean; requests: (CrewSpotRequest & { account: string; emailMe?: boolean; raised?: boolean })[] }>;
  /** What the signed-in account sees in the app. */
  notices: Notices;
  /** Photo files by path; whole photos sit beside them. */
  photos: Map<string, Blob>;
  /** The account's deletion: what the summary says, whether a code was asked for, and where it stands (CREW-14). */
  deletion: { planned?: number; crews: number; asked: boolean; receipt?: string; status: 'working' | 'late' | 'done' | null; answers: string[] };
  /** A project with no email key yet, so nobody is notified. */
  emailOff?: boolean;
}

export const FAKE_CODE = '123456';

export function fakeRepo(initialUser: CloudUser | null = null): FakeRepo {
  let user = initialUser;
  const listeners = new Set<(u: CloudUser | null) => void>();
  type FakeVenture = FakeRepo['crew'] extends Map<string, infer V> ? V : never;
  /** Like the database's party_room: the spots left without this member's own. */
  const roomIn = (v: FakeVenture, me?: FakeVenture['members'][number]) => Math.min(20, Math.max(1, me ? partyOf(me) : 1,
    (v.invitation.limit ?? 20) - peopleIn(v.members.filter((m) => m !== me && !m.lapsed))));
  const withParty = (party: number) => (party > 1 ? ` for ${party}` : '');
  const toRow = (trip: Trip, launchedAt: string | null, createdAt: string): VentureRow => {
    const row = tripToRow(trip);
    const people = row.planning_headcount;
    const groupBudget = row.budget_amount === null ? null : row.budget_basis === 'per_person' ? row.budget_amount * people : row.budget_amount;
    return { ...row, group_token: trip.groupToken, group_budget: groupBudget, launched_at: launchedAt, created_at: createdAt, updated_at: new Date().toISOString(), revision: crypto.randomUUID() };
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
    helping: new Map(),
    rosters: new Map(),
    spots: new Map(),
    notices: { asked: [], letIn: [] },
    photos: new Map(),
    deletion: { crews: 0, asked: false, status: null, answers: [] },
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
    async deletionSummary(answers) {
      const guests = [...repo.crew.values()].flatMap((v) => v.members.filter((m) => !m.account && answers.includes(m.token))
        .map((m) => ({ token: m.token, name: m.name, title: v.invitation.title })));
      return { planned: repo.deletion.planned ?? repo.rows.size, crews: repo.deletion.crews, answers: guests };
    },
    async startDeletion() {
      repo.calls.push('startDeletion');
      repo.deletion.asked = true;
    },
    async deleteAccount(receipt, answers) {
      repo.calls.push('deleteAccount');
      if (repo.failNext) {
        repo.failNext = false;
        throw new CloudError("Couldn't delete your account: Failed to fetch");
      }
      if (!repo.deletion.asked) return { outcome: 'code' };
      const ventures = [...repo.rows.values()].map(rowToTrip).filter((t) => canCancel(t, new Date().toISOString().slice(0, 10)));
      if (ventures.length) return { outcome: 'active', ventures: ventures.map((t) => ({ id: t.id, title: t.name })) };
      repo.deletion = { ...repo.deletion, receipt, answers, status: 'working' };
      repo.rows.clear();
      return { outcome: 'accepted' };
    },
    async deletionStatus(receipt) {
      return receipt === repo.deletion.receipt ? repo.deletion.status : null;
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
    async saveVenture(trip, version) {
      repo.calls.push(`saveVenture ${trip.id}`);
      if (repo.failNext) {
        repo.failNext = false;
        throw new CloudError("Couldn't save the Venture: Failed to fetch");
      }
      const existing = repo.rows.get(trip.id);
      if (!existing && version) return { outcome: 'gone' };
      if (!existing) throw new CloudError('Couldn’t save the Venture: it isn’t in your account any more.');
      if (version && !version.madeFrom.includes(existing.revision!)) return { outcome: 'outdated', trip: rowToTrip(existing) };
      const next = { ...toRow(trip, existing.launched_at, existing.created_at), ...(version ? { revision: version.savingAs } : {}) };
      // Like the database (D7): a new fixed or locked date sends every RSVP back to pending.
      const when = (r: typeof next) => [r.schedule_start_date, r.schedule_end_date, r.schedule_start_time, r.schedule_end_time].join('|');
      if (when(existing) !== when(next)) {
        repo.rosters.set(trip.id, (repo.rosters.get(trip.id) ?? []).map((m) => ({ ...m, rsvp: null, letBackIn: false })));
      }
      // Like ventures_lock: decided once, as a date decision locks.
      next.open_after_lock = next.status === 'planning' && (existing.status === 'voting'
        ? (repo.rosters.get(trip.id) ?? []).length === 0 : existing.open_after_lock);
      repo.rows.set(trip.id, next);
      return { outcome: 'saved', trip: rowToTrip(next) };
    },
    async deleteVenture(id) {
      repo.calls.push(`deleteVenture ${id}`);
      repo.rows.delete(id);
      await repo.clearPhotos(id, null);
    },
    async uploadPhoto(ventureId, { framed, whole }) {
      repo.calls.push(`uploadPhoto ${ventureId}`);
      if (!user) throw new CloudError("Couldn't save the photo: Not signed in");
      const path = `${user.id}/${ventureId}/${crypto.randomUUID()}.jpg`;
      repo.photos.set(path, framed);
      repo.photos.set(path.replace('.jpg', '-full.jpg'), whole);
      return path;
    },
    async photoUrl(path) {
      return repo.photos.has(path) ? `https://photos.test/${path}` : null;
    },
    async wholePhoto(path) {
      const whole = repo.photos.get(path.replace('.jpg', '-full.jpg'));
      if (!whole) throw new CloudError("Couldn't open the photo: Object not found");
      return whole;
    },
    async clearPhotos(ventureId, keep) {
      repo.calls.push(`clearPhotos ${ventureId}`);
      for (const path of repo.photos.keys()) {
        if (path.includes(`/${ventureId}/`) && (!keep || !path.startsWith(keep.replace('.jpg', '')))) repo.photos.delete(path);
      }
    },
    // The Crew side, enough for page tests: one Venture per group token in `crew`.
    async invitation(groupToken) {
      const v = repo.crew.get(groupToken);
      return v ? { ...v.invitation, room: v.invitation.room ?? roomIn(v) } : null;
    },
    async nameInUse(groupToken, name) {
      const v = repo.crew.get(groupToken);
      return !!v && v.members.some((m) => m.name.toLowerCase() === name.trim().toLowerCase());
    },
    async joinVenture({ groupToken, name, days, requestKey, party }) {
      repo.calls.push(`joinVenture ${name.trim()} ${days.join(',')}${withParty(party)}`);
      const v = repo.crew.get(groupToken);
      if (!v) throw new CloudError("Couldn't send your answer: Invitation not found");
      const again = v.members.find((m) => m.requestKey === requestKey);
      if (again) return { outcome: 'joined', membershipId: again.id, token: again.token };
      if (v.invitation.state !== 'open') return v.invitation.state === 'full'
        ? { outcome: 'full', limit: v.invitation.limit ?? 0 } : { outcome: v.invitation.state };
      if (!name.trim()) throw new CloudError("Couldn't send your answer: A name is required");
      const left = roomIn(v);
      if (party > left) return { outcome: 'crowded', room: left };
      const member = { id: `m${v.members.length + 1}`, token: `t${v.members.length + 1}`, name: name.trim(), days, requestKey, party };
      v.members.push(member);
      if (v.invitation.limit !== null && peopleIn(v.members) >= v.invitation.limit) v.invitation.state = 'full';
      return { outcome: 'joined', membershipId: member.id, token: member.token };
    },
    async submitAvailability(token, days, party) {
      repo.calls.push(`submitAvailability ${days.join(',')}${withParty(party)}`);
      for (const v of repo.crew.values()) {
        const m = v.members.find((x) => x.token === token);
        if (m && party > roomIn(v, m)) return { outcome: 'crowded', room: roomIn(v, m) };
        if (m) { m.party = party; m.days = days; m.newRuns = []; return { outcome: 'updated' }; }
      }
      throw new CloudError("Couldn't save your answer: Response link not found");
    },
    async rsvpVenture({ groupToken, name, answer, requestKey, party }) {
      repo.calls.push(`rsvpVenture ${name.trim()} ${answer}${withParty(party)}`);
      const v = repo.crew.get(groupToken);
      if (!v) throw new CloudError("Couldn't send your answer: Invitation not found");
      const again = v.members.find((m) => m.requestKey === requestKey);
      if (again?.lapsed) return { outcome: 'lapsed' };
      if (again) { again.rsvp = answer; return { outcome: 'joined', membershipId: again.id, token: again.token }; }
      if (v.invitation.state !== 'open') return v.invitation.state === 'full'
        ? { outcome: 'full', limit: v.invitation.limit ?? 0 } : { outcome: v.invitation.state };
      if (!name.trim()) throw new CloudError("Couldn't send your answer: A name is required");
      const left = roomIn(v);
      if (party > left) return { outcome: 'crowded', room: left };
      const member = { id: `m${v.members.length + 1}`, token: `t${v.members.length + 1}`, name: name.trim(), days: [], requestKey, rsvp: answer, party };
      v.members.push(member);
      if (v.invitation.limit !== null && peopleIn(v.members) >= v.invitation.limit) v.invitation.state = 'full';
      return { outcome: 'joined', membershipId: member.id, token: member.token };
    },
    async submitRsvp(token, answer, party) {
      repo.calls.push(`submitRsvp ${answer}${withParty(party)}`);
      for (const v of repo.crew.values()) {
        const m = v.members.find((x) => x.token === token);
        if (m) {
          if (m.lapsed) return { outcome: 'lapsed' };
          if (!v.invitation.rsvpOpen && !m.letBackIn) return { outcome: 'closed' };
          if (party > roomIn(v, m)) return { outcome: 'crowded', room: roomIn(v, m) };
          m.rsvp = answer;
          m.party = party;
          return { outcome: 'updated' };
        }
      }
      throw new CloudError("Couldn't save your answer: Response link not found");
    },
    async myResponse(token) {
      for (const v of repo.crew.values()) {
        const m = v.members.find((x) => x.token === token);
        if (m) return { name: m.name, status: m.lapsed ? 'lapsed' : 'active', days: m.days, rsvp: m.rsvp ?? null, rsvpOpen: !m.lapsed && (v.invitation.rsvpOpen || !!m.letBackIn), letBackIn: !!m.letBackIn, newRuns: m.newRuns, party: m.party, room: roomIn(v, m) };
      }
      return null;
    },
    async deleteAnswer(token) {
      repo.calls.push(`deleteAnswer ${token}`);
      if (repo.failNext) {
        repo.failNext = false;
        throw new CloudError("Couldn't delete your answer: Failed to fetch");
      }
      for (const v of repo.crew.values()) {
        if (!v.members.some((m) => m.token === token)) continue;
        v.members = v.members.filter((m) => m.token !== token);
        return { outcome: 'deleted' };
      }
      return { outcome: 'gone' };
    },
    async crewPlan(groupToken, responseToken = null) {
      const v = repo.crew.get(groupToken);
      const mine = v?.members.find((m) => m.token === responseToken || (!!user && m.account === user.id));
      const rsvp = mine ? mine.rsvp : v?.invitation.mine?.rsvp;
      return (mine && !mine.lapsed) || v?.invitation.mine ? (rsvp === 'out' ? null : v?.plan ?? null) : null;
    },
    async crewIdeas(groupToken, responseToken = null) {
      if (!(await repo.crewPlan(groupToken, responseToken))) return null;
      const h = repo.helping.get(groupToken);
      const own = !!user && !!repo.crew.get(groupToken)?.invitation.mine;
      return {
        help: own ? h?.help[user!.id] ?? 'ask' : null,
        ideas: (h?.ideas ?? []).filter((i) => !i.aside || (!!user && i.account === user.id))
          .map(({ account, aside: _, ...i }) => ({ ...i, ...(user && account === user.id ? { mine: true } : {}) })),
      };
    },
    async askToHelp(groupToken) {
      repo.calls.push('askToHelp');
      if (!user) throw new CloudError("Couldn't ask to help plan: Not signed in");
      const h = repo.helping.get(groupToken) ?? { ideas: [], help: {} };
      repo.helping.set(groupToken, h);
      h.help[user.id] ??= 'asked';
    },
    async addIdea(groupToken, idea) {
      repo.calls.push(`addIdea ${idea.day} ${idea.when} ${idea.name} ${idea.url}`);
      const h = repo.helping.get(groupToken);
      if (repo.failNext || !user || h?.help[user.id] !== 'yes') {
        repo.failNext = false;
        throw new CloudError("Couldn't add your idea: Failed to fetch");
      }
      h.ideas.push({ ...idea, by: repo.crew.get(groupToken)?.invitation.mine?.name ?? '', account: user.id });
    },
    async removeIdea(ideaId) {
      repo.calls.push(`removeIdea ${ideaId}`);
      for (const h of repo.helping.values()) h.ideas = h.ideas.filter((i) => i.id !== ideaId);
    },
    async setHelpsPlan(memberId, allowed) {
      repo.calls.push(`setHelpsPlan ${memberId} ${allowed}`);
      for (const [id, list] of repo.rosters) repo.rosters.set(id, list.map((m) => (m.id === memberId ? { ...m, help: allowed ? 'yes' : 'declined' } : m)));
    },
    async plannerIdeas(ventureId) {
      const h = [...repo.helping.values()].find((x) => x.venture === ventureId);
      return (h?.ideas ?? []).filter((i) => !i.aside).map(({ account: _a, aside: _b, ...i }) => i);
    },
    async setIdeaAside(ideaId, aside) {
      repo.calls.push(`setIdeaAside ${ideaId} ${aside}`);
      for (const h of repo.helping.values()) for (const i of h.ideas) if (i.id === ideaId) i.aside = aside;
    },
    async keepResponse(groupToken, responseToken) {
      repo.calls.push(`keepResponse ${responseToken}`);
      const v = repo.crew.get(groupToken);
      const m = v?.members.find((x) => x.token === responseToken);
      if (!user || !v || !m || (m.account && m.account !== user.id)) return { outcome: 'gone' };
      m.account = user.id;
      v.invitation = { ...v.invitation, mine: { name: m.name, days: m.days, rsvp: m.rsvp ?? null } };
      return { outcome: 'kept' };
    },
    async crewRoster(ventureId, { photos = true } = {}) {
      repo.calls.push(`crewRoster ${ventureId}`);
      const members = repo.rosters.get(ventureId) ?? [];
      return photos ? [...members] : members.map(m => ({ ...m, photoUrl: null }));
    },
    async myNotices() {
      return { asked: [...repo.notices.asked], letIn: [...repo.notices.letIn] };
    },
    async crewCounts() {
      return Object.fromEntries([...repo.rosters].map(([id, list]) => [id, peopleIn(list.filter((m) => !m.lapsed))]));
    },
    async plannerCalendar(ventureId) {
      repo.calls.push(`plannerCalendar ${ventureId}`);
      if (repo.failNext) { repo.failNext = false; throw new CloudError("Couldn't open your calendar"); }
      return `calendar-of-${ventureId}`;
    },
    async recordTap(groupToken, tap) {
      repo.calls.push(`recordTap ${groupToken} ${tap}`);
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
    async setSeesHomes(memberId, allowed) {
      repo.calls.push(`setSeesHomes ${memberId} ${allowed}`);
      for (const [id, list] of repo.rosters) repo.rosters.set(id, list.map((m) => (m.id === memberId ? { ...m, seesHomes: allowed } : m)));
    },
    async askForSpot(groupToken, responseToken = null) {
      repo.calls.push(`askForSpot${responseToken ? ` ${responseToken}` : ''}`);
      if (!user) throw new CloudError("Couldn't ask for a spot: Log in to ask for a spot");
      const account = user.id;
      const invitation = repo.crew.get(groupToken)?.invitation;
      const missed = repo.crew.get(groupToken)?.members.find((m) => m.lapsed && m.token === responseToken);
      const back = !!missed || !!invitation?.lapsed;
      if (!back && invitation?.state === 'open') return { outcome: 'open' };
      if (!(back ? invitation?.canAskBack : invitation?.canAsk)) return { outcome: 'closed' };
      const spot = repo.spots.get(groupToken) ?? { requests: [] };
      repo.spots.set(groupToken, spot);
      if (!spot.requests.some((r) => r.account === account)) {
        spot.requests.push({ id: `s${spot.requests.length + 1}`, name: missed?.name ?? repo.profiles.get(account)?.displayName ?? '', made: false, emailed: false, back, account });
      }
      return { outcome: 'asked' };
    },
    async spotRequest(groupToken) {
      const mine = repo.spots.get(groupToken)?.requests.find((r) => r.account === user?.id);
      return mine ? { status: mine.made ? 'ready' : 'asked', notified: !repo.emailOff, emailMe: !!mine.emailMe } : null;
    },
    async emailMeAboutSpot(groupToken, wanted) {
      repo.calls.push(`emailMeAboutSpot ${wanted}`);
      const mine = repo.spots.get(groupToken)?.requests.find((r) => r.account === user?.id);
      if (mine) mine.emailMe = wanted;
    },
    async crewSpotRequests(ventureId) {
      const spot = [...repo.spots.values()].find((s) => s.venture === ventureId);
      return { open: spot?.open ?? true, late: spot?.late, requests: (spot?.requests ?? []).map(({ id, name, made, emailed, back }) => ({ id, name, made, emailed, back })) };
    },
    async makeRoom(requestId) {
      repo.calls.push(`makeRoom ${requestId}`);
      for (const spot of repo.spots.values()) {
        const asked = spot.requests.find((r) => r.id === requestId);
        const row = repo.rows.get(spot.venture ?? '');
        if (!asked || !row) continue;
        if (asked.back) {
          const list = repo.rosters.get(spot.venture ?? '') ?? [];
          if (list.filter((m) => !m.lapsed).length >= (row.max_opt_ins ?? 0)) { row.max_opt_ins = (row.max_opt_ins ?? 0) + 1; row.revision = crypto.randomUUID(); }
          repo.rosters.set(spot.venture ?? '', list.map((m) => (m.name === asked.name ? { ...m, lapsed: false, letBackIn: true } : m)));
          spot.requests = spot.requests.filter((r) => r !== asked);
          return { outcome: 'made', limit: row.max_opt_ins ?? 0, emailed: !!asked.emailMe };
        }
        if (spot.open === false) return { outcome: 'closed' };
        // Like the database, it raises the limit only when no spot is free.
        const taken = (repo.rosters.get(spot.venture ?? '') ?? []).filter((m) => !m.lapsed).length + spot.requests.filter((r) => r.made).length;
        if (!asked.made && taken >= (row.max_opt_ins ?? 0)) { row.max_opt_ins = (row.max_opt_ins ?? 0) + 1; row.revision = crypto.randomUUID(); asked.raised = true; }
        asked.made = true;
        asked.emailed = !!asked.emailMe;
        return { outcome: 'made', limit: row.max_opt_ins ?? 0 };
      }
      throw new CloudError("Couldn't make room: Only the Planner can make room");
    },
    async dismissSpotRequest(requestId) {
      repo.calls.push(`dismissSpotRequest ${requestId}`);
      for (const spot of repo.spots.values()) {
        const asked = spot.requests.find((r) => r.id === requestId);
        const row = repo.rows.get(spot.venture ?? '');
        if (!asked || !row) continue;
        spot.requests = spot.requests.filter((r) => r !== asked);
        if (asked.raised) { row.max_opt_ins = (row.max_opt_ins ?? 1) - 1; row.revision = crypto.randomUUID(); }
        return { limit: row.max_opt_ins ?? 0 };
      }
      throw new CloudError("Couldn't change that request: Only the Planner can answer a request");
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
