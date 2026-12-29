import { emptyData } from '../domain/factory';
import type { AtlasData } from '../domain/types';
import { parseAtlasData } from '../domain/validate';

const DATA_KEY = 'atlas:data:v1';
const SYNC_KEY = 'atlas:sync:v1';

export type LoadResult =
  | { ok: true; data: AtlasData; fresh: boolean }
  | { ok: false; error: string; raw: string };

export function loadLocal(storage: Storage = localStorage): LoadResult {
  const raw = storage.getItem(DATA_KEY);
  if (raw === null) return { ok: true, data: emptyData(), fresh: true };
  try {
    return { ok: true, data: parseAtlasData(JSON.parse(raw), 'Saved browser data'), fresh: false };
  } catch (e) {
    return { ok: false, error: (e as Error).message, raw };
  }
}

export function saveLocal(data: AtlasData, storage: Storage = localStorage): void {
  // Let quota / privacy-mode errors propagate: the caller shows them.
  storage.setItem(DATA_KEY, JSON.stringify(data));
}

export function clearLocal(storage: Storage = localStorage): void {
  storage.removeItem(DATA_KEY);
}

export interface SyncSettings {
  token: string;
  gistId: string;
  /** updatedAt of the data last known to be identical locally and in the Gist. */
  lastSyncedAt: string;
}

/** The token stays on this device only — it is never written into the Gist itself. */
export function loadSyncSettings(storage: Storage = localStorage): SyncSettings | null {
  const raw = storage.getItem(SYNC_KEY);
  if (!raw) return null;
  const s = JSON.parse(raw) as SyncSettings;
  if (typeof s.token !== 'string' || typeof s.gistId !== 'string') {
    throw new Error('Saved sync settings are damaged. Disconnect and reconnect sync in Settings.');
  }
  return s;
}

export function saveSyncSettings(s: SyncSettings | null, storage: Storage = localStorage): void {
  if (s === null) storage.removeItem(SYNC_KEY);
  else storage.setItem(SYNC_KEY, JSON.stringify(s));
}

export function downloadJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const DRAFT_KEY = 'atlas:draft:v1';

/**
 * The wizard's unlaunched Venture, kept in this browser while the Planner signs in
 * (M1 part 2: save it before asking for the code, restore it after). `T` is the wizard's shape.
 */
export function saveDraft<T>(draft: T, storage: Storage = localStorage): void {
  storage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

/** The saved draft, or null. An unreadable draft is removed so the wizard can start fresh. */
export function loadDraft<T>(storage: Storage = localStorage): T | null {
  const raw = storage.getItem(DRAFT_KEY);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    storage.removeItem(DRAFT_KEY);
    return null;
  }
}

export function clearDraft(storage: Storage = localStorage): void {
  storage.removeItem(DRAFT_KEY);
}

const SIGNED_IN_KEY = 'atlas:signed-in-note:v1';

/**
 * The log in screen marks that someone just signed in, so the page they return to can say so once
 * (the wizard's "You’re signed in as …" note). Kept for this tab only.
 */
export function markJustSignedIn(storage: Storage = sessionStorage): void {
  storage.setItem(SIGNED_IN_KEY, '1');
}

/** True once after `markJustSignedIn`, then false. */
export function takeJustSignedIn(storage: Storage = sessionStorage): boolean {
  const was = storage.getItem(SIGNED_IN_KEY) === '1';
  storage.removeItem(SIGNED_IN_KEY);
  return was;
}

const IMPORT_OFFER_KEY = 'atlas:import-offer:v1';

/**
 * Accounts that answered **Not now** to the import offer in this browser (M1 part 3). The offer
 * then stays in Settings only. Holds account IDs, never email addresses.
 */
export function loadImportDismissals(storage: Storage = localStorage): string[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(IMPORT_OFFER_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    storage.removeItem(IMPORT_OFFER_KEY);
    return [];
  }
}

/** The account was deleted, so its ID goes too (CREW-14). */
export function forgetImportDismissal(userId: string, storage: Storage = localStorage): void {
  const ids = loadImportDismissals(storage).filter((id) => id !== userId);
  if (ids.length) storage.setItem(IMPORT_OFFER_KEY, JSON.stringify(ids));
  else storage.removeItem(IMPORT_OFFER_KEY);
}

export function dismissImportOffer(userId: string, storage: Storage = localStorage): void {
  const ids = loadImportDismissals(storage);
  if (!ids.includes(userId)) storage.setItem(IMPORT_OFFER_KEY, JSON.stringify([...ids, userId]));
}
