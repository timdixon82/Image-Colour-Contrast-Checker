/**
 * core/split-boxes.js: split an OCR box at a clearly wide ink-free gap
 * (work item 026). Synthetic lines are built from solid glyph blocks so the
 * gaps are exact; the real-box block at the end uses the fixtures.
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { splitWordsAtGaps, interiorGaps, lineStartWidth, lineSlices, MIN_GAP_HEIGHTS } from './split-boxes.js';
import { analyseImage } from './analyse.js';
import { worstStripContrast } from './contrast.js';
import { decodePng } from './__fixtures__/decode-png.js';
import { scaleImageCorner, scaleImageExact, cropTopLeft, fitLikeApp } from './__fixtures__/box-sweep.js';

const H = 20; // text height in the synthetic lines

function canvas(w, h, bg) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([...bg, 255], i * 4);
  return { data, width: w, height: h };
}
function rect(img, x, y, w, h, rgb) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) img.data.set([...rgb, 255], (yy * img.width + xx) * 4);
}
/** A "word": glyph blocks 3 px wide with 2 px between, 3 px short of the box top and bottom (like real glyphs). */
function word(img, x, y, chars, rgb) {
  for (let i = 0; i < chars; i++) rect(img, x + i * 5, y + 3, 3, H - 6, rgb);
  return chars * 5 - 2;
}
/** Lay words left to right with the given gaps (in px); returns the line's box. */
function line(img, x0, y, words, gaps, rgb = [20, 20, 20]) {
  let x = x0;
  words.forEach((n, i) => { x += word(img, x, y, n, rgb) + (gaps[i] ?? 0); });
  return { x: x0 - 3, y, w: x - x0 + 6, h: H };
}
const ocr = (text, box) => ({ text, score: 0.99, bbox: { ...box } });

describe('splitWordsAtGaps', () => {
  it('leaves a phrase with ordinary word spaces whole', () => {
    const img = canvas(400, 40, [255, 255, 255]);
    const box = line(img, 10, 10, [5, 6, 4, 5], [8, 8, 8]);
    expect(splitWordsAtGaps(img, [ocr('one two three four', box)])).toHaveLength(1);
  });

  it('leaves a justified line whole: equal wide spaces, none stands out', () => {
    const img = canvas(600, 40, [255, 255, 255]);
    const box = line(img, 10, 10, [5, 6, 4, 5, 6], [100, 100, 100, 100]); // 5 h each
    expect(splitWordsAtGaps(img, [ocr('one two three four five', box)])).toHaveLength(1);
  });

  it('leaves letter-spaced text whole', () => {
    const img = canvas(600, 40, [255, 255, 255]);
    const box = line(img, 10, 10, [1, 1, 1, 1, 1, 1, 1, 1], [30, 30, 70, 30, 30, 30, 30]); // spaced letters, one wider space
    expect(splitWordsAtGaps(img, [ocr('a b c d e f g h', box)])).toHaveLength(1);
  });

  it('does not split on a gap just under the threshold', () => {
    const img = canvas(400, 40, [255, 255, 255]);
    const gap = Math.floor(MIN_GAP_HEIGHTS * H) - 2;
    const box = line(img, 10, 10, [5, 5], [gap]);
    expect(splitWordsAtGaps(img, [ocr('left right', box)])).toHaveLength(1);
  });

  it('splits two buttons side by side, each with its own text', () => {
    const img = canvas(500, 60, [240, 240, 240]);
    rect(img, 10, 10, 120, 40, [20, 40, 120]);
    rect(img, 230, 10, 120, 40, [200, 40, 40]);
    word(img, 30, 20, 4, [255, 255, 255]);
    word(img, 250, 20, 4, [255, 255, 255]);
    const parts = splitWordsAtGaps(img, [ocr('Save Cancel', { x: 28, y: 20, w: 240, h: H })]);
    expect(parts.map((p) => p.text)).toEqual(['Save', 'Cancel']);
    expect(parts[0].bbox.x + parts[0].bbox.w).toBeLessThanOrEqual(parts[1].bbox.x);
    expect(parts[0].bbox.x).toBe(28);
    expect(parts[1].bbox.x + parts[1].bbox.w).toBe(28 + 240);
  });

  it('never cuts inside a word: every cut lies in an ink-free gap', () => {
    const img = canvas(500, 40, [255, 255, 255]);
    const box = line(img, 10, 10, [5, 6, 4], [8, 100]);
    const parts = splitWordsAtGaps(img, [ocr('one two three', box)]);
    expect(parts).toHaveLength(2);
    const cut = interiorGaps(img, box).find((g) => g.end - g.start >= MIN_GAP_HEIGHTS * H);
    for (const p of parts) {
      expect(p.bbox.x + p.bbox.w <= cut.end || p.bbox.x >= cut.start).toBe(true);
    }
  });

  it('keeps the full text on every part when the words cannot be matched to the parts', () => {
    const img = canvas(700, 40, [255, 255, 255]);
    const box = line(img, 10, 10, [5, 5, 5, 5], [8, 100, 100]);
    const parts = splitWordsAtGaps(img, [ocr('Home Settings', box)]);
    expect(parts).toHaveLength(3);
    expect(parts.every((p) => p.text === 'Home Settings')).toBe(true);
  });

  it('does not split into a sliver narrower than 4 px', () => {
    const img = canvas(400, 40, [255, 255, 255]);
    rect(img, 10, 10, 20, H, [0, 0, 0]);
    rect(img, 150, 10, 1, H, [0, 0, 0]); // a stray 1 px mark far from the text
    rect(img, 270, 10, 20, H, [0, 0, 0]);
    const box = { x: 5, y: 10, w: 290, h: H };
    const parts = splitWordsAtGaps(img, [ocr('ab cd', box)]);
    expect(parts.every((p) => p.bbox.w >= 4)).toBe(true);
  });

  it('keeps the other fields of the word', () => {
    const img = canvas(500, 60, [255, 255, 255]);
    const box = line(img, 10, 10, [5, 5], [100]);
    const parts = splitWordsAtGaps(img, [{ ...ocr('aa bb', box), score: 0.8 }]);
    expect(parts.map((p) => p.score)).toEqual([0.8, 0.8]);
    expect(parts.every((p) => p.bbox.y === 10 && p.bbox.h === H)).toBe(true);
  });
});

describe('analyseImage with a split box', () => {
  it('measures two buttons as two colour pairs instead of one', () => {
    const img = canvas(500, 60, [240, 240, 240]);
    rect(img, 10, 10, 120, 40, [20, 40, 120]);   // navy button, white text: passes
    rect(img, 230, 10, 120, 40, [200, 200, 200]); // grey button, light grey text: fails
    word(img, 30, 20, 4, [255, 255, 255]);
    word(img, 250, 20, 4, [225, 225, 225]);
    const r = analyseImage(img, [ocr('Save Cancel', { x: 28, y: 20, w: 240, h: H })]);
    expect(r.colourPairs).toHaveLength(2);
    expect(r.colourPairs.find((p) => p.examples.includes('Cancel')).pass).toBe(false);
    expect(r.colourPairs.find((p) => p.examples.includes('Save')).pass).toBe(true);
    expect(r.verdict).toBe('FAIL');
  });
});

// A word on a tag between two backgrounds must not be cut away (0.19.0 did).
describe('a box that joins two backgrounds', () => {
  it.each([28, 40])('still fails a short grey word on a tight %i px tag between them', (width) => {
    const img = canvas(520, 44, [247, 246, 244]);
    const end = 160 + width;
    rect(img, 160, 0, width, 44, [200, 200, 200]);
    for (let x = 161; x + 2 <= end - 1; x += 4) rect(img, x, 14, 2, 16, [120, 120, 120]);
    rect(img, end, 0, 520 - end, 44, [0, 36, 70]);
    line(img, 20, 12, [6, 6], [8], [20, 20, 20]);
    line(img, end + 35, 12, [6, 6], [8], [255, 255, 255]);
    const pairs = analyseImage(img, [ocr('left right', { x: 17, y: 12, w: end + 85, h: H })]).colourPairs;
    expect(pairs.some((p) => !p.pass)).toBe(true);
  });
});

// ── Real boxes ───────────────────────────────────────────────────────────────

const here = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const SOURCES = {
  'tim-full-screenshot-5': '../../.claude/work/020-iccc-swatch-multi-region-boxes/images/tim-full-screenshot-5.png',
  kwh_grid: './__fixtures__/kwh_grid.png',
  kwh_grid2: './__fixtures__/kwh_grid2.png'
};
const ALL = JSON.parse(fs.readFileSync(here('./__fixtures__/real-ocr-boxes.json'), 'utf8'));
const sources = {};
const built = new Map();
function imageFor({ src, k, crop, fit, rs }) {
  const key = [src, k, crop, fit, rs].join();
  if (!built.has(key)) {
    sources[src] ??= decodePng(fs.readFileSync(here(SOURCES[src])));
    const img = cropTopLeft((rs === 'exact' ? scaleImageExact : scaleImageCorner)(sources[src], k), ...crop);
    built.set(key, fit ? fitLikeApp(img) : img);
  }
  return built.get(key);
}
const REAL = ALL.filter((c) => c.box).map((c) => [`${c.src} x${c.k} "${c.label}" ${c.box}`, c]);

describe('splitWordsAtGaps on real OCR boxes', () => {
  it.each(REAL)('%s: every cut is in a wide gap and no fail is lost', (name, c) => {
    const img = imageFor(c);
    const [x, y, w, h] = c.box;
    const word = ocr(c.label, { x, y, w, h });
    const parts = splitWordsAtGaps(img, [word]);
    if (parts.length === 1) return;
    const wide = interiorGaps(img, { x, y, w, h }).filter((g) => g.end - g.start >= MIN_GAP_HEIGHTS * h);
    parts.slice(1).forEach((p, i) => {
      const prev = parts[i];
      const cut = (prev.bbox.x + prev.bbox.w + p.bbox.x) / 2;
      expect(wide.some((g) => cut >= g.start && cut <= g.end)).toBe(true);
    });
    // A whole box that fails by a clear margin must still show a failing pair.
    const whole = worstStripContrast(img, x, y, w, h)?.solid;
    if (whole && whole.contrast < 2.9) {
      expect(analyseImage(img, [word]).colourPairs.some((p) => !p.pass)).toBe(true);
    }
  });

  it('splits the wide "24.69% 63.33" box into the figure and the faint label', () => {
    const c = ALL.find((r) => r.box && r.label === '24.69% 63.33' && r.k === 0.78 && r.box[0] === 35);
    const [x, y, w, h] = c.box;
    const parts = splitWordsAtGaps(imageFor(c), [ocr(c.label, { x, y, w, h })]);
    expect(parts.map((p) => p.text)).toEqual(['24.69%', '63.33']);
  });
});

describe('lineStartWidth', () => {
  // Three 5-letter words (23 px each) with 8 px spaces: ink at 0-23, 31-54, 62-85.
  const img = canvas(85, H, [255, 255, 255]);
  line(img, 0, 0, [5, 5, 5], [8, 8]);

  it('ends inside the last word gap that fits', () => {
    expect(lineStartWidth(img, 70, 5)).toBe(59);
    expect(lineStartWidth(img, 40, 5)).toBe(28);
  });

  it('cuts at the widest allowed point when no useful gap fits', () => {
    expect(lineStartWidth(img, 20, 5)).toBe(20);
    expect(lineStartWidth(img, 80, 5)).toBe(59);
    expect(lineStartWidth(canvas(85, H, [255, 255, 255]), 70, 5)).toBe(70);
  });
});

describe('lineSlices', () => {
  const img = canvas(85, H, [255, 255, 255]);
  line(img, 0, 0, [5, 5, 5], [8, 8]);
  const covers = (slices, max) => {
    let at = slices[0].x;
    for (const s of slices) {
      expect(s.x).toBe(at);
      expect(s.w).toBeGreaterThan(0);
      expect(s.w).toBeLessThanOrEqual(max);
      at += s.w;
    }
    return [slices[0].x, at];
  };

  it('cuts in the gaps and leaves nothing out', () => {
    const slices = lineSlices(img, 45, 5);
    expect(covers(slices, 45)).toEqual([-5, 90]);
    expect(slices.map((s) => s.x + s.w)).toEqual([27, 58, 90]);
  });

  it('still covers a line with no gaps to cut in', () => {
    expect(covers(lineSlices(canvas(85, H, [255, 255, 255]), 40, 5), 40)).toEqual([-5, 90]);
  });
});
