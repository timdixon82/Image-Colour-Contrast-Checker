import { describe, it, expect } from 'vitest';
import { uprightRegion } from './upright.js';
import { analyseImage } from './analyse.js';

/** A white image with `rects` of black, given as [x, y, w, h]. */
function draw(width, height, rects) {
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const [x, y, w, h] of rects) {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) data.set([0, 0, 0, 255], (yy * width + xx) * 4);
    }
  }
  return { width, height, data };
}

describe('uprightRegion', () => {
  it('turns a tall box clockwise, with a 2 px margin', () => {
    // A mark at the bottom left of the box ends up at its top left.
    const [turned, box] = uprightRegion(draw(30, 60, [[10, 48, 2, 2]]), { x: 10, y: 10, w: 8, h: 40 });
    expect([turned.width, turned.height]).toEqual([44, 12]);
    expect(box).toEqual({ x: 2, y: 2, w: 40, h: 8 });
    expect(turned.data[(2 * turned.width + 2) * 4]).toBe(0);
    expect(turned.data[(2 * turned.width + 10) * 4]).toBe(255);
  });

  it('stays inside the image at its edge', () => {
    const [turned, box] = uprightRegion(draw(8, 40, []), { x: 0, y: 0, w: 8, h: 40 });
    expect([turned.width, turned.height, box]).toEqual([40, 8, { x: 0, y: 0, w: 40, h: 8 }]);
  });
});

describe('a line of text running up the image', () => {
  // Strokes lie across a vertical line, so a level reading sees only bars.
  const rects = Array.from({ length: 12 }, (_, i) => [12, 14 + i * 7, 10, 2]);
  const report = (text) => analyseImage(draw(40, 110, rects), [{ text, score: 1, bbox: { x: 10, y: 10, w: 14, h: 90 } }]);

  it('is measured turned on its side and keeps its place', () => {
    const [pair] = report('Capability').colourPairs;
    expect(pair).toMatchObject({ fgHex: '#000000', bgHex: '#FFFFFF', contrast: 21, required: 4.5 });
    expect(pair.bboxes[0]).toEqual({ x: 10, y: 10, w: 14, h: 90 });
  });
});
