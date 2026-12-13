/**
 * A pair whose colours are less certain (stroke estimate, or small blurred
 * text) is marked on screen, in both reports and beside the passes that rely
 * on it. Verdicts are unchanged. Drawn here, so the true colours are known.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

const pdfText = [];
vi.mock('../lib/pdf-ua/index.js', async (orig) => {
  const m = await orig();
  return {
    ...m,
    createDocument: (...args) => {
      const doc = m.createDocument(...args);
      const text = doc.text.bind(doc);
      doc.text = (t, ...rest) => { if (typeof t === 'string') pdfText.push(t); return text(t, ...rest); };
      return doc;
    }
  };
});
vi.mock('../render/canvas.js', () => {
  const picture = () => ({ dataUrl: '' });
  return { makeClip: picture, makePreview: picture, makeSwatch: picture, makeCbSim: picture };
});

import { analyseImage } from '../core/analyse.js';
import { summaryCards, resultCells, pairChecks, batchSummary, summaryLines } from './checks.js';
import { buildMarkdown } from './markdown.js';
import { buildPdf } from './pdf.js';
import { UNCERTAIN_NOTE, ESTIMATE_DEPENDS, PASS_ESTIMATE } from './strings.js';
import { pairRow } from '../ui/report-view.js';

/**
 * Strokes 6 px apart. `blurred` gives each a part-covered pixel either side of
 * an uneven, at most nearly covered centre; otherwise all three are solid.
 */
function image(ink, { blurred = true, height = 34, tall = 14, boxH = tall + 4, score = 1 } = {}) {
  let seed = 3;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const strokes = 24, width = 20 + strokes * 6;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const x = i % width, y = Math.floor(i / width);
    const at = (x - 10) % 6;
    const inked = x >= 10 && x < 10 + strokes * 6 && at < 3 && y >= 10 && y < 10 + tall;
    const share = !inked ? 0 : !blurred ? 1 : at === 1 ? 0.6 + random() * 0.4 : 0.1 + random() * 0.45;
    const shift = blurred ? (random() * 2 - 1) * 5 : 0;
    data.set([255 + (ink - 255) * share + shift, 255 + (ink - 255) * share + shift, 255 + (ink - 255) * share + shift, 255], i * 4);
  }
  return analyseImage({ width, height, data },
    [{ text: 'Illi', score, bbox: { x: 8, y: 8, w: width - 16, h: boxH } }], 1);
}

const estimated = () => image(0);          // blurred black: passes on the stroke estimate
const soft      = () => image(0x77);       // blurred small grey: no estimate, fails
const crisp     = () => image(0x55, { blurred: false });

describe('which pairs are less certain', () => {
  it('a pass read from the stroke estimate', () => {
    const [p] = estimated().colourPairs;
    expect(p).toMatchObject({ pass: true, uncertain: true });
  });
  it('small blurred text that no estimate was applied to', () => {
    const [p] = soft().colourPairs;
    expect(p).toMatchObject({ pass: false, uncertain: true });
  });
  it('not crisp text', () => {
    expect(crisp().colourPairs[0].uncertain).toBeFalsy();
  });
  it('not large blurred grey text', () => {
    expect(image(0x77, { height: 80, tall: 40 }).colourPairs[0].uncertain).toBeFalsy();
  });
  it('not a tall line, even when its pieces read as small', () => {
    expect(image(0x77, { height: 80, boxH: 60 }).colourPairs[0].uncertain).toBeFalsy();
  });
  it('changes no verdict', () => {
    const r = estimated();
    const [p] = r.colourPairs;
    expect(pairChecks(p)).toEqual(pairChecks({ ...p, uncertain: false }));
    expect(r.verdict).toBe('PASS');
  });
});

describe('passes that rely on an estimate say so', () => {
  it('on the summary card and the image header, not on a fail', () => {
    const cards = summaryCards([estimated()], 0);
    expect(cards.find((c) => c.id === 'wcag-aa').estimate).toBe(true);
    expect(resultCells(estimated())[0].estimate).toBe(true);
    expect(summaryCards([soft()], 0).find((c) => c.id === 'wcag-aa').estimate).toBe(false);
    expect(summaryCards([crisp()], 0).find((c) => c.id === 'wcag-aa').estimate).toBe(false);
  });
});

describe('spoken messages never give a pass without the note', () => {
  const failing = () => image(0xaa, { blurred: false });
  const unsure = ESTIMATE_DEPENDS.replace(/\.$/, '');

  it('at the end of a batch', () => {
    expect(batchSummary([estimated()], 0)).toContain(`None fail WCAG AA. ${ESTIMATE_DEPENDS}`);
    expect(batchSummary([estimated(), failing()], 0)).toContain(`1 fails WCAG AA. ${PASS_ESTIMATE}`);
    expect(batchSummary([crisp()], 0)).not.toMatch(/estimate/);
    expect(batchSummary([soft()], 0)).not.toMatch(/estimate/);
  });
  it('after a size or scale change', () => {
    const all = summaryLines(estimated());
    expect(all).toContain('all pass');
    expect(all.split(unsure)).toHaveLength(2);
    const some = estimated();
    some.colourPairs.push(...failing().colourPairs);
    expect(summaryLines(some)).toContain(PASS_ESTIMATE.replace(/\.$/, ''));
    expect(summaryLines(crisp())).not.toMatch(/estimate/);
    expect(summaryLines(soft())).not.toMatch(/estimate/);
  });
});

describe('a box the reader is not sure of, passing only by an estimate', () => {
  it('is listed as unchecked, never dropped', () => {
    const r = image(0, { score: 0.1 });
    expect(r.unchecked).toHaveLength(1);
    expect(r.verdict).toBe('INCOMPLETE');
  });
});

describe('a passing box with a much paler mark apart from its dark text', () => {
  /** Black bars on white, with one narrow mark of `pale` in a gap between two. */
  const bars = (pale) => {
    const width = 200, height = 40;
    const data = new Uint8ClampedArray(width * height * 4).fill(255);
    const paint = (x, ink) => {
      for (let y = 12; y < 28; y++) data.fill(ink, (y * width + x) * 4, (y * width + x) * 4 + 3);
    };
    for (let x = 10; x < 190; x += 12) for (let k = 0; k < 3; k++) paint(x + k, 0);
    for (let k = 6; k < 9; k++) paint(94 + k, pale);
    return analyseImage({ width, height, data }, [{ text: 'Illi', score: 1, bbox: { x: 8, y: 10, w: 184, h: 20 } }], 1);
  };

  it('is marked', () => {
    expect(bars(0xe0).colourPairs[0]).toMatchObject({ pass: true, uncertain: true });
  });
  it('is not marked when there is no such mark', () => {
    expect(bars(255).colourPairs[0].uncertain).toBeFalsy();
  });
});

const entry = (report) => ({ id: 'a', filename: 'a.png', screenshotScale: 1, pairAssets: [], report });
const count = (text, part) => text.split(part).length - 1;

describe('reports mark it', () => {
  it('Markdown: a warning picture and the words in the pair block, and in both summaries', () => {
    const md = buildMarkdown([entry(estimated())], 'now');
    expect(md).toMatch(new RegExp(`alt="Warning"[^>]*> ${UNCERTAIN_NOTE}`));
    expect(count(md, ESTIMATE_DEPENDS)).toBeGreaterThanOrEqual(4);
    const plain = buildMarkdown([entry(crisp())], 'now');
    expect(plain).not.toContain(UNCERTAIN_NOTE);
    expect(plain).not.toContain(ESTIMATE_DEPENDS);
  });
  it('PDF: the same words', async () => {
    pdfText.length = 0;
    await buildPdf([entry(estimated())], 'now');
    expect(pdfText).toContain(UNCERTAIN_NOTE);
    expect(pdfText).toContain(ESTIMATE_DEPENDS);
    pdfText.length = 0;
    await buildPdf([entry(crisp())], 'now');
    expect(pdfText.join('\n')).not.toMatch(/estimate/i);
  });
});

describe('the result row', () => {
  afterEach(() => vi.unstubAllGlobals());

  function el(tag) {
    const node = {
      tag, hidden: false, textContent: '', className: '', children: [], attrs: {},
      append(...kids) { node.children.push(...kids); },
      replaceChildren(...kids) { node.children = kids; },
      setAttribute(name, value) { node.attrs[name] = value; },
      removeAttribute(name) { delete node.attrs[name]; },
      addEventListener() {},
      add() {}
    };
    return node;
  }
  const find = (node, test) => (test(node) ? node
    : (node.children ?? []).map((c) => find(c, test)).find(Boolean));

  const row = (report) => {
    vi.stubGlobal('document', { createElement: el, createElementNS: (_, tag) => el(tag) });
    vi.stubGlobal('Option', function Option() {});
    const blank = (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
    const sourceCanvas = { getContext: () => ({ getImageData: blank }) };
    return pairRow({ ...entry(report), sourceCanvas }, report.colourPairs[0], 0);
  };

  it('has a named warning icon and the words beside the colour swatches', () => {
    const colours = find(row(estimated()), (n) => n.className === 'swatch');
    const note = find(colours, (n) => n.className === 'estimate-note');
    expect(note.children[0].attrs).toMatchObject({ role: 'img', 'aria-label': 'Warning' });
    expect(note.children[1].textContent).toBe(UNCERTAIN_NOTE);
  });
  it('has neither for crisp text', () => {
    expect(find(row(crisp()), (n) => n.className === 'estimate-note')).toBeUndefined();
  });
});
