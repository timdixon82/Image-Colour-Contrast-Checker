/**
 * Small dark text: most pixels of a thin stroke are only part covered, so a
 * strip with no solid pixel colour read far lighter than the text (work item
 * 032, stage 4). The strokes here are drawn with known pixel coverage.
 */

import { describe, it, expect } from 'vitest';
import { worstStripContrast } from './contrast.js';

const PAGE = [247, 246, 244];
const NAVY = [0, 36, 70];
const H = 20;

/** Coverage of each pixel column of one stroke. */
const CRISP = [0.5, 1, 1, 0.5];
const SOFT = [0.55, 0.65, 1, 0.6]; // one column in four is fully covered
const THIN = [0.35, 0.6, 0.35]; // never fully covered

const mix = (ink, share) => PAGE.map((b, c) => Math.round(b + (ink[c] - b) * share));

/** A line of words, each a list of strokes `[coverage, ink colour]` 8 px apart. */
function draw(words) {
  const width = 20 + words.reduce((n, w) => n + w.strokes * 12 + 12, 0);
  const data = new Uint8ClampedArray(width * 40 * 4);
  for (let i = 0; i < width * 40; i++) data.set([...PAGE, 255], i * 4);
  let x = 10;
  for (const { strokes, shape, ink } of words) {
    for (let s = 0; s < strokes; s++, x += 12) {
      shape.forEach((share, dx) => {
        for (let y = 13; y < 27; y++) data.set([...mix(ink, share), 255], (y * width + x + dx) * 4);
      });
    }
    x += 12;
  }
  return { img: { data, width, height: 40 }, box: [8, 10, width - 16, H] };
}
const read = (words) => {
  const { img, box } = draw(words);
  return worstStripContrast(img, ...box).solid;
};
const word = (shape, ink = NAVY, strokes = 8) => ({ strokes, shape, ink });

describe('small anti-aliased dark text', () => {
  it('reads as its true colour when the same ink is solid elsewhere in the line', () => {
    const r = read([word(CRISP), word(SOFT), word(CRISP)]);
    expect(r.fgHex).toBe('#002446');
    expect(r.contrast).toBeGreaterThan(14);
  });

  it('keeps the light reading of thin strokes that never reach the dark colour', () => {
    expect(read([word(CRISP), word(THIN), word(CRISP)]).contrast).toBeLessThan(4.5);
  });

  it('keeps grey text beside dark text', () => {
    for (const shape of [CRISP, SOFT, THIN]) {
      expect(read([word(CRISP), word(shape, [140, 140, 140]), word(CRISP)]).contrast).toBeLessThan(4.5);
    }
  });

  it('keeps the light reading where only one strip is solid and dark', () => {
    expect(read([word(CRISP, NAVY, 1), word(SOFT)]).contrast).toBeLessThan(10);
  });
});
