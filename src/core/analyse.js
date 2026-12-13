/**
 * Image analysis pipeline: OCR detections + ImageData → ReportData.
 *
 * This module is the single public API other projects need to call.
 * It depends only on core/contrast.js and accepts plain data types.
 *
 * @module core/analyse
 */

import {
  worstStripContrast,
  thresholdsFor,
  glyphHeight,
  colourDistance, paleMarkApart
} from './contrast.js';
import { uprightRegion } from './upright.js';
import { splitWordsAtGaps } from './split-boxes.js';
import { cvdPairContrast } from './colour-vision.js';
import { apcaResult, vestibularResult, cognitiveResult } from './perceptual.js';

// Dichromacies whose contrast is recomputed per pair. Achromatopsia is
// omitted: it preserves luminance, so its WCAG ratio always equals the
// unmodified one.
const CVD_DICHROMACIES = ['deuteranopia', 'protanopia', 'tritanopia'];

/**
 * The six checks, in display order. The ids match pairChecks() in
 * export/checks.js (a test guards that). A report only counts the checks listed
 * in its `checks` field; the default is all six.
 */
export const CHECK_IDS = ['wcag-aa', 'wcag-aaa', 'apca', 'cvd', 'vestibular', 'cognitive'];

/** Keeps only known check ids, once each, in display order. Anything else is dropped. */
export function normaliseChecks(list) {
  const set = new Set(Array.isArray(list) ? list : []);
  return CHECK_IDS.filter((id) => set.has(id));
}

/** Where a box sits, in words, for text that can only be listed. */
function placeOf({ x, y, w, h }, { width, height }) {
  const third = (at, size, names) => names[Math.max(0, Math.min(2, Math.floor((at / size) * 3)))];
  return `${third(y + h / 2, height, ['top', 'middle', 'bottom'])} ${third(x + w / 2, width, ['left', 'centre', 'right'])}`;
}

/** Worst-of colour-vision verdict for one pair: a Fail row, a Review row (risk) or a Pass. */
export function cvdStatus(p) {
  if (CVD_DICHROMACIES.every((k) => p.cvd[k].pass)) return 'PASS';
  return p.cvdRisk ? 'WARN' : 'FAIL';
}

/**
 * Roll the checks that were run for one pair into a single PASS/WARN/FAIL. This
 * is the one place that decides it; every consumer reads p.overall or pairFails.
 * Rule: a Fail on any check that is on makes the pair FAIL. With all six on this
 * matches the original rule (AAA never decides it). If AA is off but AAA is on,
 * a failing AAA counts as a FAIL so the verdict is not empty.
 */
function overallVerdict(p, on = CHECK_IDS) {
  const has = (id) => on.includes(id);
  if ((has('wcag-aa') && !p.pass) || (!has('wcag-aa') && has('wcag-aaa') && !p.passAaa)
    || (has('apca') && p.apca.status === 'FAIL') || (has('vestibular') && p.vestibular.status === 'HIGH')
    || (has('cognitive') && p.cognitive.status === 'FAIL') || (has('cvd') && cvdStatus(p) === 'FAIL'))
    return 'FAIL';
  // 'HARSH' is not a FAIL but it is worth a review, so it raises the verdict
  // to WARN here to match the warning severity assigned by advancedStatus in
  // checks.js, keeping the top-level overall field consistent with the detail panel.
  if ((has('apca') && p.apca.status === 'WARN') || (has('vestibular') && p.vestibular.status === 'WARN')
    || (has('cognitive') && (p.cognitive.status === 'WARN' || p.cognitive.status === 'HARSH'))
    || (has('cvd') && cvdStatus(p) === 'WARN'))
    return 'WARN';
  return 'PASS';
}

/**
 * Whether a pair counts as failing the checks that were run. A full run keeps
 * the original rule (fails AA). A reduced run never passes a pair while any
 * check that was run fails: it reads the rolled-up verdict.
 */
export function pairFails(p, on = CHECK_IDS) {
  return on.length >= CHECK_IDS.length ? !p.pass : overallVerdict(p, on) === 'FAIL';
}

/**
 * Attach every per-pair check to each colour pair: CVD contrast, APCA,
 * vestibular saturation, the derived cognitive verdict, and a rolled-up
 * `overall` verdict. `cvdRisk` is set when a pair passes WCAG AA for normal
 * vision but drops below the same threshold for a simulated deficiency.
 *
 * @param {import('./schema.js').ColourPair[]} pairs
 * @param {number} scale  image pixels per screen pixel (see analyseImage)
 */
function annotatePairs(pairs, scale, on) {
  for (const p of pairs) {
    p.detectedLarge = p.required === thresholdsFor(Infinity).required;
    p.sizeChoice    = 'detected';
    p.sizeFlipAa    = false;
    p.sizeFlipAaa   = false;
    annotatePair(p, scale, on);
  }
}

/**
 * The checks that depend on the text size: colour vision and cognitive, judged
 * against the AA threshold for large or small text.
 */
function sizeChecks(p, apca, maxSat, heightPx, large) {
  const required = thresholdsFor(large ? Infinity : 0).required;
  const pass = p.contrast >= required;
  const cvd = {};
  let risk = false;
  for (const type of CVD_DICHROMACIES) {
    const sim  = cvdPairContrast(p.fgHex, p.bgHex, type);
    const ok   = sim.contrast >= required;
    cvd[type]  = { fgHex: sim.fgHex, bgHex: sim.bgHex, contrast: sim.contrast, pass: ok };
    if (pass && !ok) risk = true;
  }
  const cognitive = cognitiveResult({ contrast: p.contrast, passAA: pass, heightPx, apcaLc: apca.lc, maxSat });
  return { cvd, cvdRisk: risk, cognitive };
}

/**
 * Fill every per-pair result from the pair's effective text size: the detected
 * size, or the one set by hand (`sizeChoice`). One source of truth: WCAG AA and
 * AAA, colour vision and cognitive are all judged exactly as if the detector
 * had returned that size. APCA and vestibular do not depend on size. The
 * `sizeFlip*` flags mark a result that passes only because of the choice.
 */
function annotatePair(p, scale, on) {
  const large = p.sizeChoice === 'detected' ? p.detectedLarge : p.sizeChoice === 'large';
  const t = thresholdsFor(large ? Infinity : 0);
  p.required    = t.required;
  p.requiredAaa = t.requiredAaa;
  p.pass        = p.contrast >= t.required;
  p.passAaa     = p.contrast >= t.requiredAaa;

  p.apca       = apcaResult(p.fgHex, p.bgHex);
  p.vestibular = vestibularResult(p.fgHex, p.bgHex);
  const heightPx = p.bboxes.length ? Math.min(...p.bboxes.map((b) => b.h)) / scale : 0;
  const now = sizeChecks(p, p.apca, p.vestibular.maxSat, heightPx, large);
  p.cvd       = now.cvd;
  p.cvdRisk   = now.cvdRisk;
  p.cognitive = now.cognitive;

  const d = thresholdsFor(p.detectedLarge ? Infinity : 0);
  const differs = large !== p.detectedLarge;
  const was = differs ? sizeChecks(p, p.apca, p.vestibular.maxSat, heightPx, p.detectedLarge) : now;
  const allPass = (c) => CVD_DICHROMACIES.every((k) => c.cvd[k].pass);
  p.sizeFlipAa        = p.pass && p.contrast < d.required;
  p.sizeFlipAaa       = p.passAaa && p.contrast < d.requiredAaa;
  p.sizeFlipCvd       = differs && allPass(now) && !allPass(was);
  p.sizeFlipCognitive = differs && was.cognitive.status === 'FAIL' && now.cognitive.status !== 'FAIL';
  p.overall = overallVerdict(p, on);
}

/**
 * Set whether one pair is judged as large or small text, by hand. Every result
 * that depends on size is recomputed from the chosen size, then the report's
 * roll-up is refreshed. Choosing the detected size again clears the override
 * (`sizeChoice` goes back to 'detected').
 *
 * @param {import('./schema.js').ReportData}  report
 * @param {import('./schema.js').ColourPair}  pair    one of report.colourPairs
 * @param {'detected'|'large'|'small'}        choice
 * @param {number} scale  image pixels per screen pixel (as for analyseImage)
 */
export function setPairSize(report, pair, choice, scale = 1) {
  const large = choice === 'detected' ? pair.detectedLarge : choice === 'large';
  pair.sizeChoice = large === pair.detectedLarge ? 'detected' : choice;
  const on = report.checks ?? CHECK_IDS;
  annotatePair(pair, scale, on);
  Object.assign(report, summariseReport(report.colourPairs, on, report.unchecked ?? []));
}

/** Key that identifies a pair across re-analysis, for keeping hand-set sizes. */
export const sizeKey = (p) => `${p.fgHex}|${p.bgHex}|${p.detectedLarge}`;

/**
 * Verdict, flag and detail sentence for a set of annotated pairs. Text that
 * could not be checked never leaves a pass standing.
 */
function summariseReport(colourPairs, on, unchecked) {
  const failures = colourPairs.filter((p) => pairFails(p, on));
  const verdict  = failures.length ? 'FAIL' : unchecked.length ? 'INCOMPLETE' : 'PASS';
  const minCr    = Math.min(...colourPairs.map((p) => p.contrast));
  const maxCr    = Math.max(...colourPairs.map((p) => p.contrast));
  const n       = colourPairs.length;
  const combos  = `colour combination${n === 1 ? '' : 's'}`;
  const failWord = failures.length === 1 ? 'fails' : 'fail';
  let detail;
  if (on.length < CHECK_IDS.length) {
    // Reduced run: no pass claim here. export/checks.js resultDetail() names the checks.
    detail = failures.length
      ? `${failures.length} of ${n} ${combos} ${failWord}`
      : `${n} ${combos}, none fail`;
  } else if (failures.length) {
    const worst = failures[0];
    detail = `${failures.length} of ${n} ${combos} ${failWord} WCAG 2.2 AA — `
           + `worst: ${worst.fgHex} on ${worst.bgHex} `
           + `at ${worst.contrast.toFixed(1)}:1 (required ${worst.required}:1)`;
  } else {
    detail = `${n === 1 ? 'The 1 colour combination passes' : `All ${n} ${combos} pass`} WCAG 2.2 AA `
           + `(range ${minCr.toFixed(1)}–${maxCr.toFixed(1)}:1)`;
  }
  return { verdict, flag: verdict === 'FAIL', detail };
}

// A box this tall (screen pixels) is a large line, whatever size its pieces
// read as: texture behind a title can pass for small glyphs.
const SMALL_LINE = 48;

// ── OCR filter ───────────────────────────────────────────────────────────────

/**
 * A line of text that runs up or down: twice as tall as wide, with three or more
 * letters or digits (one or two can be tall and level).
 */
const isUpright = (text, { w, h }) => h >= 2 * w && (text.match(/[\p{L}\p{N}]/gu) || []).length >= 3;

/**
 * Drop low-quality or degenerate OCR words before analysis.
 *   - no letter or digit at all (punctuation and symbols read from decoration)
 *   - confidence below 25 % (long words) or 50 % (short words)
 *   - bbox smaller than 4 × 4 px
 *
 * One letter or digit is enough: the OCR boxes are not joined into lines, so a
 * lone "3" or "£5" is a box of its own, and dropping it would hide its fail.
 *
 * @param {import('./schema.js').OcrWord[]} words
 * @returns {import('./schema.js').OcrWord[]}
 */
export function filterOcrDetections(words) {
  const out = [];
  for (const w of words) {
    const text = (w.text || '').trim();
    const alnum = (text.match(/[\p{L}\p{N}]/gu) || []).length;
    if (!alnum) continue;
    const minConf = alnum >= 6 ? 25 : 50;
    if (Math.trunc((w.score ?? 1) * 100) < minConf) continue;
    const b = w.bbox;
    if (!b || b.w < 4 || b.h < 4) continue;
    out.push({ ...w, text });
  }
  return out;
}

// ── Colour-pair merge ────────────────────────────────────────────────────────

/**
 * Collapse per-detection findings into unique ColourPairs.
 * Two findings merge when both FG and BG colour distances are below the
 * threshold and they are the same size class (same required ratio), so large
 * text can never pass on behalf of normal text. The pair always retains the
 * worst (lowest) contrast seen.
 *
 * @param {Object[]} findings
 * @param {number}   [threshold=25]
 * @returns {import('./schema.js').ColourPair[]}  Sorted worst-first.
 */
export function buildColourPairs(findings, threshold = 25) {
  const pairs = [];

  for (const f of findings) {
    let merged = false;
    for (const p of pairs) {
      if (
        f.required === p.required &&
        colourDistance(f.fgHex, p.fgHex) < threshold &&
        colourDistance(f.bgHex, p.bgHex) < threshold
      ) {
        const worse = f.contrast < p.contrast;
        if (worse) {
          p.contrast   = f.contrast;
          p.fgHex      = f.fgHex;
          p.bgHex      = f.bgHex;
          p.pass       = f.pass;
          p.passAaa    = f.passAaa;
          p.requiredAaa = f.requiredAaa;
        }
        // The worst box goes first: a results row shows bboxes[0] as its picture.
        if (f.uncertain) p.uncertain = true;
        p.examples[worse ? 'unshift' : 'push'](f.text);
        p.bboxes[worse ? 'unshift' : 'push'](f.bbox);
        merged = true;
        break;
      }
    }
    if (!merged) {
      pairs.push({
        fgHex:       f.fgHex,
        bgHex:       f.bgHex,
        contrast:    f.contrast,
        pass:        f.pass,
        required:    f.required,
        passAaa:     f.passAaa,
        requiredAaa: f.requiredAaa,
        ...(f.uncertain && { uncertain: true }),
        examples:    [f.text],
        bboxes:      [f.bbox]
      });
    }
  }

  // Deduplicate example words and cap at 6.
  for (const p of pairs) {
    const seen = new Set();
    const dedup = [];
    for (const e of p.examples) {
      const key = (e || '').trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      dedup.push(e);
      if (dedup.length >= 6) break;
    }
    p.examples = dedup;
  }

  pairs.sort((a, b) => a.contrast - b.contrast);
  return pairs;
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Run the full contrast analysis pipeline on a decoded image.
 *
 * @param {ImageData}                          imageData     Pixel data of the (resized) image
 * @param {import('./schema.js').OcrWord[]}    ocrDetections Raw OCR output from any adapter
 * @param {number}                             [scale=1]     imageData pixels per screen
 *   pixel: the resize factor from the original image, times the screenshot scale.
 * @param {string[]}                           [checks]      Which of CHECK_IDS to run; default all six.
 * @returns {import('./schema.js').ReportData}
 */
export function analyseImage(imageData, ocrDetections, scale = 1, checks = CHECK_IDS) {
  const on = normaliseChecks(checks);
  const all = ocrDetections || [];
  const words = splitWordsAtGaps(imageData, filterOcrDetections(all));

  const boxOf = ({ x, y, w, h }) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
  const readingOf = ({ x, y, w, h }) => worstStripContrast(imageData, x, y, w, h)?.solid;

  // No detected box leaves the verdict silently: it is judged, or listed here.
  const unchecked = [];
  const percent = (at, size) => Math.round((at / size) * 100);
  const cannotCheck = (text, bbox, reading) => unchecked.push({
    text,
    bbox,
    place:  placeOf(bbox, imageData),
    across: percent(bbox.x + bbox.w / 2, imageData.width),
    down:   percent(bbox.y + bbox.h / 2, imageData.height),
    ...(reading && { fgHex: reading.fgHex, bgHex: reading.bgHex })
  });

  // A box too unsure to be judged as text (it may be an icon) is let go only
  // when its colours would pass as small text at the strictest level run, and
  // that pass is not read from the stroke estimate.
  const needed = thresholdsFor(0)[on.includes('wcag-aaa') ? 'requiredAaa' : 'required'];
  for (const w of all) {
    if (!w.bbox || filterOcrDetections([w]).length) continue;
    const bbox = boxOf(w.bbox);
    const reading = readingOf(bbox);
    if (!(reading?.contrast >= needed) || reading.estimated) cannotCheck((w.text || '').trim(), bbox, reading);
  }

  const findings = [];
  for (const w of words) {
    const bbox = boxOf(w.bbox);
    // Text running up or down the image is measured turned on its side: the
    // strips and the glyph height both expect a level line.
    const [pixels, { x, y, w: wide, h }] = isUpright(w.text, bbox)
      ? uprightRegion(imageData, bbox) : [imageData, bbox];
    const result = worstStripContrast(pixels, x, y, wide, h)?.solid;
    if (!result) { cannotCheck(w.text, bbox); continue; }

    const { required, requiredAaa } = thresholdsFor(glyphHeight(pixels, x, y, wide, h, scale));
    // Rounded down: WCAG does not let 2.995 count as 3. The 1e-6 absorbs float
    // error, so 21 does not become 20.99.
    const cr = Math.floor(result.contrast * 100 + 1e-6) / 100;
    const small = required === thresholdsFor(0).required && h / scale < SMALL_LINE;
    findings.push({
      text: w.text,
      contrast: cr,
      fgHex:    result.fgHex,
      bgHex:    result.bgHex,
      bbox,
      required, requiredAaa,
      pass:     cr >= required,
      passAaa:  cr >= requiredAaa,
      // An estimate always counts. Against small text so do blur, and a pass
      // beside a much paler mark that may be text the reading left out.
      uncertain: !!(result.estimated || (small
        && (result.soft || (cr >= required && paleMarkApart(pixels, x, y, wide, h, result.bgRgb)))))
    });
  }

  if (findings.length === 0) {
    return {
      hasText: false, colourPairs: [], unchecked, checks: on, flag: false,
      verdict: unchecked.length ? 'INCOMPLETE' : 'NO_TEXT',
      detail:  unchecked.length ? 'No text could be checked' : 'No text detected by OCR'
    };
  }

  const colourPairs = buildColourPairs(findings);
  annotatePairs(colourPairs, scale, on);

  return {
    hasText: true, colourPairs, unchecked, checks: on,
    ...summariseReport(colourPairs, on, unchecked)
  };
}
