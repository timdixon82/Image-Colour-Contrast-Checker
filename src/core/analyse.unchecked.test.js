/**
 * A detected text box must never silently leave the verdict.
 *
 * lone-1.png to lone-10.png are made-up images: dark headings, and pale lone
 * characters ("3", "A", "Go") that all fail WCAG AA. lone-boxes.json holds what
 * the reader returned for each in real Chrome: [text, score, x0, y0, x1, y1],
 * in the library's stretched space. An empty text is a box it could not read.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decodePng } from './__fixtures__/decode-png.js';
import { detectLines } from '../adapters/detect-lines.js';
import { analyseImage, CHECK_IDS } from './analyse.js';
import { summaryCards, imageBadges, batchSummary } from '../export/checks.js';
import { buildMarkdown } from '../export/markdown.js';
import { uncheckedItem, uncheckedColours } from '../export/strings.js';

const fixture = (name) => readFileSync(fileURLToPath(new URL(`./__fixtures__/${name}`, import.meta.url)));
const cases = JSON.parse(fixture('lone-boxes.json'));

/** The words the adapter would hand over for one recorded image. */
async function words(image, boxes) {
  const detection = {
    run: async () => boxes.map(([text, mean, x0, y0, x1, y1]) => ({
      text, mean, box: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
    }))
  };
  const recognition = { run: async ([b]) => (b.text ? [b] : []) };
  const lines = await detectLines(detection, recognition, 'blob:x', image);
  return lines.map(({ text, mean, box }) => ({
    text, score: mean, bbox: { x: box[0][0], y: box[0][1], w: box[2][0] - box[0][0], h: box[2][1] - box[0][1] }
  }));
}

describe('the ten lone-character images', () => {
  it.each(cases)('$image is not passed, and every box is accounted for', async ({ image, boxes }) => {
    const pixels = decodePng(fixture(image));
    const detected = await words(pixels, boxes);
    const report = analyseImage(pixels, detected);

    expect(report.verdict).not.toBe('PASS');
    expect(imageBadges(report).find((b) => b.id === 'wcag-aa').status).not.toBe('PASS');
    const seen = [...report.colourPairs.flatMap((p) => p.bboxes), ...report.unchecked.map((u) => u.bbox)];
    expect(seen).toHaveLength(detected.length);
    // Every lone character that was read is judged, and fails.
    const lone = report.colourPairs.filter((p) => !p.pass).flatMap((p) => p.bboxes);
    expect(lone.length + report.unchecked.length).toBe(detected.filter((w) => w.bbox.x > 400).length);
  });
});

/** A flat canvas with solid upright bars, standing in for letters. */
function canvas(background, bars = []) {
  const width = 320, height = 96;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let i = 0; i < width * height; i++) data.fill(background, i * 4, i * 4 + 3);
  for (const [bx, by, ink] of bars) {
    for (let y = by; y < by + 20; y++) {
      for (const dx of [0, 1, 2, 9, 10, 11, 18, 19, 20]) data.fill(ink, (y * width + bx + dx) * 4, (y * width + bx + dx) * 4 + 3);
    }
  }
  return { width, height, data };
}
const word = (text, x, y, score = 0.99) => ({ text, score, bbox: { x, y, w: 21, h: 20 } });

describe('a box with no colour reading', () => {
  // Contrast 1.2 to 1: too close for the reader of colours to tell apart.
  const image = canvas(17, [[20, 20, 34]]);
  const report = analyseImage(image, [word('SALE', 20, 20)]);

  it('blocks a pass and is listed, never reported as no text', () => {
    expect(report.verdict).toBe('INCOMPLETE');
    expect(report.unchecked).toMatchObject([{ text: 'SALE', place: 'top left' }]);
    expect(imageBadges(report).map((b) => b.status)).toEqual(['INCOMPLETE', 'INCOMPLETE', 'INCOMPLETE']);
  });

  it('shows Incomplete on every card and says so at the end of the batch', () => {
    for (const card of summaryCards([report], 0)) {
      expect(card.word).toBe('Incomplete');
      expect(card.note).toContain('1 text item could not be checked');
    }
    const message = batchSummary([report], 0);
    expect(message).toContain('1 has text that could not be checked.');
    expect(message).not.toContain('None fail');
    expect(message).not.toContain('no text');
  });

  it('is listed in the Markdown report', () => {
    const md = buildMarkdown([{ filename: 'a.png', report, screenshotScale: 1 }], 'now');
    expect(md).toContain('1 text item could not be checked');
    expect(md).toContain('may read &quot;SALE&quot;, near the top left');
  });

  it('turns a pass for the rest of the image into Incomplete', () => {
    const mixed = canvas(255, [[20, 20, 0]]);
    // A near-white box inside the same white image.
    const out = analyseImage(mixed, [word('Dark', 20, 20), word('Pale', 270, 70)]);
    expect(out.verdict).toBe('INCOMPLETE');
    expect(imageBadges(out)[0].status).toBe('INCOMPLETE');
    expect(summaryCards([out], 0)[0].word).toBe('Incomplete');
    expect(summaryCards([out], 0)[0].note).toContain('1 text item could not be checked');
    expect(batchSummary([out], 0)).toContain('None of the checked text fails WCAG AA.');
  });
});

describe('a box the reader is not sure of', () => {
  it('is ignored when its colours would pass as any text', () => {
    const image = canvas(255, [[20, 20, 0], [200, 20, 0]]);
    const report = analyseImage(image, [word('Dark', 20, 20), word('', 200, 20, 0)]);
    expect(report.verdict).toBe('PASS');
    expect(report.unchecked).toEqual([]);
  });

  it('blocks a pass when its colours would fail', () => {
    const image = canvas(255, [[20, 20, 0], [270, 20, 150]]);
    const report = analyseImage(image, [word('Dark', 20, 20), word('', 270, 20, 0)]);
    expect(report.verdict).toBe('INCOMPLETE');
    expect(report.unchecked).toMatchObject([{ text: '', place: 'top right' }]);
    expect(buildMarkdown([{ filename: 'a.png', report, screenshotScale: 1 }], 'now'))
      .toContain('Area 1: no text could be read, near the top right, ');
    // Each area says where it is and, when they could be read, its two colours.
    const [u] = report.unchecked;
    expect(u.across).toBe(Math.round(((u.bbox.x + u.bbox.w / 2) / image.width) * 100));
    expect(uncheckedItem(u, 0)).toContain(`${u.across}% from the left and ${u.down}% from the top`);
    expect(uncheckedColours(u)).toMatch(/^#[0-9A-F]{6} and #[0-9A-F]{6} \(estimate\)$/i);
    expect(uncheckedColours({})).toBe('Colours could not be measured');
  });

  it('judges the level by the checks that are on', () => {
    // #636363 on white is about 6 to 1: passes AA, fails AAA.
    const image = canvas(255, [[20, 20, 0], [200, 20, 99]]);
    const list = [word('Dark', 20, 20), word('', 200, 20, 0)];
    expect(analyseImage(image, list, 1, ['wcag-aa']).verdict).toBe('PASS');
    expect(analyseImage(image, list, 1, CHECK_IDS).verdict).toBe('INCOMPLETE');
  });
});
