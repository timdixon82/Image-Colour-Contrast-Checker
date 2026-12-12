/**
 * Results screen rules: row order, the row mark, and the "depends on your text
 * size" warning. A wrong answer here would read as a pass that is not one.
 */

import { describe, it, expect } from 'vitest';
import { analyseImage, setPairSize } from '../core/analyse.js';
import { rowTone, pairOrder, dependsOnSize } from './checks.js';

// Grey bars on white. 0: passes; 114: AA only; 136: fails AA at small, passes at large.
function report(grey, checks) {
  const width = 120, height = 60;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const left of [20, 40, 60]) {
    for (let y = 20; y < 34; y++) for (let x = left; x < left + 8; x++) data.set([grey, grey, grey], (y * width + x) * 4);
  }
  return analyseImage({ width, height, data }, [{ text: 'III', score: 1, bbox: { x: 16, y: 18, w: 56, h: 18 } }], 1, checks);
}
const pair = (grey, checks) => report(grey, checks).colourPairs[0];

describe('row mark', () => {
  it('is never pass when a run check is short of a pass', () => {
    const aaaOnlyFail = pair(114);
    expect(aaaOnlyFail.passAaa).toBe(false);
    expect(rowTone(aaaOnlyFail)).toBe('warn');
    expect(rowTone(pair(136))).toBe('fail');
    expect(rowTone(pair(0, ['wcag-aa', 'wcag-aaa']), ['wcag-aa', 'wcag-aaa'])).toBe('pass');
  });
});

describe('row order', () => {
  it('lists AA failures, then other shortfalls, then passes', () => {
    const checks = ['wcag-aa', 'wcag-aaa'];
    const colourPairs = [pair(0, checks), pair(114, checks), pair(136, checks)];
    expect(pairOrder({ checks, colourPairs })).toEqual([colourPairs[2], colourPairs[1], colourPairs[0]]);
  });
});

describe('depends on your text size', () => {
  it('marks a pass that only the chosen size gives, for the pair and the image', () => {
    const r = report(136);
    const [p] = r.colourPairs;
    expect(dependsOnSize([p], 'wcag-aa')).toBe(false);
    setPairSize(r, p, 'large');
    expect(p.pass).toBe(true);
    expect(dependsOnSize([p], 'wcag-aa')).toBe(true);
    expect(dependsOnSize(r.colourPairs, 'wcag-aa')).toBe(true);
    // Still a fail at AAA: nothing to depend on.
    expect(dependsOnSize([p], 'wcag-aaa')).toBe(false);
    // Another pair fails AA, so the image does not pass and carries no warning.
    expect(dependsOnSize([p, pair(204)], 'wcag-aa')).toBe(false);
  });
  it('says nothing for a level that was not run', () => {
    const r = report(136, ['wcag-aaa']);
    setPairSize(r, r.colourPairs[0], 'large');
    expect(dependsOnSize(r.colourPairs, 'wcag-aa', r.checks)).toBe(false);
  });
});
