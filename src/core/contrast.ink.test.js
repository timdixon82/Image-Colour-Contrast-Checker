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
import { analyseImage } from './analyse.js';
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
// The displayed reading.
const MEASURES = {
  regionContrast: (...args) => regionContrast(...args).shown,
  worstStripContrast: (...args) => worstStripContrast(...args).shown
};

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

  });

  // Only ink that clearly fails or clearly passes is read accurately (see
  // sameVerdict). Below 24 px few pixels are fully covered, so it stays low.
  describe.each([
    ['#000000', '#FFFFFF'], ['#FFFFFF', '#000000'], ['#999999', '#FFFFFF']
  ])('%s on %s', (ink, bg) => {
    it.each([24, 32, 48])('%i px reads close to the true colour', (size) => {
      const r = measure(paint(hexToRgb(ink), hexToRgb(bg)), ...LINES[size]);
      // 0.88, not tighter: the background is still a mean that includes faint
      // edge pixels, which moves the ratio most on pure black (18.6 for 21).
      expect(r.contrast).toBeGreaterThanOrEqual(wcagContrast(lum(ink), lum(bg)) * 0.88);
      hexToRgb(r.fgHex).forEach((v, i) => expect(Math.abs(v - hexToRgb(ink)[i])).toBeLessThanOrEqual(8));
    });
  });
});

// Chrome screenshots of Arial (800 x 300) with the boxes the app's detector gave
// for them. The boxes of 16 and 20 px text are 21 and 24 px high.
const analyse = (name, lines) => analyseImage(
  decodePng(fs.readFileSync(fileURLToPath(new URL(`./__fixtures__/screen_${name}.png`, import.meta.url)))),
  lines.map(([text, x, y, w, h]) => ({ text, score: 1, bbox: { x, y, w, h } }))
).colourPairs;
const pairWith = (pairs, text) => pairs.find((p) => p.examples.includes(text));

describe('real screenshots: small text is not turned into a pass', () => {
  it('#8a8a8a 20 px on #121212 (true 5.4) still fails AAA in its 24 px box', () => {
    const pairs = analyse('dark', [
      ['White text on dark', 31, 37, 322, 37],
      ['Muted caption on dark', 29, 112, 200, 24]
    ]);
    expect(pairWith(pairs, 'Muted caption on dark').passAaa).toBe(false);
  });

  it('#777777 16 px on white (true 4.48) still fails AA beside passing 24 px text', () => {
    const pairs = analyse('thresholds', [
      ['Just passes the standard level', 30, 35, 322, 24],
      ['Just passes the enhanced level', 30, 97, 335, 24],
      ['Small print that just fails', 30, 155, 169, 21]
    ]);
    const small = pairWith(pairs, 'Small print that just fails');
    expect(small.pass).toBe(false);
    expect(small.examples).toEqual(['Small print that just fails']);
  });

  it('reads 48 px black and 32 px #999999 accurately', () => {
    const pairs = analyse('headings', [
      ['Black heading text', 33, 38, 390, 49],
      ['Pale grey sample words', 31, 124, 340, 37]
    ]);
    expect(pairWith(pairs, 'Black heading text').contrast).toBeGreaterThan(20); // true 21
    const pale = pairWith(pairs, 'Pale grey sample words');
    expect(pale.contrast).toBeGreaterThan(2.75); // true 2.85
    expect(pale.contrast).toBeLessThan(3);
  });
});

// Ink with a failing part that a "darkest pixels" reading hides. Each is 3 px
// strokes every 8 px on white; `ink(x, y)` gives the grey of a stroke pixel.
// The numbers are what the code before work item 023 read, from
// regionContrast and worstStripContrast. Reading any higher could turn one of
// its fails into a pass.
function strokes(ink, { shadow = null, noise = 0 } = {}) {
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const width = 200, height = 28;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inRows = y >= 4 && y < 24;
      let v = 255 - noise;
      if (inRows && x % 8 < 3) v = ink(x, y);
      else if (inRows && x % 8 === 3 && shadow !== null) v = shadow;
      if (noise) v += Math.round((random() * 2 - 1) * noise);
      data.set([v, v, v, 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

const RISKS = [
  ['pale text with a 1 px dark shadow (true 2.85)', strokes(() => 0x99, { shadow: 0x33 }), [3.95, 3.69]],
  ['black and pale strokes in one strip (pale is 2.32)', strokes((x) => (Math.floor(x / 8) % 2 ? 0 : 0xAA)), [7.11, 5.41]],
  ['vertical gradient, black to pale (pale end 2.32)', strokes((x, y) => Math.round(0xAA * (y - 4) / 19)), [7.46, 7.46]],
  ['noisy #777777 (true 4.48)', strokes(() => 0x77, { noise: 8 }), [4.18, 4.09]]
];

describe.each(RISKS)('failing ink is not read as stronger: %s', (_, img, before) => {
  it.each(Object.entries(MEASURES).map(([name, measure], i) => [name, measure, before[i]]))('%s', (_name, measure, was) => {
    expect(measure(img, 0, 2, 200, 24).contrast).toBeLessThanOrEqual(was + 0.01);
  });
});

// The solid ink reading is for display only. These rows are what `main`, which
// has no such reading, gives for the same input: one row per colour pair, as
// words | AA | AAA | overall | APCA | vestibular | cognitive | colour vision.
const summary = (pairs) => pairs.map((p) => [
  p.examples.join(', '), p.pass, p.passAaa, p.overall, p.apca.status,
  p.vestibular.status, p.cognitive.status,
  Object.values(p.cvd).map((v) => (v.pass ? 'y' : 'n')).join('')
].join(' | ')).sort();

// 4 px strokes with half-covered edges on white.
function softStrokes(ink) {
  const width = 120, height = 24;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const m = x % 10;
      const cover = y < 4 || y >= 20 ? 0 : m === 2 || m === 6 ? 0.5 : m > 2 && m < 6 ? 1 : 0;
      data.set([...ink.map((v) => Math.round(255 + (v - 255) * cover)), 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

describe('pairs and verdicts are the same as on main', () => {
  it.each([
    ['#000000', 'Hello | true | true | PASS | PASS | SAFE | PASS | yyy'],
    ['#00005A', 'Hello | true | true | PASS | PASS | SAFE | PASS | yyy'],
    ['#780000', 'Hello | true | true | PASS | PASS | SAFE | PASS | yyy'],
    ['#999999', 'Hello | false | false | FAIL | FAIL | SAFE | FAIL | nnn']
  ])('%s is displayed as itself, judged as on main', (ink, row) => {
    const [pair] = analyseImage(softStrokes(hexToRgb(ink)), [{ text: 'Hello', score: 1, bbox: { x: 0, y: 0, w: 120, h: 24 } }]).colourPairs;
    expect(pair.fgHex).toBe(ink);
    expect(summary([pair])).toEqual([row]);
  });

  it.each([
    ['dark', [['White text on dark', 31, 37, 322, 37], ['Muted caption on dark', 29, 112, 200, 24]], [
      'Muted caption on dark | true | false | FAIL | FAIL | SAFE | PASS | yyy',
      'White text on dark | true | true | PASS | PASS | SAFE | PASS | yyy'
    ]],
    ['thresholds', [['Just passes the standard level', 30, 35, 322, 24], ['Just passes the enhanced level', 30, 97, 335, 24], ['Small print that just fails', 30, 155, 169, 21]], [
      'Just passes the enhanced level | true | false | PASS | PASS | SAFE | PASS | yyy',
      'Just passes the standard level | true | false | WARN | WARN | SAFE | PASS | yyy',
      'Small print that just fails | false | false | FAIL | WARN | SAFE | FAIL | nnn'
    ]],
    ['headings', [['Black heading text', 33, 38, 390, 49], ['Pale grey sample words', 31, 124, 340, 37]], [
      'Black heading text | true | true | PASS | PASS | SAFE | PASS | yyy',
      'Pale grey sample words | false | false | FAIL | WARN | SAFE | FAIL | nnn'
    ]]
  ])('%s screenshot: same pair count and results', (name, lines, rows) => {
    expect(summary(analyse(name, lines))).toEqual(rows);
  });
});
