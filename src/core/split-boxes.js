/**
 * Split one OCR box into several when it spans a clearly wide ink-free gap,
 * for example two buttons or two table columns that the detector returned as
 * a single wide box. Runs after OCR, before the contrast measurement, so each
 * part gets its own pair of colours and its own text size.
 *
 * Pure pixel logic: no DOM. See work item 026.
 *
 * @module core/split-boxes
 */

/** A column is ink-free when no channel varies more than this top to bottom. */
export const FLAT_RANGE = 10;

/**
 * A gap splits a box only when it is at least this many box heights wide.
 * Measured in real Chrome (work item 026) on 1536 phrases (8 fonts, regular
 * and bold, four sizes, letter spacing 0 to 0.5 em, x-height-only text, the
 * worst case): none splits up to 0.3 em spacing, and the widest gap inside
 * one phrase there is 3.0 heights. Justified paragraph lines reach 2.8. Real
 * boxes that span two items show 4.7 to 10 heights between the items.
 */
export const MIN_GAP_HEIGHTS = 3.5;

/**
 * Second guard, for text that is spread out on purpose (justified or
 * letter-spaced): the gap must also be at least this many times the smallest
 * space-sized gap (0.25 box heights or more) in the same box. A justified line
 * has about equal spaces, so none stands out; two items with their own word
 * spaces do.
 */
export const DOMINANCE = 3;
const SPACE_HEIGHTS = 0.25;
/** Narrower than a split needs: letters sit closer than this, words do not. */
const WORD_HEIGHTS = 0.18;

/** Each part keeps this many box heights of margin beside its ink. */
const MARGIN_HEIGHTS = 0.25;

/**
 * Find flat column runs strictly inside a box (not at its left or right edge).
 *
 * @param {ImageData} img
 * @param {{x:number,y:number,w:number,h:number}} box  integer pixels
 * @returns {{start:number,end:number}[]}  absolute x, end exclusive
 */
export function interiorGaps(img, box) {
  const { data, width, height } = img;
  const x0 = Math.max(0, box.x), x1 = Math.min(width, box.x + box.w);
  const y0 = Math.max(0, box.y), y1 = Math.min(height, box.y + box.h);
  const flat = [];
  for (let x = x0; x < x1; x++) {
    const lo = [255, 255, 255], hi = [0, 0, 0];
    for (let y = y0; y < y1; y++) {
      const i = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const v = data[i + c];
        if (v < lo[c]) lo[c] = v;
        if (v > hi[c]) hi[c] = v;
      }
    }
    flat.push(Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) <= FLAT_RANGE);
  }
  const first = flat.indexOf(false);
  const last = flat.lastIndexOf(false);
  const gaps = [];
  let s = -1;
  for (let i = first; i <= last; i++) {
    if (first < 0) break;
    if (flat[i] && s < 0) s = i;
    if (!flat[i] && s >= 0) { gaps.push({ start: x0 + s, end: x0 + i }); s = -1; }
  }
  return gaps;
}

/**
 * Where to end a crop that shows only the start of a long line: inside the last
 * word-sized gap that fits, or at `max` when no gap can be told apart.
 *
 * @param {ImageData} img  the line's box only
 * @param {number} max     widest crop allowed, in pixels from the box's left
 * @param {number} margin  blank kept after the last whole word
 * @returns {number} width in pixels
 */
export function lineStartWidth(img, max, margin) {
  const gap = interiorGaps(img, { x: 0, y: 0, w: img.width, h: img.height })
    .filter((g) => g.end - g.start >= WORD_HEIGHTS * img.height && g.start + margin <= max)
    .pop();
  // A gap close to the start would leave a letter or two: cut mid-word instead.
  return gap && gap.start >= max / 3 ? Math.min(gap.start + margin, gap.end) : max;
}

/**
 * The whole of a long line as slices no wider than `max`, so each can be shown
 * at a legible height. Cuts fall in a word gap, else a letter gap, else at `max`.
 * Nothing is left out: the slices join up, with `margin` of blank at each end.
 *
 * @param {ImageData} img  the line's box only
 * @returns {Array<{ x: number, w: number }>}  in pixels from the box's left
 */
export function lineSlices(img, max, margin) {
  const gaps = interiorGaps(img, { x: 0, y: 0, w: img.width, h: img.height });
  const end = img.width + margin;
  const out = [];
  let start = -margin;
  while (end - start > max) {
    const limit = start + max;
    const fits = gaps.filter((g) => g.start < limit && g.start >= start + max / 3);
    const gap = fits.filter((g) => g.end - g.start >= WORD_HEIGHTS * img.height).pop() ?? fits.pop();
    const cut = gap ? Math.min(Math.floor((gap.start + gap.end) / 2), limit) : limit;
    out.push({ x: start, w: cut - start });
    start = cut;
  }
  out.push({ x: start, w: end - start });
  return out;
}

/**
 * Split OCR words at clearly wide ink-free gaps.
 *
 * Text: with one whitespace-separated token per part, each part gets its
 * token. Otherwise the text cannot be assigned reliably, so every part keeps
 * the full original text (it only feeds the "examples" line of the report).
 * No schema change: the parts are ordinary OcrWords.
 *
 * @param {ImageData} img
 * @param {import('./schema.js').OcrWord[]} words
 * @returns {import('./schema.js').OcrWord[]}
 */
export function splitWordsAtGaps(img, words) {
  const out = [];
  for (const w of words) {
    const b = w.bbox;
    const box = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) };
    const gaps = interiorGaps(img, box).map((g) => ({ ...g, len: g.end - g.start }));
    const spaces = gaps.filter((g) => g.len >= SPACE_HEIGHTS * box.h);
    const ref = Math.min(...spaces.map((g) => g.len));
    const wide = gaps.filter((g) => g.len >= MIN_GAP_HEIGHTS * box.h && (spaces.length < 2 || g.len >= DOMINANCE * ref));
    if (!wide.length) { out.push(w); continue; }

    // Each part runs from its first ink to its last, plus a small margin, and
    // never past the box edge or into the next part.
    const margin = Math.round(MARGIN_HEIGHTS * box.h);
    const parts = [];
    for (let i = 0; i <= wide.length; i++) {
      const l = i === 0 ? box.x : wide[i - 1].end - margin;
      const r = i === wide.length ? box.x + box.w : wide[i].start + margin;
      parts.push({ x: l, w: r - l });
    }
    if (parts.some((p) => p.w < 4)) { out.push(w); continue; } // sliver: leave the box whole
    const tokens = w.text.split(/\s+/).filter(Boolean);
    const byToken = tokens.length === parts.length;
    parts.forEach((p, i) => {
      out.push({ ...w, text: byToken ? tokens[i] : w.text, bbox: { x: p.x, y: b.y, w: p.w, h: b.h } });
    });
  }
  return out;
}
