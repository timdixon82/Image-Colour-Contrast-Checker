/**
 * Split one OCR box into several when it spans a clearly wide ink-free gap,
 * for example two buttons or two table columns that the detector returned as
 * a single wide box, or when the background behind it clearly changes (a
 * paragraph, a photo, then white text in a dark circle). Runs after OCR, before the contrast measurement, so each
 * part gets its own pair of colours and its own text size.
 *
 * Pure pixel logic: no DOM. See work items 026 and 032 (stage 4).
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

/**
 * RGB distance from which two background colours are clearly different: a pale
 * icon circle on an off-white page is about 28, noise on one colour under 10.
 */
export const BG_STEP = 20;
/**
 * A background sample ignores this share of the box height at the top and the
 * bottom: a box often reaches a few pixels past the button or circle it sits in.
 */
const INSET_HEIGHTS = 0.1;
/**
 * A stretch between two backgrounds that sits on neither (a photo) is measured
 * on its own from this many box heights, long enough to hold a word.
 * shortcut: a shorter word over a photo, squeezed between two other
 * backgrounds in one OCR box, is not read. Lower this if one is found.
 */
const MIDDLE_HEIGHTS = 3;
/** Share of a part's columns that must show its background for a colour cut to stand. */
const ONE_BACKGROUND = 0.6;
/** Areas joined in one OCR box change background once or twice; a chart, more. */
const MAX_COLOUR_CUTS = 2;

/** Each part keeps this many box heights of margin beside its ink. */
const MARGIN_HEIGHTS = 0.25;

const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/**
 * One entry per pixel column of a box: whether it is flat (ink-free) and the
 * colours of its top and bottom pixels, which are background beside text.
 */
function columns(img, box, inset = 0) {
  const { data, width, height } = img;
  const x0 = Math.max(0, box.x), x1 = Math.min(width, box.x + box.w);
  const y0 = Math.max(0, box.y + inset), y1 = Math.min(height, box.y + box.h - inset);
  const out = [];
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
    const at = (y) => Array.from(data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3));
    out.push({
      x,
      flat: Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) <= FLAT_RANGE,
      top: at(y0),
      bottom: at(y1 - 1)
    });
  }
  return out;
}

/**
 * Find flat column runs strictly inside a box (not at its left or right edge).
 *
 * @param {ImageData} img
 * @param {{x:number,y:number,w:number,h:number}} box  integer pixels
 * @returns {{start:number,end:number}[]}  absolute x, end exclusive
 */
export function interiorGaps(img, box) {
  const cols = columns(img, box);
  const first = cols.findIndex((c) => !c.flat);
  const gaps = [];
  if (first < 0) return gaps;
  let s = -1;
  for (let i = first; i < cols.length; i++) {
    if (cols[i].flat && s < 0) s = i;
    if (!cols[i].flat && s >= 0) { gaps.push({ start: cols[s].x, end: cols[i].x }); s = -1; }
  }
  return gaps;
}

/**
 * Where the background clearly changes along a box. A background sample is a run
 * of flat columns of one colour, at least a word space wide (so a letter stem is
 * not one). Between two neighbouring samples that differ, the left background
 * reaches right, and the right one reaches left, for as long as the top or
 * bottom pixel still shows it. What neither reaches is left out, or kept as a
 * stretch of its own when long (see MIDDLE_HEIGHTS).
 *
 * @returns {{cuts:{a:number,b:number}[], colours:number[][]}}  the left part of
 *          a cut ends at a, the right starts at b; colours are the backgrounds
 */
function backgroundCuts(cols, h) {
  const space = SPACE_HEIGHTS * h;
  const runs = [];
  for (let i = 0; i < cols.length; i++) {
    if (!cols[i].flat) continue;
    const run = runs[runs.length - 1];
    if (run && run.end === i && distance(cols[i].top, run.rgb) <= BG_STEP) run.end++;
    else runs.push({ start: i, end: i + 1, rgb: cols[i].top });
  }
  const samples = runs.filter((r) => r.end - r.start >= space);

  /** The furthest column from `from` (towards `to`) that still shows `rgb`. */
  const reach = (from, to, step, rgb) => {
    let last = from - step, missed = 0;
    for (let i = from; i !== to && missed < space; i += step) {
      if (Math.min(distance(cols[i].top, rgb), distance(cols[i].bottom, rgb)) <= BG_STEP) { last = i; missed = 0; }
      else missed++;
    }
    return last;
  };

  const cuts = [];
  for (let k = 1; k < samples.length; k++) {
    const p = samples[k - 1], q = samples[k];
    if (distance(p.rgb, q.rgb) <= BG_STEP) continue;
    let a = reach(p.end, q.start, 1, p.rgb) + 1;
    let b = reach(q.start - 1, p.end - 1, -1, q.rgb);
    if (a > b) a = b = Math.round((a + b) / 2);
    const x0 = cols[0].x;
    if (b - a >= MIDDLE_HEIGHTS * h) cuts.push({ a: x0 + a, b: x0 + a }, { a: x0 + b, b: x0 + b });
    else cuts.push({ a: x0 + a, b: x0 + b });
  }
  return { cuts, colours: samples.map((r) => r.rgb) };
}

/** Is there anything in a stretch of a box that is not one of its backgrounds? */
function hasForeground(img, x0, x1, y0, y1, colours) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * img.width + x) * 4;
      const rgb = [img.data[i], img.data[i + 1], img.data[i + 2]];
      if (colours.every((c) => distance(rgb, c) > BG_STEP)) return true;
    }
  }
  return false;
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
 * Split OCR words at clearly wide ink-free gaps and where the background
 * clearly changes. A part with no ink in it is dropped, and so is a part
 * narrower than the box height that holds only background colours (the edge of
 * a button or circle).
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
    const cols = columns(img, box);

    const inset = Math.round(INSET_HEIGHTS * box.h);
    const sides = columns(img, box, inset);
    const background = backgroundCuts(sides, box.h);
    const y0 = Math.max(0, box.y + inset), y1 = Math.min(img.height, box.y + box.h - inset);

    /** The inked parts left after cutting. */
    const partsAfter = (cuts) => {
      const parts = [];
      let l = box.x;
      for (const c of [...cuts, { a: box.x + box.w, b: box.x + box.w }].sort((p, q) => p.a - q.a)) {
        const r = c.a;
        const inked = r > l && cols.some((col) => !col.flat && col.x >= l && col.x < r)
          && (r - l >= box.h || !background.cuts.length || hasForeground(img, l, r, y0, y1, background.colours));
        if (inked) parts.push({ x: l, w: r - l });
        l = Math.max(l, c.b);
      }
      return parts;
    };
    /** Does a part stand on one background, by its top or bottom pixels? */
    const onOneBackground = (p) => background.colours.some((rgb) => {
      const inside = sides.filter((col) => col.x >= p.x && col.x < p.x + p.w);
      const shown = inside.filter((col) => Math.min(distance(col.top, rgb), distance(col.bottom, rgb)) <= BG_STEP);
      return shown.length >= ONE_BACKGROUND * inside.length;
    });

    // Stretches to leave out: each part keeps a small margin beside a gap.
    const margin = Math.round(MARGIN_HEIGHTS * box.h);
    const gapCuts = wide.map((g) => ({ a: g.start + margin, b: g.end - margin }));
    let parts = partsAfter([...gapCuts, ...background.cuts]);
    // A gradient or a picture gives background samples too. Cutting there makes
    // colour pairs out of the picture, so keep the background cuts only when
    // there are few of them and every part they leave stands on one background.
    if (background.cuts.length > MAX_COLOUR_CUTS || (background.cuts.length && !parts.every(onOneBackground))) {
      parts = partsAfter(gapCuts);
    }
    // Nothing to separate, or a sliver: leave the box whole.
    if (parts.length < 2 || parts.some((p) => p.w < 4)) { out.push(w); continue; }
    const tokens = w.text.split(/\s+/).filter(Boolean);
    // A token goes to a part only if their widths are in proportion: a count
    // that matches by chance would label parts with the wrong words.
    const perChar = parts.reduce((n, p) => n + p.w, 0) / tokens.join('').length;
    const byToken = tokens.length === parts.length
      && parts.every((p, i) => p.w / tokens[i].length > perChar / 3 && p.w / tokens[i].length < perChar * 3);
    parts.forEach((p, i) => {
      out.push({ ...w, text: byToken ? tokens[i] : w.text, bbox: { x: p.x, y: b.y, w: p.w, h: b.h } });
    });
  }
  return out;
}
