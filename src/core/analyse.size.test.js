/**
 * A text size set by hand changes only the thresholds of one pair, and the
 * report says so (see setPairSize in analyse.js).
 */

import { describe, it, expect } from 'vitest';
import { analyseImage, setPairSize, sizeKey } from './analyse.js';
import { sizeLine } from '../export/strings.js';
import { pairChecks } from '../export/checks.js';

// Three #888888 bars (3.54:1 on white: passes large text AA only), 14 px high,
// so they are detected as small text.
function smallGreyReport() {
  const width = 120, height = 60;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const left of [20, 40, 60]) {
    for (let y = 20; y < 34; y++) {
      for (let x = left; x < left + 8; x++) data.set([136, 136, 136], (y * width + x) * 4);
    }
  }
  const bbox = { x: 16, y: 18, w: 56, h: 18 };
  return analyseImage({ width, height, data }, [{ text: 'III', score: 1, bbox }], 1);
}

describe('text size set by hand', () => {
  it('leaves a pair on the detected size by default', () => {
    const pair = smallGreyReport().colourPairs[0];
    expect(pair).toMatchObject({
      sizeChoice: 'detected', detectedLarge: false, required: 4.5, requiredAaa: 7,
      pass: false, sizeFlipAa: false, sizeFlipAaa: false
    });
    expect(sizeLine(pair)).toBe('Text size: detected from the image (small)');
  });

  it('large text lowers the thresholds, flips AA to a pass and labels it', () => {
    const report = smallGreyReport();
    const pair = report.colourPairs[0];
    const before = pair.contrast;
    setPairSize(report, pair, 'large', 1);
    expect(pair).toMatchObject({ required: 3, requiredAaa: 4.5, pass: true, passAaa: false, sizeFlipAa: true, sizeFlipAaa: false });
    expect(pair.contrast).toBe(before);
    expect(report).toMatchObject({ verdict: 'PASS', flag: false });
    expect(sizeLine(pair)).toBe('Text size set by you: large (detected: small)');
    const [aa, aaa] = pairChecks(pair);
    expect(aa.detail).toMatch(/depends on the text size you set/);
    expect(aaa.detail).not.toMatch(/depends on/);
  });

  it('small text raises the thresholds of a pair detected as large, and back to detected restores it', () => {
    const report = smallGreyReport();
    const pair = report.colourPairs[0];
    setPairSize(report, pair, 'large', 1);
    expect(pair.detectedLarge).toBe(false);
    setPairSize(report, pair, 'small', 1);
    expect(pair).toMatchObject({ required: 4.5, pass: false, sizeFlipAa: false });
    expect(report).toMatchObject({ verdict: 'FAIL', flag: true });
    setPairSize(report, pair, 'detected', 1);
    expect(smallGreyReport().colourPairs[0]).toEqual(pair);
  });

  it('a detected-large pair set to small gets the stricter thresholds', () => {
    const report = smallGreyReport();
    const pair = report.colourPairs[0];
    // Pretend the detector judged it large, as the rule would for bigger text.
    Object.assign(pair, { detectedLarge: true, required: 3, requiredAaa: 4.5, pass: true });
    setPairSize(report, pair, 'small', 1);
    expect(pair).toMatchObject({ required: 4.5, requiredAaa: 7, pass: false, sizeFlipAa: false });
    expect(sizeLine(pair)).toBe('Text size set by you: small (detected: large)');
  });

  it('never changes the cognitive, colour vision, APCA or vestibular verdicts', () => {
    const report = smallGreyReport();
    const pair = report.colourPairs[0];
    const kept = () => structuredClone({
      cognitive: pair.cognitive, cvd: pair.cvd, cvdRisk: pair.cvdRisk,
      apca: pair.apca, vestibular: pair.vestibular
    });
    const before = kept();
    const beforeChecks = pairChecks(pair).filter((c) => c.group === 'advanced').map((c) => [c.id, c.status, c.detail]);
    setPairSize(report, pair, 'large', 1);
    expect(pair.pass).toBe(true); // WCAG did flip
    expect(kept()).toEqual(before);
    expect(pairChecks(pair).filter((c) => c.group === 'advanced').map((c) => [c.id, c.status, c.detail])).toEqual(beforeChecks);
    setPairSize(report, pair, 'small', 1);
    expect(kept()).toEqual(before);
  });

  it('a pair detected as large keeps its looser advanced verdicts when set to small', () => {
    const report = smallGreyReport();
    const pair = report.colourPairs[0];
    Object.assign(pair, { detectedLarge: true });
    setPairSize(report, pair, 'detected', 1);
    const before = structuredClone({ cognitive: pair.cognitive, cvd: pair.cvd, cvdRisk: pair.cvdRisk });
    setPairSize(report, pair, 'small', 1);
    expect(pair.pass).toBe(false);
    expect({ cognitive: pair.cognitive, cvd: pair.cvd, cvdRisk: pair.cvdRisk }).toEqual(before);
  });

  it('sizeKey separates a pair by its detected size', () => {
    const p = smallGreyReport().colourPairs[0];
    expect(sizeKey(p)).not.toBe(sizeKey({ ...p, detectedLarge: true }));
  });
});
