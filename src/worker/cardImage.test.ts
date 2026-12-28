import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CARD_HEIGHT, CARD_WIDTH, type CardFields } from '../domain/ventureCard';
import { cardPicture, cardVersion } from './cardImage';

const file = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)));
const wasm = {
  renderer: file('../../node_modules/@resvg/resvg-wasm/index_bg.wasm') as BufferSource,
  jpeg: new WebAssembly.Module(file('../../node_modules/@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm') as BufferSource),
};
const fonts = ['bebas-neue-400', 'dm-mono-400'].map((n) => new Uint8Array(file(`./fonts/${n}.ttf`)));

/** A 6 × 4 photo of one color. */
const TINY_JPEG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAAEAAYDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCeiiivMPZP/9k=';

const fields: CardFields = {
  title: 'Cabin weekend',
  planner: 'Maya',
  dated: null,
  runs: [{ start: '2027-06-10', end: '2027-06-11' }],
  deadline: '2027-06-01',
  dateOrder: 'month_first',
};

describe('Venture card picture', () => {
  it('CREW-07 draws the card as a 1200 by 960 PNG with its fonts', async () => {
    const png = await cardPicture(fields, wasm, fonts);
    expect([...png.slice(0, 4)]).toEqual([137, 80, 78, 71]);
    const view = new DataView(png.buffer, png.byteOffset);
    expect(view.getUint32(16)).toBe(CARD_WIDTH);
    expect(view.getUint32(20)).toBe(CARD_HEIGHT);
    expect(png.byteLength).toBeLessThan(600_000); // WhatsApp's preview limit
  }, 20_000);

  it('CREW-07 with a photo the picture is a JPEG a chat can show, the same size', async () => {
    const photo = `data:image/jpeg;base64,${TINY_JPEG}`;
    const jpeg = await cardPicture({ ...fields, photo }, wasm, fonts);
    expect([...jpeg.slice(0, 3)]).toEqual([255, 216, 255]);
    // The size sits in the frame header (SOF0 or SOF2): height, then width.
    const at = jpeg.findIndex((b, i) => b === 255 && (jpeg[i + 1] === 0xc0 || jpeg[i + 1] === 0xc2));
    expect([jpeg[at + 5] * 256 + jpeg[at + 6], jpeg[at + 7] * 256 + jpeg[at + 8]]).toEqual([CARD_HEIGHT, CARD_WIDTH]);
    expect(jpeg.byteLength).toBeLessThan(600_000);
  }, 20_000);

  it('CREW-07 the version follows the card: same fields, same version; any change, a new one', () => {
    expect(cardVersion(fields)).toBe(cardVersion({ ...fields }));
    expect(cardVersion({ ...fields, title: 'Cabin weekend!' })).not.toBe(cardVersion(fields));
  });

  it('CREW-07 the new picture design gives every card a new version, so cached pictures of the old design are left behind', () => {
    // The version before the title-only picture (PRD v0.54): a hash of the fields alone.
    const text = JSON.stringify(fields);
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    expect(cardVersion(fields)).not.toBe((h >>> 0).toString(36));
  });
});
