/**
 * A sentence or group line that says pass carries the screen's text size
 * warnings when the pass rests on a size; the row crop keeps long lines legible.
 */

import { describe, it, expect } from 'vitest';
import { analyseImage, setPairSize } from '../core/analyse.js';
import { resultDetail, wcagLine, advancedLine } from './checks.js';
import { buildMarkdown } from './markdown.js';
import { DEPENDS_ON_SIZE, SIZE_DETECTED, sizeChanged } from './strings.js';
import { lineStart } from '../render/canvas.js';

// Grey bars on white: 136 is 3.5:1, a pass only as large text. 0 passes all.
function report(grey, height = 14, checks) {
  const width = 120, rows = height + 46;
  const data = new Uint8ClampedArray(width * rows * 4).fill(255);
  for (const left of [20, 40, 60]) {
    for (let y = 20; y < 20 + height; y++) for (let x = left; x < left + 8; x++) data.set([grey, grey, grey], (y * width + x) * 4);
  }
  return analyseImage({ width, height: rows, data }, [{ text: 'III', score: 1, bbox: { x: 16, y: 18, w: 56, h: height + 4 } }], 1, checks);
}
const setLarge = (checks) => {
  const r = report(136, 14, checks);
  setPairSize(r, r.colourPairs[0], 'large', 1);
  return r;
};
const markdown = (r) => buildMarkdown([{ filename: 'a.png', screenshotScale: 1, pairAssets: [], report: r }], 'now');

describe('pass claims and text size', () => {
  it('warns when the pass depends on the size set by hand, in the sentence and the line', () => {
    const r = setLarge();
    expect(resultDetail(r)).toMatch(/^The 1 colour combination passes WCAG 2\.2 AA .*\. Depends on your text size\.$/);
    expect(wcagLine(r)).not.toContain('all pass'); // AAA still fails
    expect(markdown(r)).toContain(resultDetail(r));
    const reduced = setLarge(['wcag-aa']);
    expect(resultDetail(reduced)).toContain(`1 colour combination checked. Passes: WCAG AA only. ${DEPENDS_ON_SIZE}.`);
    expect(wcagLine(reduced)).toContain(`all pass WCAG AA only. ${DEPENDS_ON_SIZE}`);
    expect(markdown(reduced)).toContain(wcagLine(reduced));
    expect(sizeChanged(reduced.colourPairs[0], wcagLine(reduced), true).split(DEPENDS_ON_SIZE)).toHaveLength(2);
  });
  it('says the size was detected when the pass rests on detected large text', () => {
    const r = report(136, 40);
    expect(r.colourPairs[0].detectedLarge).toBe(true);
    expect(r.flag).toBe(false);
    expect(resultDetail(r)).toContain(SIZE_DETECTED);
    expect(resultDetail(r)).not.toContain(DEPENDS_ON_SIZE);
    expect(markdown(r)).toContain(resultDetail(r));
  });
  it('adds nothing when no pass rests on the size', () => {
    for (const r of [report(0), report(0, 40)]) {
      expect(`${resultDetail(r)} ${wcagLine(r)} ${advancedLine(r)}`).not.toMatch(/text size|Text size/);
    }
  });
});

describe('lineStart', () => {
  it('keeps the start of a long line and leaves a short one alone', () => {
    expect(lineStart({ x: 5, y: 1, w: 900, h: 30 })).toEqual({ x: 5, y: 1, w: 120, h: 30 });
    expect(lineStart({ x: 5, y: 1, w: 60, h: 30 }).w).toBe(60);
  });
});
