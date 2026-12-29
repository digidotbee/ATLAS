import type { BoardAction } from '../domain/board';
import type { AccountProfile, AccountProfileInput, CloudUser, DeletionSummary, ImportResult } from '../cloud/repo';
import type { PhotoApi, PreparedPhoto } from '../cloud/photos';
import type { ReplacedVenture } from './useCloudVentures';
import type { DeletionState } from './useDeletion';
import type { SyncSettings } from '../storage/local';
import type { CrewApi } from '../cloud/crew';
import type { AtlasData, ClimateMonth, FamilyProfile, Trip } from '../domain/types';

export type SyncStatus =
  | { state: 'off' }
  | { state: 'idle'; at: string }
  | { state: 'working'; label: string }
  | { state: 'error'; message: string }
  | { state: 'conflict'; remote: AtlasData };

/**
 * Sign-in and the signed-in Planner's Ventures (M1 part 2).
 * `off`: this build has no Supabase project, so everything stays in the browser as before.
 * `invalid`: the build's Supabase settings are wrong; the message says which.
 */
export type CloudStatus =
  | { mode: 'off' }
  | { mode: 'invalid'; message: string }
  | {
      mode: 'on';
      /** This build offers **Continue with Google** (PRD v0.40). */
      google: boolean;
      /** Still checking for a saved sign-in in this browser. */
      checking: boolean;
      user: CloudUser | null;
      /**
       * The signed-in account's name and photo (M2): undefined while loading, null until the
       * sign-up step saves them.
       */
      account: AccountProfile | null | undefined;
      /** Loading the name and photo failed; the message says why. */
      accountError: string | null;
      loading: boolean;
      saving: boolean;
      error: string | null;
      /** The last change here wasn't saved, because the account held a newer version (PRD v0.76). */
      replaced: ReplacedVenture | null;
      /** Where the account deletion this tab asked for stands (CREW-14). */
      deleted: DeletionState | null;
    };

/**
 * The store is published as four contexts, so a screen re-renders only when the part it reads
 * changes (refactor audit item 2). Typing in a Venture changes `StoreVentures` only; screens
 * that read just the account, the Gist sync or the actions don't re-render for it.
 */

/** The Ventures this browser can open. Changes with every edit. */
export interface StoreVentures {
  /** Every Venture this browser can open: the signed-in account's first, then browser-only ones. */
  data: AtlasData;
  /** Only what is saved in this browser (and the optional Gist). */
  localData: AtlasData;
  /** Ventures saved only in this browser that the signed-in Planner can import (M1 part 3). */
  importable: Trip[];
}

/** Sign-in, the account and the group link's functions. */
export interface StoreCloud {
  cloud: CloudStatus;
  /** The group link's database functions (M2 part 4), or null in browser-only builds. */
  crew: CrewApi | null;
  /** Where a Venture's photo comes from (CREW-07), or null in browser-only builds. */
  photos: Pick<PhotoApi, 'photoUrl' | 'wholePhoto'> | null;
  /** The signed-in Planner answered **Not now** to the import offer in this browser. */
  importOfferDismissed: boolean;
}

/** Saving in this browser and the optional Gist. */
export interface StoreSync {
  loadError: { error: string; raw: string } | null;
  saveError: string | null;
  sync: SyncStatus;
  syncSettings: SyncSettings | null;
  /**
   * D9: with account sign-in in this build, the Gist only receives a copy of what this browser
   * can open; it's never read back. Browser-only builds keep two-way Gist sync.
   */
  gistExportOnly: boolean;
}

/** Everything that changes the store. Stable for the provider's lifetime. */
export interface StoreActions {
  /**
   * Imports every importable Venture into the account, then removes from this browser only the
   * ones the account confirmed it holds. Rejects with a CloudError and changes nothing locally
   * when the import fails.
   */
  importLocal(): Promise<ImportResult>;
  dismissImportOffer(): void;
  addTrip(trip: Trip): void;
  /**
   * Launches a new Venture: into the signed-in account when this build has one, otherwise into
   * this browser. Rejects with a CloudError the Planner can read; retrying with the same Venture
   * ID returns the Venture already saved.
   */
  launchTrip(trip: Trip): Promise<void>;
  /** Resolve only after this invitation's settings are saved in the current account. */
  saveInvitation(trip: Trip, settings: Pick<Trip, 'rsvpBy' | 'cardTheme' | 'cardDateFormat'>): Promise<void>;
  /**
   * Applies `fn` to the Venture and resolves only once it's saved: in the account when the Venture
   * is there, otherwise at once in this browser. Rejects with a CloudError the Planner can read.
   */
  saveChange(trip: Trip, fn: (t: Trip) => Trip): Promise<void>;
  /**
   * Puts a photo on the Venture's card, or takes it off with null (CREW-07). Resolves once the account
   * holds the change; until then the card keeps what it had. The files it replaces are deleted.
   */
  savePhoto(ventureId: string, photo: (PreparedPhoto & { position: number }) | null): Promise<void>;
  /** **Cancel Venture** (CREW-13): resolves once the account holds it. Until then, and if it fails, the Venture stays as it was. */
  cancelVenture(id: string): Promise<void>;
  /**
   * Sends waiting changes to the account now instead of after the autosave delay, for a change made
   * just before the Planner is likely to leave, such as sharing. A failure waits like any autosave.
   */
  savePending(): Promise<void>;
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  /** Leaves for Google's sign-in; it returns to `redirectTo`, a full URL of this site. */
  signInWithGoogle(redirectTo: string): Promise<void>;
  signOut(): Promise<void>;
  /** What the account holds, and this browser's answers that no account does (CREW-14). */
  deletionSummary(): Promise<DeletionSummary>;
  /** Emails the code that **Delete account** needs; a code from logging in doesn't count. */
  sendDeletionCode(): Promise<void>;
  /** Deletes the signed-in account, and the guest answers chosen by private link. It rejects when nothing was deleted. */
  deleteAccount(code: string, answers: string[], tripIds: string[]): Promise<void>;
  /** Leaves the page that says the account is deleted. */
  dismissDeleted(): void;
  /** Saves the signed-in account's name and photo (the sign-up step and Your account, M2). */
  saveAccountProfile(input: AccountProfileInput): Promise<void>;
  /** Loads the account's Ventures again, and retries any save that failed. */
  refreshCloud(): Promise<void>;
  /** Loads the account's Ventures again after the database changed one, keeping edits still waiting to save. */
  reloadVentures(): Promise<void>;
  /** The person has read that their last change wasn't saved. */
  dismissReplaced(): void;
  updateTrip(id: string, fn: (t: Trip) => Trip): void;
  dispatchBoard(id: string, action: BoardAction): void;
  deleteTrip(id: string): void;
  updateProfile(fn: (p: FamilyProfile) => FamilyProfile): void;
  saveClimate(destination: string, climate: Record<string, ClimateMonth>): void;
  replaceAll(data: AtlasData): void;
  resetCorruptLocal(): void;
  connectSync(token: string): Promise<void>;
  disconnectSync(): void;
  syncNow(): Promise<void>;
  resolveConflict(keep: 'local' | 'remote'): Promise<void>;
}

/** The whole store, as `useStore` returns it. */
export type Store = StoreVentures & StoreCloud & StoreSync & StoreActions;
