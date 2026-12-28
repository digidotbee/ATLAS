/**
 * A Venture's photo in the private `venture-photos` bucket (CREW-07, PRD v0.92;
 * supabase/migrations/20261229010000_venture_photos.sql). Each photo is two files in the Planner's
 * own folder: the picture as the card's window frames it, which a group link can show, and the whole
 * photo beside it, which only the Planner can read, for **Move**.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

/** A photo ready to upload: re-saved in this browser, so it carries no location or camera data. */
export interface PreparedPhoto {
  /** What the card's window shows. */
  framed: Blob;
  /** The whole photo, no larger than it needs to be to frame again. */
  whole: Blob;
}

export interface PhotoApi {
  /** Uploads both files into the Venture's folder and resolves with the path to save on the Venture. */
  uploadPhoto(ventureId: string, photo: PreparedPhoto): Promise<string>;
  /** An address that shows the photo for a while, or null when it's gone. */
  photoUrl(path: string): Promise<string | null>;
  /** The whole photo, for **Move**. */
  wholePhoto(path: string): Promise<Blob>;
  /** Deletes the Venture's photo files, except those of `keep`. */
  clearPhotos(ventureId: string, keep: string | null): Promise<void>;
}

const BUCKET = 'venture-photos';
/** Long enough for a tab left open all day; a removed photo's file is gone whatever its address says. */
export const PHOTO_URL_HOURS = 12;

const wholePath = (path: string) => path.replace(/\.jpg$/, '-full.jpg');

/** The photo's own ID, the last part of its path: it names the picture in addresses, and changes with it. */
export const photoId = (path: string) => path.replace(/^.*\//, '').replace(/\.jpg$/, '');

export function photoApi(db: () => Promise<SupabaseClient>, fail: (action: string, error: { message: string } | null) => never): PhotoApi {
  // A list of Ventures asks for all its photos at once, so one request signs them together.
  let asked: Map<string, ((url: string | null) => void)[]> | null = null;
  const signAsked = async () => {
    const batch = asked!;
    asked = null;
    const urls = new Map<string, string>();
    try {
      const { data } = await (await db()).storage.from(BUCKET).createSignedUrls([...batch.keys()], PHOTO_URL_HOURS * 3600);
      for (const s of data ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
    } catch {
      // Without an address the card shows its waves.
    }
    for (const [path, waiting] of batch) waiting.forEach((done) => done(urls.get(path) ?? null));
  };
  return {
    async uploadPhoto(ventureId, { framed, whole }) {
      const client = await db();
      const { data, error } = await client.auth.getSession();
      const account = data.session?.user.id;
      if (error || !account) fail("Couldn't save the photo", error);
      const path = `${account}/${ventureId}/${crypto.randomUUID()}.jpg`;
      const bucket = client.storage.from(BUCKET);
      const sent = await Promise.all([[path, framed], [wholePath(path), whole]].map(([name, file]) =>
        bucket.upload(name as string, file as Blob, { contentType: 'image/jpeg', upsert: false })));
      const failed = sent.find((s) => s.error);
      if (failed) {
        await bucket.remove([path, wholePath(path)]);
        fail("Couldn't save the photo", failed.error);
      }
      return path;
    },
    photoUrl(path) {
      return new Promise((done) => {
        if (!asked) {
          asked = new Map();
          queueMicrotask(() => void signAsked());
        }
        asked.set(path, [...(asked.get(path) ?? []), done]);
      });
    },
    async wholePhoto(path) {
      const { data, error } = await (await db()).storage.from(BUCKET).download(wholePath(path));
      if (error || !data) fail("Couldn't open the photo", error);
      return data;
    },
    async clearPhotos(ventureId, keep) {
      const client = await db();
      const { data: session } = await client.auth.getSession();
      const account = session.session?.user.id;
      if (!account) return;
      const folder = `${account}/${ventureId}`;
      const bucket = client.storage.from(BUCKET);
      const { data, error } = await bucket.list(folder);
      if (error) fail("Couldn't delete the old photo", error);
      const old = data.map((f) => `${folder}/${f.name}`).filter((name) => !keep || (name !== keep && name !== wholePath(keep)));
      if (!old.length) return;
      const removed = await bucket.remove(old);
      if (removed.error) fail("Couldn't delete the old photo", removed.error);
    },
  };
}
