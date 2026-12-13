/**
 * A sentence or group line that says pass carries the screen's text size
 * warnings when the pass rests on a size.
 */

import { describe, it, expect } from 'vitest';
import { analyseImage, setPairSize } from '../core/analyse.js';
import { wcagLine, advancedLine } from './checks.js';
import { buildMarkdown } from './markdown.js';
import { DEPENDS_ON_SIZE, REPORT_SIZE_NOTE, sizeChanged } from './strings.js';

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
  it('warns when the pass depends on the size set by hand, in the line and the report', () => {
    const r = setLarge();
    expect(wcagLine(r)).not.toContain('all pass'); // AAA still fails
    expect(markdown(r)).toContain(`<br>${DEPENDS_ON_SIZE}`);
    const reduced = setLarge(['wcag-aa']);
    expect(wcagLine(reduced)).toContain(`all pass WCAG AA only. ${DEPENDS_ON_SIZE}`);
    expect(sizeChanged(reduced.colourPairs[0], wcagLine(reduced), true).split(DEPENDS_ON_SIZE)).toHaveLength(2);
  });
  it('a report says sizes are detected when a pass rests on detected large text', () => {
    const r = report(136, 40);
    expect(r.colourPairs[0].detectedLarge).toBe(true);
    expect(r.flag).toBe(false);
    expect(markdown(r)).toContain(REPORT_SIZE_NOTE);
  });
  it('adds nothing when no pass rests on the size', () => {
    for (const r of [report(0), report(0, 40)]) {
      expect(`${wcagLine(r)} ${advancedLine(r)}`).not.toMatch(/text size|Text size/);
    }
  });
});
