import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { forgetResponseToken, savedResponses, type CrewApi } from '../cloud/crew';
import { CloudError, type CloudRepo, type CloudUser, type DeletionSummary } from '../cloud/repo';
import { clearDraftPhoto } from '../storage/draftPhoto';
import { clearDraft, forgetImportDismissal } from '../storage/local';

/** Where an accepted deletion stands. It says `done` only once the server has. */
export type DeletionState = 'working' | 'late' | 'done';

/** Kept for this tab, so reloading the page still says where the deletion stands. */
const RECEIPT_KEY = 'orivoir:deletion';
const CHECK_EVERY_MS = 5000;
/** The server forgets finished work after a day, so a receipt it no longer knows is finished by then. */
const FORGOTTEN_AFTER_MS = 24 * 60 * 60 * 1000;

interface Receipt { receipt: string; at: number }
/** For a browser that refuses storage: this page still knows until it's closed. */
let unsaved: Receipt | null = null;
function savedReceipt(): Receipt | null {
  try { return JSON.parse(sessionStorage.getItem(RECEIPT_KEY) ?? 'null') as Receipt | null; } catch { return unsaved; }
}
function keepReceipt(value: Receipt | null) {
  try {
    if (value) sessionStorage.setItem(RECEIPT_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(RECEIPT_KEY);
  } catch { unsaved = value; }
}

/** A request that never got an answer, which says nothing about the code or the account. */
const unreachable = (e: unknown) => /fetch|network|load failed|timeout/i.test((e as Error).message);
const OFFLINE = 'We couldn’t reach ifcancan. Check your connection and try again.';

/** The server's refusal while a Venture is still live, with the ones to cancel first. */
export class StillActive extends CloudError {
  constructor(readonly ids: string[], titles: string[]) { super(`Cancel ${titles.join(', ')} first. Nothing was deleted.`); }
}

/** What this browser kept for the account. Answers given without logging in stay, unless they were chosen. */
function clearBrowser(owner: CloudUser, tripIds: string[], summary: DeletionSummary | null, chosen: string[]) {
  const staying = new Set(summary?.answers.map((a) => a.token).filter((t) => !chosen.includes(t)));
  for (const { groupToken, token } of savedResponses()) {
    if (chosen.includes(token) || (summary && !staying.has(token))) forgetResponseToken(groupToken);
  }
  try {
    clearDraft();
    void clearDraftPhoto();
    forgetImportDismissal(owner.id);
    // By Venture: packed checks, named by a list that starts with its ID (GearList), the Planner's calendar
    // address (Reminders) and the nudge put away (NudgeCard).
    for (const key of Object.keys(localStorage)) {
      if (tripIds.some((id) => key.startsWith(`orivoir:packed:["${id}"`) || key === `atlas:calendar:${id}` || key === `atlas:nudge:${id}`)) localStorage.removeItem(key);
    }
  } catch { /* Private browsing can refuse storage; it keeps nothing. */ }
}

/** **Delete account** (CREW-14): the code, the request and, once it's accepted, where it stands. */
export function useDeletion(repo: CloudRepo | null, user: RefObject<CloudUser | null>, leave: () => Promise<void>) {
  const [deleted, setDeleted] = useState<DeletionState | null>(() => (repo && savedReceipt() ? 'working' : null));
  const summary = useRef<DeletionSummary | null>(null);
  // One receipt and one proven code for every try, so a repeat after a lost answer is the same request.
  const attempt = useRef({ receipt: '', proven: '' });

  const deletionSummary = useCallback(async () => {
    if (!repo) throw new CloudError('Log in to delete your account.');
    return (summary.current = await repo.deletionSummary(savedResponses().map((r) => r.token)));
  }, [repo]);

  const sendDeletionCode = useCallback(async () => {
    const owner = user.current;
    if (!repo || !owner) throw new CloudError('Log in to delete your account.');
    try {
      await repo.startDeletion();
      await repo.sendCode(owner.email);
    } catch (e) { throw unreachable(e) ? new CloudError(OFFLINE) : e; }
  }, [repo, user]);

  const deleteAccount = useCallback(async (code: string, answers: string[], tripIds: string[]) => {
    const owner = user.current;
    if (!repo || !owner) throw new CloudError('Log in to delete your account.');
    if (attempt.current.proven !== code) {
      try { await repo.verifyCode(owner.email, code); } catch (e) {
        throw new CloudError(unreachable(e) ? OFFLINE : 'That code didn’t work, so nothing was deleted. Check the newest email.');
      }
      attempt.current.proven = code;
    }
    const receipt = (attempt.current.receipt ||= crypto.randomUUID());
    let result;
    try { result = await repo.deleteAccount(receipt, answers); } catch (e) {
      // The answer may have been lost after the server accepted, so ask before saying nothing was deleted.
      const status = await repo.deletionStatus(receipt).catch(() => { throw new CloudError(OFFLINE); });
      if (!status) throw unreachable(e) ? new CloudError(OFFLINE) : e;
      result = { outcome: 'accepted' as const };
    }
    if (result.outcome === 'code') {
      attempt.current.proven = '';
      throw new CloudError('That code is too old, so nothing was deleted. Send a new one.');
    }
    if (result.outcome === 'active') throw new StillActive(result.ventures.map((v) => v.id), result.ventures.map((v) => v.title));
    keepReceipt({ receipt, at: Date.now() });
    attempt.current = { receipt: '', proven: '' };
    clearBrowser(owner, tripIds, summary.current, answers);
    setDeleted('working');
    await leave();
  }, [repo, user, leave]);

  const watching = deleted === 'working' || deleted === 'late';
  useEffect(() => {
    if (!repo || !watching) return;
    let live = true;
    let timer: number | undefined;
    const check = async () => {
      const kept = savedReceipt();
      const status = kept && await repo.deletionStatus(kept.receipt).catch(() => undefined);
      if (!live) return;
      if (status === 'done' || (status === null && kept && Date.now() - kept.at > FORGOTTEN_AFTER_MS)) {
        keepReceipt(null);
        return setDeleted('done');
      }
      if (status) setDeleted(status);
      timer = window.setTimeout(() => void check(), CHECK_EVERY_MS);
    };
    void check();
    return () => { live = false; window.clearTimeout(timer); };
  }, [repo, watching]);

  const dismissDeleted = useCallback(() => setDeleted(null), []);
  return { deleted, deletionSummary, sendDeletionCode, deleteAccount, dismissDeleted };
}

/** **Delete my answer** (CREW-15): `gone` counts, because nothing is left behind the link either way. */
export async function deleteGuestAnswer(crew: CrewApi, groupToken: string, token: string): Promise<void> {
  await crew.deleteAnswer(token);
  forgetResponseToken(groupToken);
}
