/**
 * core/contrast.js: the ink colour of anti-aliased text (work item 023).
 *
 * __fixtures__/arial_sizes.png is black Arial on white, rendered by macOS with
 * greyscale anti-aliasing: one line each at 12, 14, 16, 24, 32 and 48 px. Its
 * grey levels are used as per-pixel coverage, so each line can be repainted in
 * any ink on any background and the true contrast is known exactly.
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { regionContrast, worstStripContrast, luminance, wcagContrast, hexToRgb } from './contrast.js';
import { decodePng } from './__fixtures__/decode-png.js';

const sheet = decodePng(fs.readFileSync(fileURLToPath(new URL('./__fixtures__/arial_sizes.png', import.meta.url))));

// [x, y, w, h] of each line, by font size.
const LINES = {
  12: [8, 8, 95, 14], 14: [8, 30, 111, 16], 16: [8, 54, 127, 18],
  24: [8, 80, 190, 27], 32: [8, 115, 253, 36], 48: [8, 159, 379, 54]
};

function paint(ink, bg) {
  const data = new Uint8ClampedArray(sheet.data.length);
  for (let i = 0; i < data.length; i += 4) {
    const cover = 1 - sheet.data[i] / 255;
    for (let c = 0; c < 3; c++) data[i + c] = Math.round(bg[c] + (ink[c] - bg[c]) * cover);
    data[i + 3] = 255;
  }
  return { width: sheet.width, height: sheet.height, data };
}

// Ink and background, chosen on both sides of the 3, 4.5 and 7 thresholds.
const PAIRS = [
  ['#000000', '#FFFFFF'], // 21
  ['#595959', '#FFFFFF'], // 7.00, just passes 7
  ['#5A5A5A', '#FFFFFF'], // 6.90, just fails 7
  ['#767676', '#FFFFFF'], // 4.54, just passes 4.5
  ['#777777', '#FFFFFF'], // 4.48, just fails 4.5
  ['#949494', '#FFFFFF'], // 3.03
  ['#959595', '#FFFFFF'], // 2.995, just fails 3
  ['#999999', '#FFFFFF'], // 2.85
  ['#FFFFFF', '#000000'], // 21
  ['#A0A0A0', '#121212'], // just above 7
  ['#9E9E9E', '#121212'], // just below 7
  ['#7D7D7D', '#121212'], // just above 4.5
  ['#7B7B7B', '#121212'], // just below 4.5
  ['#747474', '#000000'], // 4.49
  ['#626262', '#121212']  // 3.07
];

const lum = (hex) => luminance(...hexToRgb(hex));
const MEASURES = { regionContrast, worstStripContrast };

describe.each(Object.entries(MEASURES))('%s: anti-aliased Arial of known colour', (_, measure) => {
  describe.each(PAIRS)('%s on %s', (ink, bg) => {
    const truth = wcagContrast(lum(ink), lum(bg));
    const img = paint(hexToRgb(ink), hexToRgb(bg));

    it.each(Object.entries(LINES))('%s px never passes a threshold the true colour fails', (_size, box) => {
      const { contrast } = measure(img, ...box);
      expect(contrast).toBeLessThanOrEqual(truth + 0.05);
      for (const threshold of [3, 4.5, 7]) {
        if (truth < threshold) expect(contrast).toBeLessThan(threshold);
      }
    });

    // Below 24 px few pixels are fully covered, so the reading stays low.
    it.each([24, 32, 48])('%i px reads close to the true colour', (size) => {
      const r = measure(img, ...LINES[size]);
      // 0.88, not tighter: the background is still a mean that includes faint
      // edge pixels, which moves the ratio most on pure black (18.6 for 21).
      expect(r.contrast).toBeGreaterThanOrEqual(truth * 0.88);
      hexToRgb(r.fgHex).forEach((v, i) => expect(Math.abs(v - hexToRgb(ink)[i])).toBeLessThanOrEqual(8));
    });
  });
});
