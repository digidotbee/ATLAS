/**
 * Profile photos (M2): every photo is cropped to a centred square and re-encoded as a small JPEG
 * in the browser before it's uploaded. Re-encoding through a canvas keeps only the pixels, so the
 * camera's location and other metadata never reach ifcancan (PRD: photos can reveal a home).
 */
export const PHOTO_SIZE = 256;
const QUALITY = 0.85;

export class PhotoError extends Error {}

export async function squarePhoto(source: Blob): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    // from-image: phone photos taken sideways come out the right way up.
    bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
  } catch {
    throw new PhotoError('That file isn’t a photo ifcancan can read. Try a JPEG or PNG.');
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PhotoError('This browser can’t prepare photos. Try another browser.');
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
  if (!blob) throw new PhotoError('This browser can’t prepare photos. Try another browser.');
  return blob;
}

/**
 * Google's photo as a suggestion on the sign-up step (PRD v0.40). It's fetched once, here, and
 * kept only if the person keeps it, when it's uploaded to ifcancan's own storage like any other.
 * Google serves `=s96-c` sizes by default; ask for the size ifcancan keeps.
 */
export async function photoFromUrl(url: string): Promise<Blob> {
  const sized = url.replace(/=s\d+(-c)?$/, `=s${PHOTO_SIZE}-c`);
  const res = await fetch(sized, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new PhotoError(`Couldn’t load the photo (${res.status}).`);
  return squarePhoto(await res.blob());
}
