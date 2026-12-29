import { useEffect, useState } from 'react';
import { PHOTO_URL_HOURS } from '../cloud/photos';
import { useCloud } from '../state/store';
import type { Trip } from '../domain/types';

/** Photos already on screen once, so moving between pages doesn't blank them. Addresses are dropped an hour before they expire. */
const seen = new Map<string, { url: string; until: number }>();
const known = (key: string) => {
  const hit = seen.get(key);
  return hit && hit.until > Date.now() ? hit.url : undefined;
};

/**
 * A card's photo as `CardFields.photo` takes it (CREW-07): undefined without a photo or when it can't
 * be loaded, so the card shows its waves; empty while it loads; then its address, already loaded.
 */
export function useCardPhoto(key: string | undefined, address: (key: string) => Promise<string | null>): string | undefined {
  const [result, setResult] = useState<{ key: string; url: string | undefined } | null>(null);
  useEffect(() => {
    if (!key || known(key)) return;
    let live = true;
    const settle = (url: string | undefined) => { if (live) setResult({ key, url }); };
    void address(key).then((url) => {
      if (!url || !live) return settle(undefined);
      const image = new Image();
      image.onload = () => {
        seen.set(key, { url, until: Date.now() + (PHOTO_URL_HOURS - 1) * 3_600_000 });
        settle(url);
      };
      image.onerror = () => settle(undefined);
      image.src = url;
    }, () => settle(undefined));
    return () => { live = false; };
    // `address` only turns the key into an address, so a new function isn't a new photo.
  }, [key]);
  if (!key) return undefined;
  const url = known(key);
  if (url) return url;
  return result?.key === key ? result.url : '';
}

/** The photo on one of the signed-in Planner's own Ventures. */
export function useVenturePhoto(trip: Pick<Trip, 'photoPath' | 'cancelledAt'>): string | undefined {
  const { photos } = useCloud();
  return useCardPhoto(photos && !trip.cancelledAt ? trip.photoPath : undefined, (path) => photos!.photoUrl(path));
}
