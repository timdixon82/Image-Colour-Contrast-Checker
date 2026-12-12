/**
 * The overall rule for a reduced run: a Fail on any check that is on makes the
 * pair FAIL, and a run never passes a pair while a run check fails.
 */
import { describe, it, expect } from 'vitest';
import { analyseImage, pairFails, CHECK_IDS } from './analyse.js';

const passing = () => ({
  pass: true, passAaa: true, cvdRisk: false,
  cvd: { deuteranopia: { pass: true }, protanopia: { pass: true }, tritanopia: { pass: true } },
  apca: { status: 'PASS' }, vestibular: { status: 'SAFE' }, cognitive: { status: 'PASS' }
});
// How to make each check fail on an otherwise passing pair.
const breakers = {
  'wcag-aa':    (p) => { p.pass = false; },
  'wcag-aaa':   (p) => { p.passAaa = false; },
  apca:         (p) => { p.apca.status = 'FAIL'; },
  cvd:          (p) => { p.cvd.protanopia.pass = false; },
  vestibular:   (p) => { p.vestibular.status = 'HIGH'; },
  cognitive:    (p) => { p.cognitive.status = 'FAIL'; }
};
// Every selection of 1 to 5 checks (a full run keeps its original rule).
const subsets = [];
for (let m = 1; m < (1 << CHECK_IDS.length) - 1; m++) subsets.push(CHECK_IDS.filter((_, i) => m & (1 << i)));

describe('reduced runs: a failing check that is on fails the pair', () => {
  for (const id of CHECK_IDS) {
    it(`${id} failing, in every selection of fewer than six checks`, () => {
      for (const on of subsets) {
        const p = passing();
        breakers[id](p);
        // AAA is a higher level: it decides only when AA is off.
        const expected = on.includes(id) && !(id === 'wcag-aaa' && on.includes('wcag-aa'));
        expect(pairFails(p, on), `${id} in [${on}]`).toBe(expected);
      }
    });
  }
  it('a pair that fails nothing passes every selection', () => {
    for (const on of subsets) expect(pairFails(passing(), on)).toBe(false);
  });
});

describe('real image: grey bars at 3.54:1 fail colour vision with AA off', () => {
  const width = 120, height = 60;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const left of [20, 40, 60]) {
    for (let y = 20; y < 34; y++) for (let x = left; x < left + 8; x++) data.set([136, 136, 136], (y * width + x) * 4);
  }
  const ocr = [{ text: 'III', score: 1, bbox: { x: 16, y: 18, w: 56, h: 18 } }];
  it('colour vision only, and with APCA, vestibular, or both', () => {
    for (const on of [['cvd'], ['apca', 'cvd'], ['cvd', 'vestibular'], ['apca', 'cvd', 'vestibular']]) {
      const r = analyseImage({ width, height, data }, ocr, 1, on);
      expect(r.colourPairs[0].overall, `[${on}]`).toBe('FAIL');
      expect(r.verdict, `[${on}]`).toBe('FAIL');
    }
  });
});
