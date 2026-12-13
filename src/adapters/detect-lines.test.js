/**
 * adapters/detect-lines.js, run against the OCR library's real Recognition
 * class with a stand-in model, so a library upgrade that changes the line join
 * or how boxes reach it is caught here.
 */

import { describe, it, expect } from 'vitest';
import { Recognition } from '../../node_modules/@gutenye/ocr-common/build/models/index.js';
import { registerBackend } from '../../node_modules/@gutenye/ocr-common/build/backend/index.js';
import { detectLines, readingOrder } from './detect-lines.js';
import { buildColourPairs, filterOcrDetections } from '../core/analyse.js';

// The model "reads" each crop as the character whose number is the crop's first
// red value: one time step, one winning class per dictionary entry.
const dictionary = ['a', 'b', 'c'];
registerBackend({
  FileUtils: { read: async () => dictionary.join('\n') },
  InferenceSession: {
    create: async () => ({
      inputNames: ['in'],
      outputNames: ['out'],
      run: async ({ in: input }) => {
        const data = new Float32Array(dictionary.length + 2);
        data[Math.round(input.data[input.data.length - 1] * 255)] = 0.9;
        return { out: { data, dims: [1, 1, data.length] } };
      }
    })
  }
});

/** A detected box; `letter` is 1 to 3 for a, b or c. */
function lineImage(letter, x, y, w = 40, h = 20) {
  const image = { width: 1, height: 1, data: [letter, 0, 0, 255] };
  image.resize = async () => image;
  return { image, box: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] };
}

const boxes = () => [lineImage(2, 700, 101), lineImage(1, 10, 100), lineImage(3, 10, 300)];
const recognition = () => Recognition.create({ models: { recognitionPath: 'r', dictionaryPath: 'd' } });

describe('detectLines', () => {
  it('the library alone joins two far boxes on one midline', async () => {
    const joined = await (await recognition()).run(boxes());
    expect(joined.map((l) => l.text)).toEqual(['a b', 'c']);
  });

  it('keeps every detected box separate, with its own corners, in reading order', async () => {
    const detection = { run: async () => boxes() };
    const lines = await detectLines(detection, await recognition(), 'blob:x');
    expect(lines.map((l) => l.text)).toEqual(['a', 'b', 'c']);
    expect(lines.map((l) => [l.box[0][0], l.box[1][0]])).toEqual([[10, 50], [700, 740], [10, 50]]);
  });

  it('a lone character survives the word filter', async () => {
    const detection = { run: async () => [lineImage(1, 10, 100)] };
    const [line] = await detectLines(detection, await recognition(), 'blob:x');
    const word = { text: line.text, score: line.mean, bbox: { x: 10, y: 100, w: 40, h: 20 } };
    expect(filterOcrDetections([word])).toHaveLength(1);
  });
});

describe('readingOrder', () => {
  const at = (text, x, y) => ({ text, box: [[x, y], [x + 9, y], [x + 9, y + 20], [x, y + 20]] });

  it('reads a slightly uneven row left to right, then the next row', () => {
    const out = readingOrder([at('next', 0, 60), at('right', 200, 8), at('left', 0, 12)]);
    expect(out.map((l) => l.text)).toEqual(['left', 'right', 'next']);
  });
});

describe('a colour pair made of several boxes', () => {
  const finding = (text, contrast, x) => ({
    text, contrast, fgHex: '#777777', bgHex: '#FFFFFF', required: 4.5, requiredAaa: 7,
    pass: contrast >= 4.5, passAaa: false, bbox: { x, y: 0, w: 20, h: 20 }
  });

  it('puts the worst box and its text first, for the row picture', () => {
    const [pair] = buildColourPairs([finding('best', 4.6, 0), finding('worst', 4.2, 30), finding('mid', 4.4, 60)]);
    expect(pair.bboxes.map((b) => b.x)).toEqual([30, 0, 60]);
    expect(pair.examples).toEqual(['worst', 'best', 'mid']);
  });
});

describe('filterOcrDetections on short fragments', () => {
  const word = (text, score = 0.9) => ({ text, score, bbox: { x: 0, y: 0, w: 20, h: 20 } });

  it('keeps one digit or letter, and drops marks with neither', () => {
    const kept = filterOcrDetections(['3', '£5', 'I', '->', '|', ''].map((t) => word(t)));
    expect(kept.map((w) => w.text)).toEqual(['3', '£5', 'I']);
  });

  it('still drops a short reading the model is unsure of', () => {
    expect(filterOcrDetections([word('3', 0.4)])).toEqual([]);
  });
});
