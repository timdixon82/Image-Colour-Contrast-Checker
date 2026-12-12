/**
 * core/contrast.js: telling large text from normal text (work item 024).
 *
 * __fixtures__/text_sizes.png holds boxes the app's own text detector gave for
 * black text drawn by Chrome in 20 fonts, cut out onto one sheet. For each font
 * it has the box under 24 px with the tallest glyphs and the tallest 23 px box,
 * plus a few large ones. text-size-boxes.json rows are
 * [font, font size, weight, text read, x, y, w, h].
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { glyphHeight, thresholdsFor } from './contrast.js';
import { decodePng } from './__fixtures__/decode-png.js';

const read = (name) => fs.readFileSync(fileURLToPath(new URL(`./__fixtures__/${name}`, import.meta.url)));
const sheet = decodePng(read('text_sizes.png'));
const boxes = JSON.parse(read('text-size-boxes.json'));
const isLarge = (box) => thresholdsFor(glyphHeight(sheet, ...box)).isLarge;

describe('text under 24 px is never large, however tall its box', () => {
  it('covers boxes of 24 px and more, which box height alone got wrong', () => {
    expect(boxes.filter(([, size, , , , , , h]) => size < 24 && h >= 24).length).toBeGreaterThan(20);
  });

  it.each(boxes.filter(([, size]) => size < 24))('%s %i px %i "%s"', (_font, _size, _weight, _text, ...box) => {
    expect(isLarge(box)).toBe(false);
  });
});

describe('clearly large text is large', () => {
  it.each(boxes.filter(([, size]) => size >= 48))('%s %i px %i "%s"', (_font, _size, _weight, _text, ...box) => {
    expect(isLarge(box)).toBe(true);
  });
});

describe('when in doubt, text is normal size', () => {
  // Black shapes on white, each [x, y, w, h].
  const draw = (shapes) => {
    const width = 200, height = 60;
    const data = new Uint8ClampedArray(width * height * 4).fill(255);
    for (const [x0, y0, w, h] of shapes) {
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) data.set([0, 0, 0], (y * width + x) * 4);
      }
    }
    return glyphHeight({ width, height, data }, 0, 0, width, height);
  };
  // A glyph of height h standing on the baseline (row 49), 6 px wide.
  const stand = (x, h) => [x, 50 - h, 6, h];
  const row = (heights) => heights.map((h, i) => stand(10 + i * 20, h));

  it('four glyphs on a baseline are measured by the third tallest', () => {
    expect(draw(row([40, 36, 30, 20]))).toBe(30);
  });

  it('fewer than four standing pieces (an icon, a rule) are not enough', () => {
    expect(draw(row([40, 40, 40]))).toBe(0);
  });

  it('two tall strays (accented capitals, an icon) do not make small glyphs large', () => {
    expect(draw(row([40, 40, 12, 12, 12, 12]))).toBe(12);
  });

  it('brackets and descenders hanging below the baseline are not measured', () => {
    const hanging = [100, 120, 140].map((x) => [x, 25, 6, 30]); // taller than the glyphs, end 5 rows lower
    expect(draw([...row([14, 14, 14, 14]), ...hanging])).toBe(14);
  });

  it('pieces running the full height of the box are cut shapes, not glyphs', () => {
    expect(draw([...row([10, 10, 10, 10]), [100, 0, 6, 60], [120, 0, 6, 60], [140, 0, 6, 60]])).toBe(10);
  });

  it('letters joined by an underline are one wide piece, not glyphs', () => {
    expect(draw([...row([10, 10, 10, 10]), [10, 45, 80, 5]])).toBe(0);
  });

  it('a busy mix of one tall and many small pieces is not text', () => {
    expect(draw(row([30, 30, 30, 4, 4, 4, 4, 4, 4, 4]))).toBe(0);
  });

  it('a blank box measures 0', () => {
    expect(draw([])).toBe(0);
  });
});

describe('the large text height', () => {
  it('is 23 screen pixels of glyph height', () => {
    expect(thresholdsFor(22.9).isLarge).toBe(false);
    expect(thresholdsFor(23).isLarge).toBe(true);
  });
});
