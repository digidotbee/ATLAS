// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker, { clean, type Env } from './index';

const account = { id: 'job-1', kind: 'account', digest: 'a'.repeat(64) };
const answer = { id: 'job-2', kind: 'answer', digest: 'b'.repeat(64) };

/** Supabase and Cloudflare as the Worker sees them. `steps` is what happened, in order. */
function world({ jobs = [account] as object[], files = [] as { bucket: string; name: string }[], late = { overdue: 0, hours: 0 }, fail = (_step: string): number | false => false } = {}) {
  const steps: string[] = [];
  const kept = new Map<string, { value: string; ttl: number }>();
  const sent: { to: string; from: string; subject: string; text: string }[] = [];
  let left = files;
  const request = vi.fn(async (url: string, init: RequestInit) => {
    const step = url.replace('https://db.test', '').replace('/rest/v1/rpc/', '');
    const body = JSON.parse(String(init.body));
    steps.push(init.method === 'DELETE' ? `delete ${step.replace('/storage/v1/object/', '')} ${body.prefixes.length}` : `${step}${body.job ? ` ${body.job}` : ''}`);
    const status = fail(steps.at(-1)!);
    if (status) return new Response('{"message":"maya@example.test is still in memberships"}', { status });
    if (init.method === 'DELETE') left = left.filter((f) => !body.prefixes.includes(f.name));
    return Response.json(step === 'deletion_jobs' ? jobs : step === 'deletion_files' ? left.slice(0, 1000) : step === 'tidy_deletions' ? late : { outcome: left.length ? 'files' : 'done' });
  });
  vi.stubGlobal('fetch', request);
  const env: Env = {
    SUPABASE_URL: 'https://db.test/', SUPABASE_SECRET_KEY: 'sb_secret_test', ALERT_FROM: 'alerts@example.test', ALERT_TO: 'dot@example.test',
    RESTORE_LIST: {
      get: async (key) => kept.get(key)?.value ?? null,
      put: async (key, value, { expirationTtl }) => { steps.push(`keep ${key.slice(0, 7)}`); kept.set(key, { value, ttl: expirationTtl }); },
      delete: async (key) => { kept.delete(key); },
    },
    EMAIL: { send: async (m) => { sent.push(m); } },
  };
  return { env, steps, kept, sent, request };
}

let logged: string[];
beforeEach(() => { logged = []; vi.spyOn(console, 'error').mockImplementation((m) => { logged.push(String(m)); }); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('The cleanup Worker', () => {
  it('CREW-14 puts the deletion on the restore list, deletes every file, then finishes', async () => {
    const w = world({ files: [...Array.from({ length: 1001 }, (_, i) => ({ bucket: 'venture-photos', name: `a/${i}` })), { bucket: 'profile-photos', name: 'a/me' }] });
    await worker.scheduled({}, w.env);
    expect(w.steps).toEqual(['deletion_jobs', 'keep aaaaaaa', 'deletion_files job-1', 'delete venture-photos 1000', 'deletion_files job-1',
      'delete venture-photos 1', 'delete profile-photos 1', 'deletion_files job-1', 'finish_deletion job-1', 'tidy_deletions']);
    expect(w.kept.get(account.digest)).toEqual({ value: 'account', ttl: 8 * 86400 });
    expect(w.request.mock.calls[0][1].headers).toMatchObject({ apikey: 'sb_secret_test' });
  });

  it('CREW-15 a guest\'s answer goes on the list too, and has no files', async () => {
    const w = world({ jobs: [answer] });
    await clean(w.env);
    expect(w.steps).toEqual(['deletion_jobs', 'keep bbbbbbb', 'finish_deletion job-2', 'tidy_deletions']);
  });

  it('CREW-14 a failure anywhere leaves that job for the next minute and doesn\'t hold up the others', async () => {
    const files = [{ bucket: 'profile-photos', name: 'a/me' }];
    for (const broken of ['deletion_files job-1', 'delete profile-photos 1', 'finish_deletion job-1']) {
      const w = world({ jobs: [account, answer], files, fail: (s) => s === broken && 500 });
      await clean(w.env);
      expect(w.steps.slice(-3), broken).toEqual(['keep bbbbbbb', 'finish_deletion job-2', 'tidy_deletions']);
      if (broken !== 'finish_deletion job-1') expect(w.steps).not.toContain('finish_deletion job-1');
    }
    expect(logged).toEqual(['Finishing an account failed: deletion_files answered 500', 'Finishing an account failed: profile-photos answered 500', 'Finishing an account failed: finish_deletion answered 500']);
  });

  it('CREW-14 nothing is finished if the restore list can\'t be written', async () => {
    const w = world();
    w.env.RESTORE_LIST.put = async () => { throw new Error('down'); };
    await clean(w.env);
    expect(w.steps).toEqual(['deletion_jobs', 'tidy_deletions']);
  });

  it('CREW-14 a deletion open for more than a day emails Dot once a day, with no one\'s name', async () => {
    const w = world({ jobs: [], late: { overdue: 2, hours: 30 } });
    await clean(w.env);
    await clean(w.env);
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0]).toMatchObject({ to: 'dot@example.test', from: 'alerts@example.test', subject: '2 deletions haven’t finished' });
    expect(w.sent[0].text).toContain('the oldest for 30.');
    expect(w.kept.get('alerted')?.ttl).toBe(86400);
  });

  it('an alert that can\'t be sent is tried again, and is in the logs either way', async () => {
    const w = world({ jobs: [], late: { overdue: 1, hours: 25 } });
    w.env.EMAIL!.send = async () => { throw new Error('E_SENDER_NOT_VERIFIED'); };
    await clean(w.env);
    expect(w.kept.has('alerted')).toBe(false);
    expect(logged[0]).toBe('Overdue deletions: 1, the oldest 25 hours');
  });

  it('CREW-14 a database that can\'t be reached for an hour, as with a wrong key, emails Dot once, and starts again once it answers', async () => {
    vi.useFakeTimers({ now: 0, toFake: ['Date'] });
    try {
      let status: number | false = 401;
      const w = world({ jobs: [], fail: () => status });
      const at = async (minutes: number) => { vi.setSystemTime(1 + minutes * 60_000); await clean(w.env); };
      await at(0);
      await at(59);
      expect(w.sent).toHaveLength(0);
      await at(60);
      await at(61);
      expect(w.sent).toHaveLength(1);
      expect(w.sent[0].subject).toBe('Deletions can’t run');
      expect(w.sent[0].text).toContain('for an hour');
      // It answers, so a later fault counts from its own start.
      status = false;
      await at(62);
      expect(w.kept.has('unreached')).toBe(false);
      w.kept.delete('alerted');
      status = 401;
      await at(500);
      await at(530);
      expect(w.sent).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });

  it('does nothing until its key is entered', async () => {
    const w = world();
    await clean({ ...w.env, SUPABASE_SECRET_KEY: undefined });
    expect(w.request).not.toHaveBeenCalled();
  });
});
