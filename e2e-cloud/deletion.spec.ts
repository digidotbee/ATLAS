import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import { clean, type Env } from '../src/cleanup';

/**
 * Delete account's server half against real sign-ins, files and data requests: the database functions and the
 * cleanup Worker itself (src/cleanup). There's no screen yet, so these call them the way the screens will.
 * supabase/tests/sql/account_deletion.sql has the rest of the rules.
 */
const URL = process.env.SUPABASE_API_URL!;
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY!;
const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:24324';
const LOCKED = 'public.start_deletion(), public.delete_account(text, text[]), public.deletion_status(text), public.delete_answer(text)';

const sql = (query: string) => execFileSync('docker', ['exec', 'supabase_db_orivoir', 'psql', '-U', 'postgres', '-qtA', '-v', 'ON_ERROR_STOP=1', '-c', query]).toString().trim();
const visitor = () => createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jpeg = () => new Blob([new Uint8Array([255, 216, 255, 217])], { type: 'image/jpeg' });

/** Asks for a code and returns it. One request per address a second (`max_frequency`). */
async function codeFor(email: string): Promise<string> {
  await wait(1500);
  const after = Date.now() - 500;
  expect((await visitor().auth.signInWithOtp({ email })).error).toBeNull();
  for (let i = 0; i < 40; i++) {
    const { messages } = (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()) as { messages: { ID: string; Created: string }[] };
    const fresh = messages.find((m) => Date.parse(m.Created) >= after);
    if (fresh) return /\b(\d{6})\b/.exec(((await (await fetch(`${MAILPIT}/api/v1/message/${fresh.ID}`)).json()) as { Text: string }).Text)![1];
    await wait(300);
  }
  throw new Error(`No code reached ${email}`);
}
async function logIn(email: string) {
  const client = visitor();
  const { data, error } = await client.auth.verifyOtp({ email, token: await codeFor(email), type: 'email' });
  expect(error).toBeNull();
  return { client, id: data.user!.id, session: data.session! };
}

/** The cleanup Worker's surroundings, with the restore list in memory. */
function surroundings() {
  const list = new Map<string, string>();
  const env: Env = {
    SUPABASE_URL: URL, SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY!,
    RESTORE_LIST: { get: async (k) => list.get(k) ?? null, put: async (k, v) => void list.set(k, v) },
  };
  return { env, list };
}

test.beforeAll(async () => {
  // Closed to everyone until the screens exist.
  expect((await visitor().rpc('delete_answer', { token: 'x' })).error?.code).toBe('42501');
  sql(`grant execute on function ${LOCKED} to anon, authenticated`);
});
test.afterAll(() => { sql(`revoke execute on function ${LOCKED} from anon, authenticated`); });

test('CREW-14 an account is deleted with its files and sign-in, its old login opens nothing, and signing up again starts empty', async () => {
  test.setTimeout(90_000);
  const email = `gone-${Date.now()}@example.test`;
  const other = await logIn(`stays-${Date.now()}@example.test`);
  const maya = await logIn(email);
  for (const [who, name] of [[maya, 'Maya'], [other, 'Kai']] as const) {
    expect((await who.client.from('profiles').upsert({ id: who.id, display_name: name })).error).toBeNull();
    expect((await who.client.storage.from('profile-photos').upload(`${who.id}/me.jpg`, jpeg(), { contentType: 'image/jpeg' })).error).toBeNull();
  }
  const old = (path: string, init: RequestInit = {}) => fetch(`${URL}${path}`, {
    ...init, headers: { apikey: KEY, authorization: `Bearer ${maya.session.access_token}`, ...(init.headers as Record<string, string>) },
  });
  expect((await old('/rest/v1/profiles?select=id')).status).toBe(200);

  // The code from logging in doesn't count; one entered after asking does.
  const receipt = crypto.randomUUID();
  await wait(1100);
  expect((await maya.client.rpc('start_deletion')).error).toBeNull();
  expect((await maya.client.rpc('delete_account', { receipt })).data).toEqual({ outcome: 'code' });
  const token = await codeFor(email);
  const fresh = visitor();
  expect((await fresh.auth.verifyOtp({ email, token, type: 'email' })).error).toBeNull();
  expect((await visitor().auth.verifyOtp({ email, token, type: 'email' })).error).not.toBeNull();

  // A double tap is one deletion. The second may find the login already refused.
  const taps = await Promise.all([fresh.rpc('delete_account', { receipt }), fresh.rpc('delete_account', { receipt })]);
  expect(taps.filter((t) => t.data?.outcome === 'accepted').length).toBeGreaterThan(0);
  for (const t of taps) expect(t.data?.outcome === 'accepted' || t.status === 401).toBe(true);
  expect(sql(`select count(*) from public.deletions where subject = '${maya.id}'`)).toBe('1');

  const refused = async () => {
    expect((await old('/rest/v1/profiles?select=id')).status).toBe(401);
    expect((await old('/rest/v1/rpc/my_notices', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } })).status).toBe(401);
    expect((await old(`/storage/v1/object/authenticated/profile-photos/${maya.id}/me.jpg`)).status).toBeGreaterThanOrEqual(400);
    expect((await old(`/storage/v1/object/profile-photos/${maya.id}/again.jpg`, { method: 'POST', body: jpeg(), headers: { 'content-type': 'image/jpeg' } })).status).toBeGreaterThanOrEqual(400);
    expect((await visitor().auth.refreshSession({ refresh_token: maya.session.refresh_token })).error).not.toBeNull();
  };
  await refused();
  const status = async () => (await visitor().rpc('deletion_status', { receipt })).data;
  expect(await status()).toBe('working');

  // The first run is cut off after the files; the next one finishes. Only then does it say deleted.
  const { env, list } = surroundings();
  const real = globalThis.fetch;
  globalThis.fetch = ((url: string, init?: RequestInit) => (String(url).endsWith('/finish_deletion')
    ? Promise.reject(new Error('cut off')) : real(url, init))) as typeof fetch;
  try { await clean(env); } finally { globalThis.fetch = real; }
  expect(await status()).toBe('working');
  await Promise.all([clean(env), clean(env)]);
  expect(await status()).toBe('done');
  await clean(env);
  expect(list.get(sql(`select public.subject_digest('${maya.id}')`))).toBe('account');
  await refused();
  expect(sql(`select (select count(*) from auth.users where id = '${maya.id}' or email = '${email}')
    + (select count(*) from storage.objects where name like '${maya.id}/%') + (select count(*) from public.profiles where id = '${maya.id}')
    + (select count(*) from auth.audit_log_entries where payload::text like '%${email}%')`)).toBe('0');
  // The file itself, not only its row.
  expect(execFileSync('docker', ['exec', 'supabase_storage_orivoir', 'sh', '-c', `find / -path '*${maya.id}*' -type f 2>/dev/null | wc -l`]).toString().trim()).toBe('0');

  // Nobody else notices.
  expect((await other.client.from('profiles').select('display_name')).data).toEqual([{ display_name: 'Kai' }]);
  expect((await other.client.storage.from('profile-photos').download(`${other.id}/me.jpg`)).error).toBeNull();
  expect(execFileSync('docker', ['exec', 'supabase_storage_orivoir', 'sh', '-c', `find / -path '*${other.id}*' -type f 2>/dev/null | wc -l`]).toString().trim()).not.toBe('0');

  const again = await logIn(email);
  expect(again.id).not.toBe(maya.id);
  expect((await again.client.from('profiles').select('*')).data).toEqual([]);
});
