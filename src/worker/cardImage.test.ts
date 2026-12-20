import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CARD_HEIGHT, CARD_WIDTH, type CardFields } from '../domain/ventureCard';
import { cardPng, cardVersion } from './cardImage';

const file = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)));
const wasm = file('../../node_modules/@resvg/resvg-wasm/index_bg.wasm');
const fonts = ['dm-sans-500', 'dm-sans-700', 'fraunces-300', 'fraunces-400'].map((n) => new Uint8Array(file(`./fonts/${n}.ttf`)));

const fields: CardFields = {
  title: 'Cabin weekend',
  planner: 'Maya',
  dated: null,
  runs: [{ start: '2027-06-10', end: '2027-06-11' }],
  deadline: '2027-06-01',
  theme: 'storm',
  dateOrder: 'month_first',
};

describe('Venture card picture', () => {
  it('CREW-07 draws the card as a 1200 by 628 PNG with its fonts', async () => {
    const png = await cardPng(fields, wasm, fonts);
    expect([...png.slice(0, 4)]).toEqual([137, 80, 78, 71]);
    const view = new DataView(png.buffer, png.byteOffset);
    expect(view.getUint32(16)).toBe(CARD_WIDTH);
    expect(view.getUint32(20)).toBe(CARD_HEIGHT);
    expect(png.byteLength).toBeLessThan(600_000); // WhatsApp's preview limit
  }, 20_000);

  it('CREW-07 the version follows the card: same fields, same version; any change, a new one', () => {
    expect(cardVersion(fields)).toBe(cardVersion({ ...fields }));
    expect(cardVersion({ ...fields, title: 'Cabin weekend!' })).not.toBe(cardVersion(fields));
    expect(cardVersion({ ...fields, theme: 'daylight' })).not.toBe(cardVersion(fields));
  });

  it('CREW-07 the new picture design gives every card a new version, so cached pictures of the old design are left behind', () => {
    // The version before the title-only picture (PRD v0.54): a hash of the fields alone.
    const text = JSON.stringify(fields);
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    expect(cardVersion(fields)).not.toBe((h >>> 0).toString(36));
  });
});
