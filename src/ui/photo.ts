/**
 * Photos (M2, and the Venture card's since PRD v0.92). A profile photo is cropped to a centred square and re-encoded as a small JPEG
 * in the browser before it's uploaded. Re-encoding through a canvas keeps only the pixels, so the
 * camera's location and other metadata never reach ifcancan (PRD: photos can reveal a home).
 */
export const PHOTO_SIZE = 256;
const QUALITY = 0.85;

export class PhotoError extends Error {}

async function open(source: Blob): Promise<ImageBitmap> {
  try {
    // from-image: phone photos taken sideways come out the right way up.
    return await createImageBitmap(source, { imageOrientation: 'from-image' });
  } catch {
    throw new PhotoError('That file isn’t a photo ifcancan can read. Try a JPEG or PNG.');
  }
}

/** The part of a picture to keep, in its own pixels. */
interface Part { x: number; y: number; width: number; height: number }

/** Draws `part` at `width` × `height` and saves it as a JPEG, made of nothing but its pixels. */
async function redraw(bitmap: ImageBitmap, part: Part, width: number, height: number, quality = QUALITY): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PhotoError('This browser can’t prepare photos. Try another browser.');
  ctx.imageSmoothingQuality = 'high';
  // A see-through picture would turn black as a JPEG.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, part.x, part.y, part.width, part.height, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new PhotoError('This browser can’t prepare photos. Try another browser.');
  return blob;
}

export async function squarePhoto(source: Blob): Promise<Blob> {
  const bitmap = await open(source);
  const side = Math.min(bitmap.width, bitmap.height);
  try {
    return await redraw(bitmap, { x: (bitmap.width - side) / 2, y: (bitmap.height - side) / 2, width: side, height: side }, PHOTO_SIZE, PHOTO_SIZE);
  } finally {
    bitmap.close();
  }
}

/** The Venture card's window is 3:2, 540px wide at most on a page, so this stays sharp on a phone's screen. */
const FRAMED_WIDTH = 1350;
/** The whole photo kept for **Move**: its longest side, and the bucket's 2 MB limit. */
const WHOLE_SIDE = 2000;
const WHOLE_BYTES = 2 * 1024 * 1024;

/** The largest 3:2 part of a photo, `position` (0 to 100) along the side with room to move, as CSS `object-position` places it. */
export function framePart(width: number, height: number, position: number): Part {
  const wide = width > height * 1.5;
  const part = wide ? { width: height * 1.5, height } : { width, height: width / 1.5 };
  return { ...part, x: (width - part.width) * (position / 100), y: (height - part.height) * (position / 100) };
}

/** A Venture photo ready to upload (CREW-07): what the card's window shows, and the whole photo to frame again later. */
export async function framePhoto(source: Blob, position: number): Promise<{ framed: Blob; whole: Blob }> {
  const bitmap = await open(source);
  const { width, height } = bitmap;
  try {
    const part = framePart(width, height, position);
    const framedWidth = Math.min(FRAMED_WIDTH, Math.round(part.width));
    const framed = await redraw(bitmap, part, framedWidth, Math.max(1, Math.round(framedWidth / 1.5)));
    const scale = Math.min(1, WHOLE_SIDE / Math.max(width, height));
    const redrawn = (quality: number) =>
      redraw(bitmap, { x: 0, y: 0, width, height }, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), quality);
    let whole = await redrawn(QUALITY);
    if (whole.size > WHOLE_BYTES) whole = await redrawn(0.6);
    return { framed, whole };
  } finally {
    bitmap.close();
  }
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
