/**
 * A text size set by hand recalculates every size-dependent result of one pair, and the
 * report says so (see setPairSize in analyse.js).
 */

import { describe, it, expect } from 'vitest';
import { analyseImage, setPairSize, sizeKey } from './analyse.js';
import { sizeStatus, effectiveLarge, sizeFlippedNote } from '../export/strings.js';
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
    expect(effectiveLarge(pair)).toBe(false);
  });

  it('large text lowers the thresholds, flips AA to a pass and labels it', () => {
    const report = smallGreyReport();
    const pair = report.colourPairs[0];
    const before = pair.contrast;
    setPairSize(report, pair, 'large', 1);
    expect(pair).toMatchObject({ required: 3, requiredAaa: 4.5, pass: true, passAaa: false, sizeFlipAa: true, sizeFlipAaa: false });
    expect(pair.contrast).toBe(before);
    expect(report).toMatchObject({ verdict: 'PASS', flag: false });
    expect(effectiveLarge(pair)).toBe(true);
    expect(sizeStatus(pair)).toBe('Manual override (detected: small)');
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
    expect(effectiveLarge(pair)).toBe(false);
    expect(sizeStatus(pair)).toBe('Manual override (detected: large)');
  });

  const verdicts = (p) => structuredClone({
    pass: p.pass, passAaa: p.passAaa, required: p.required, requiredAaa: p.requiredAaa,
    cognitive: p.cognitive, cvd: p.cvd, cvdRisk: p.cvdRisk, apca: p.apca, vestibular: p.vestibular,
    overall: p.overall,
    checks: pairChecks(p).map((c) => [c.id, c.status])
  });

  it('recalculates every result as if the detector had returned that size', () => {
    const report = smallGreyReport();
    const pair = report.colourPairs[0];
    expect(pair.cognitive.status).toBe('FAIL');
    setPairSize(report, pair, 'large', 1);
    // An equivalent pair the detector itself calls large.
    const twin = smallGreyReport();
    Object.assign(twin.colourPairs[0], { detectedLarge: true });
    setPairSize(twin, twin.colourPairs[0], 'detected', 1);
    expect(verdicts(pair)).toEqual(verdicts(twin.colourPairs[0]));
    expect(pair.cognitive.status).not.toBe('FAIL');
    expect(pair.cvd.deuteranopia.pass).toBe(true);
  });

  it('a pair detected as large set to small matches a pair detected as small', () => {
    const report = smallGreyReport();
    const pair = report.colourPairs[0];
    Object.assign(pair, { detectedLarge: true });
    setPairSize(report, pair, 'small', 1);
    expect(verdicts(pair)).toEqual(verdicts(smallGreyReport().colourPairs[0]));
  });

  it('labels each row that passes only because of the choice, with its level', () => {
    const report = smallGreyReport();
    const pair = report.colourPairs[0];
    setPairSize(report, pair, 'large', 1);
    expect(pair).toMatchObject({ sizeFlipAa: true, sizeFlipAaa: false, sizeFlipCvd: true, sizeFlipCognitive: true });
    const by = Object.fromEntries(pairChecks(pair).map((c) => [c.id, c.detail]));
    const aa = sizeFlippedNote('AA');
    expect(by['wcag-aa']).toContain(aa);
    expect(by['wcag-aaa']).not.toMatch(/depends on/);
    expect(by.cvd).toContain(aa);
    expect(by.cognitive).toContain(aa);
    expect(by.apca).not.toMatch(/depends on/);
    expect(by.vestibular).not.toMatch(/depends on/);
    expect(sizeFlippedNote('AAA')).toMatch(/AAA pass depends/);
  });

  it('puts no label on a stricter choice (pass to fail)', () => {
    const report = smallGreyReport();
    const pair = report.colourPairs[0];
    Object.assign(pair, { detectedLarge: true });
    setPairSize(report, pair, 'small', 1);
    expect(pair).toMatchObject({ sizeFlipAa: false, sizeFlipAaa: false, sizeFlipCvd: false, sizeFlipCognitive: false });
    expect(pairChecks(pair).some((c) => /depends on/.test(c.detail))).toBe(false);
  });

  it('choosing the detected size again clears the override', () => {
    const report = smallGreyReport();
    const pair = report.colourPairs[0];
    const fresh = verdicts(pair);
    setPairSize(report, pair, 'large', 1);
    expect(pair.sizeChoice).toBe('large');
    expect(sizeStatus(pair)).toBe('Manual override (detected: small)');
    setPairSize(report, pair, 'small', 1);
    expect(pair.sizeChoice).toBe('detected');
    expect(sizeStatus(pair)).toBe('Detected from the image');
    expect(verdicts(pair)).toEqual(fresh);
    expect(pair).toMatchObject({ sizeFlipAa: false, sizeFlipCvd: false, sizeFlipCognitive: false });
  });

  it('sizeKey separates a pair by its detected size', () => {
    const p = smallGreyReport().colourPairs[0];
    expect(sizeKey(p)).not.toBe(sizeKey({ ...p, detectedLarge: true }));
  });
});
