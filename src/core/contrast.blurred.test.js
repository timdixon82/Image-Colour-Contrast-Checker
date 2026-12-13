/**
 * Blurred or JPEG text: thin strokes with no solid colour, so the mean of the
 * ink reads black labels as mid tones (0.19.15). Drawn here with uneven,
 * seeded pixel coverage and noise, so the true colour is known.
 */

import { describe, it, expect } from 'vitest';
import { worstStripContrast } from './contrast.js';

const PINK = [220, 154, 154];
const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

/**
 * A line of strokes 6 px apart. Each stroke is a part-covered pixel, a centre
 * that is at most nearly covered, and another part-covered pixel. `marks` are
 * flat pixels drawn on top, as [x, y, colour].
 */
function draw(bg, inks, { noise = 5, marks = [] } = {}) {
  let seed = 3;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const width = 20 + inks.length * 6, height = 34;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const x = i % width, y = Math.floor(i / width);
    const stroke = Math.floor((x - 10) / 6), at = (x - 10) % 6;
    const inked = x >= 10 && stroke < inks.length && at < 3 && y >= 10 && y < 24;
    const share = !inked ? 0 : at === 1 ? 0.6 + random() * 0.4 : 0.1 + random() * 0.45;
    const shift = (random() * 2 - 1) * noise;
    data.set([...bg.map((b, c) => b + (inked ? (inks[stroke][c] - b) * share : 0) + shift), 255], i * 4);
  }
  for (const [x, y, colour] of marks) data.set(colour, (y * width + x) * 4);
  return { img: { data, width, height }, box: [8, 8, width - 16, 18] };
}

const read = (bg, inks, noise, marks) => {
  const { img, box } = draw(bg, inks, { noise, marks });
  return worstStripContrast(img, ...box).solid;
};
const line = (ink, strokes = 24) => Array(strokes).fill(ink);

describe('blurred dark text is read from its stroke centres', () => {
  it.each([['white', WHITE], ['pink', PINK]])('black on %s passes AA', (_, bg) => {
    expect(read(bg, line(BLACK)).contrast).toBeGreaterThanOrEqual(4.5);
  });

  it('white on a dark background passes AA', () => {
    expect(read([20, 30, 60], line(WHITE)).contrast).toBeGreaterThanOrEqual(4.5);
  });

  // The rounded corner of the card the label sits in, crossing the top of the box.
  it('black text with the edge of a neighbouring shape inside the box passes AA', () => {
    const corner = Array.from({ length: 4 }, (_, row) =>
      Array.from({ length: 16 }, (_, x) => [8 + x, 2 + row, [90 + ((x + row * 5) % 8) * 14, 120, 60]])).flat();
    const { img, box: [x, , w] } = draw([249, 215, 97], line(BLACK), { marks: corner });
    expect(worstStripContrast(img, x, 4, w, 22).solid.contrast).toBeGreaterThanOrEqual(4.5);
  });
});

describe('blurred text that is grey or has a pale part still fails', () => {
  const grey = (v) => [v, v, v];

  it.each([0x77, 0x88, 0x99, 0xBB])('grey %i on white', (v) => {
    for (const noise of [0, 5, 12, 20]) {
      expect(read(WHITE, line(grey(v)), noise).contrast).toBeLessThan(4.5);
    }
  });

  it.each([0x77, 0x99, 0xBB, 0xDD])('a grey %i word beside black words', (v) => {
    const inks = [...line(BLACK, 8), ...line(grey(v), 8), ...line(BLACK, 8)];
    expect(read(WHITE, inks).contrast).toBeLessThan(4.5);
  });

  // Too close to the background to count as ink for the stroke centres.
  it.each([[0xDD, 1], [0xD8, 1], [0xDD, 2], [0xD8, 2]])('a very pale %i letter of %i strokes among black ones', (v, n) => {
    const inks = [...line(BLACK, 10), ...line(grey(v), n), ...line(BLACK, 10)];
    expect(read(WHITE, inks).contrast).toBeLessThan(4.5);
  });

  it.each([0xDD, 0xD8])('very pale %i strokes mixed into black words', (v) => {
    const mixed = Array.from({ length: 6 }, () => [grey(v), BLACK]).flat();
    expect(read(WHITE, [...line(BLACK, 6), ...mixed, ...line(BLACK, 6)]).contrast).toBeLessThan(4.5);
  });

  it('one grey letter among black ones', () => {
    const inks = [...line(BLACK, 10), ...line(grey(0x99), 2), ...line(BLACK, 10)];
    expect(read(WHITE, inks).contrast).toBeLessThan(4.5);
  });
});
