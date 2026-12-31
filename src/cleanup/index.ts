/**
 * The cleanup Worker (CREW-14, CREW-15; docs/account-deletion.md). It has no address of its own: a timer runs it
 * every minute (wrangler.cleanup.jsonc). The database has already deleted a person's rows and shut their account
 * out. This finishes what the database can't: their files, then their sign-in. It keeps the restore list too.
 *
 * It holds a Supabase secret key, which can reach everything, so it's kept apart from the public Worker
 * (src/worker), never shares code that serves requests and never logs an ID, a name or a file's name.
 * Every step can run again. Whatever fails is tried again a minute later.
 */
export interface Env {
  SUPABASE_URL?: string;
  /** Entered by hand in Cloudflare, never in the repo. Without it the Worker does nothing. */
  SUPABASE_SECRET_KEY?: string;
  /** Scrambled IDs of what was deleted, outside the database, so a restored backup can be cleaned again. */
  RESTORE_LIST: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options: { expirationTtl: number }): Promise<void>;
    delete(key: string): Promise<void>;
  };
  /** Cloudflare Email Service (https://developers.cloudflare.com/email-service/api/send-emails/workers-api/). */
  EMAIL?: { send(message: { to: string; from: string; subject: string; text: string }): Promise<unknown> };
  /** Both entered by hand in Cloudflare: the alert's sender, on a domain set up for sending, and who gets it. */
  ALERT_FROM?: string;
  ALERT_TO?: string;
}

interface Job { id: string; kind: 'account' | 'answer'; digest: string }
interface StoredFile { bucket: string; name: string }

/** Supabase Pro keeps daily backups for 7 days; one more covers the day a backup was made. */
const RESTORE_LIST_SECONDS = 8 * 24 * 60 * 60;
const DAY_SECONDS = 24 * 60 * 60;
/** A database that can't be asked can't say what's late, so this long without an answer is reported too. */
const UNREACHED_HOURS = 1;
/** At most this many lots of 1,000 files in one run; the next minute goes on. */
const FILE_LOTS = 10;
const TIMEOUT_MS = 20_000;

async function call(env: Env, method: 'POST' | 'DELETE', path: string, body: unknown): Promise<unknown> {
  const response = await fetch(`${env.SUPABASE_URL!.replace(/\/$/, '')}${path}`, {
    method,
    headers: { apikey: env.SUPABASE_SECRET_KEY!, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // Only the status: an error's own words could name a table, a file or a person.
  if (!response.ok) throw new Error(`${path.replace(/^.*\//, '')} answered ${response.status}`);
  return response.json();
}
const ask = (env: Env, name: string, body: object = {}) => call(env, 'POST', `/rest/v1/rpc/${name}`, body);

/** Deletes an account's files through the Storage API, which removes the files themselves and not only their rows. */
async function deleteFiles(env: Env, job: Job): Promise<void> {
  for (let lot = 0; lot < FILE_LOTS; lot++) {
    const files = (await ask(env, 'deletion_files', { job: job.id })) as StoredFile[];
    if (!files.length) return;
    for (const bucket of new Set(files.map((f) => f.bucket))) {
      await call(env, 'DELETE', `/storage/v1/object/${encodeURIComponent(bucket)}`, { prefixes: files.filter((f) => f.bucket === bucket).map((f) => f.name) });
    }
  }
}

async function finish(env: Env, job: Job): Promise<void> {
  // First, so nothing is ever finished without being on the list.
  await env.RESTORE_LIST.put(job.digest, job.kind, { expirationTtl: RESTORE_LIST_SECONDS });
  if (job.kind === 'account') await deleteFiles(env, job);
  // The database checks what's left before it says done, and answers `files` if any remain.
  await ask(env, 'finish_deletion', { job: job.id });
}

/** Emails Dot, at most once a day. What's wrong and for how long, never who. */
async function email(env: Env, subject: string, text: string): Promise<void> {
  if (!env.EMAIL || !env.ALERT_FROM || !env.ALERT_TO || await env.RESTORE_LIST.get('alerted')) return;
  await env.EMAIL.send({ to: env.ALERT_TO, from: env.ALERT_FROM, subject, text });
  await env.RESTORE_LIST.put('alerted', 'yes', { expirationTtl: DAY_SECONDS });
}

/** Something has waited more than 24 hours. */
async function alertOverdue(env: Env, overdue: number, hours: number): Promise<void> {
  console.error(`Overdue deletions: ${overdue}, the oldest ${hours} hours`);
  await email(env, overdue === 1 ? 'A deletion hasn’t finished' : `${overdue} deletions haven’t finished`,
    `${overdue === 1 ? 'One deletion has' : `${overdue} deletions have`} been waiting for more than 24 hours, the oldest for ${hours}. `
      + 'The Worker keeps trying every minute. Its logs in Cloudflare say which step fails.');
}

/** The database hasn't answered, as when its key is wrong, so nothing can finish and nothing can say it's late. */
async function noteUnreached(env: Env, now: number): Promise<void> {
  const since = Number(await env.RESTORE_LIST.get('unreached'));
  if (!since) return env.RESTORE_LIST.put('unreached', String(now), { expirationTtl: 30 * DAY_SECONDS });
  const hours = Math.floor((now - since) / 3_600_000);
  if (hours < UNREACHED_HOURS) return;
  await email(env, 'Deletions can’t run',
    `The cleanup Worker hasn’t reached the database for ${hours === 1 ? 'an hour' : `${hours} hours`}, so no deletion can finish. `
      + 'Check its SUPABASE_SECRET_KEY in Cloudflare, and that the Supabase project is running. It keeps trying every minute.');
}

/** One run. A job that fails never holds up the others or the alert. */
export async function clean(env: Env): Promise<void> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return;
  const failed = (step: string) => (e: unknown) => console.error(`${step} failed: ${e instanceof Error ? e.message : 'unknown'}`);
  const jobs = (await ask(env, 'deletion_jobs').catch(failed('Reading the jobs')) ?? []) as Job[];
  for (const job of jobs) await finish(env, job).catch(failed(`Finishing an ${job.kind}`));
  const late = (await ask(env, 'tidy_deletions').catch(failed('Tidying'))) as { overdue: number; hours: number } | undefined;
  if (!late) return noteUnreached(env, Date.now()).catch(failed('The alert'));
  if (late.overdue) await alertOverdue(env, late.overdue, late.hours).catch(failed('The alert'));
  if (await env.RESTORE_LIST.get('unreached').catch(() => null)) await env.RESTORE_LIST.delete('unreached').catch(failed('The alert'));
}

export default {
  scheduled: (_event: unknown, env: Env): Promise<void> => clean(env),
};
