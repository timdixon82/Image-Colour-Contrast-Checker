/**
 * Text size is judged in original image pixels, not in the pixels of the
 * resized image that analysis sees (see targetSize in image.js).
 */

import { describe, it, expect } from 'vitest';
import { analyseImage } from './analyse.js';
import { targetSize } from '../render/image.js';

// An originalWidth x 200 image holding three #888888 bars (3.54:1 on white:
// passes large text only) of the given height, as analysis sees it after resize.
function analyseBars(originalWidth, glyphPx) {
  const { width, height, scale } = targetSize(originalWidth, 200);
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const px = (v) => Math.round(v * scale);
  for (const left of [20, 40, 60]) {
    for (let y = px(20); y < px(20 + glyphPx); y++) {
      for (let x = px(left); x < px(left + 8); x++) data.set([136, 136, 136], (y * width + x) * 4);
    }
  }
  const bbox = { x: px(16), y: px(18), w: px(56), h: px(glyphPx + 4) };
  const report = analyseImage({ width, height, data }, [{ text: 'III', score: 1, bbox }], scale);
  return { scale, pair: report.colourPairs[0] };
}

describe('text size is judged in original pixels', () => {
  it('14 px text in a 400 px wide image (doubled) is not large', () => {
    const { scale, pair } = analyseBars(400, 14);
    expect(scale).toBe(2);
    expect(pair).toMatchObject({ required: 4.5, requiredAaa: 7, pass: false });
  });

  it('40 px text in a 4000 px wide image (shrunk to 0.35) is large', () => {
    const { scale, pair } = analyseBars(4000, 40);
    expect(scale).toBe(0.35);
    expect(pair).toMatchObject({ required: 3, requiredAaa: 4.5, pass: true });
  });

  it('the very small text warning uses the original height too', () => {
    const small = /very small/;
    // Box 8 + 4 = 12 px high originally, 24 px after doubling.
    expect(analyseBars(400, 8).pair.cognitive.message).not.toMatch(small);
    // Box 9 px high originally, 18 px after doubling.
    expect(analyseBars(400, 5).pair.cognitive.message).toMatch(small);
    // Box 24 px high originally, 8 px after shrinking.
    expect(analyseBars(4000, 20).pair.cognitive.message).not.toMatch(small);
  });
});
