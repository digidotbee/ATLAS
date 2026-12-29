/**
 * The photo picked in the wizard before the Planner has an account (LAUNCH-01, PRD v0.104). It waits
 * in this browser with the rest of the draft while they log in, because **Continue with Google** leaves
 * the page. One photo at most, already re-saved without its location. It goes when the Venture
 * launches, when the photo is removed, or when a new Venture is started.
 */
export interface DraftPhoto {
  file: Blob;
  /** Where the card's window sits on it, 0 to 100. */
  position: number;
}

const DB = 'atlas:draft-photo';
const STORE = 'photo';
interface Row { launchId: string; bytes: ArrayBuffer; position: number }

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(DB, 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction(STORE, mode);
      const request = work(tx.objectStore(STORE));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

export async function saveDraftPhoto(launchId: string, { file, position }: DraftPhoto): Promise<void> {
  // Bytes, not a Blob: some Safari versions can't keep Blobs.
  const row: Row = { launchId, bytes: await file.arrayBuffer(), position };
  await run('readwrite', (store) => store.put(row, 'draft'));
}

/** The photo kept for this draft, or null when there's none or this browser didn't keep it. */
export async function loadDraftPhoto(launchId: string): Promise<DraftPhoto | null> {
  try {
    const row = await run<Row | undefined>('readonly', (store) => store.get('draft'));
    return row?.launchId === launchId ? { file: new Blob([row.bytes], { type: 'image/jpeg' }), position: row.position } : null;
  } catch {
    return null;
  }
}

export async function clearDraftPhoto(): Promise<void> {
  try {
    await run('readwrite', (store) => store.clear());
  } catch {
    // A browser that can't open it has nothing kept.
  }
}
