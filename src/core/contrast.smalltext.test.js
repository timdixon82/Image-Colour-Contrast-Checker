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
// A slanted stroke: fully covered on two rows in three only.
const SOFT = [[0.25, 1, 0.7], [0.4, 1, 0.55], [0.4, 0.85, 0.55]];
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
      for (let y = 13; y < 27; y++) {
        const row = Array.isArray(shape[0]) ? shape[y % shape.length] : shape;
        row.forEach((share, dx) => data.set([...mix(ink, share), 255], (y * width + x + dx) * 4));
      }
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

// A dark mark near pale text is not that text read badly (false passes in 0.19.0).
describe('pale text near a dark mark', () => {
  const GREY = [136, 136, 136];
  const words = [word(CRISP), word(CRISP, GREY), word(CRISP)];
  // The pale word runs from x 118 to 214.
  // Thin marks: thick ones outweigh the pale ink, a separate and older limit.
  const MARKS = {
    underline: [[118, 27, 96, 2]],
    'divider across the box': [[0, 28, 400, 3]],
    strikethrough: [[118, 19, 96, 1]],
    'border above and below': [[0, 11, 400, 1], [0, 28, 400, 1]],
    ribbon: [[100, 26, 130, 1]],
    'dotted underline': Array.from({ length: 24 }, (_, i) => [118 + i * 4, 26, 3, 3]),
    'dashes under each stroke': Array.from({ length: 8 }, (_, i) => [118 + i * 12, 27, 9, 3])
  };

  it.each(Object.entries(MARKS))('still fails with a %s', (name, rects) => {
    const { img, box } = draw(words);
    for (const [rx, ry, rw, rh] of rects) {
      for (let y = ry; y < ry + rh; y++) {
        for (let x = rx; x < Math.min(rx + rw, img.width); x++) img.data.set([...NAVY, 255], (y * img.width + x) * 4);
      }
    }
    expect(worstStripContrast(img, ...box).solid.contrast).toBeLessThan(4.5);
  });
});
