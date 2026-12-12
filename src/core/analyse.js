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
  colourDistance
} from './contrast.js';
import { splitWordsAtGaps } from './split-boxes.js';
import { cvdPairContrast } from './colour-vision.js';
import { apcaResult, vestibularResult, cognitiveResult } from './perceptual.js';

// Dichromacies whose contrast is recomputed per pair. Achromatopsia is
// omitted: it preserves luminance, so its WCAG ratio always equals the
// unmodified one.
const CVD_DICHROMACIES = ['deuteranopia', 'protanopia', 'tritanopia'];

/** Roll the individual checks of one pair into a single PASS/WARN/FAIL. */
function overallVerdict(p) {
  if (!p.pass || p.apca.status === 'FAIL' || p.vestibular.status === 'HIGH' || p.cognitive.status === 'FAIL')
    return 'FAIL';
  // 'HARSH' is not a FAIL but it is worth a review, so it raises the verdict
  // to WARN here to match the warning severity assigned by advancedStatus in
  // checks.js, keeping the top-level overall field consistent with the detail panel.
  if (p.apca.status === 'WARN' || p.vestibular.status === 'WARN' || p.cognitive.status === 'WARN' || p.cognitive.status === 'HARSH' || p.cvdRisk)
    return 'WARN';
  return 'PASS';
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
function annotatePairs(pairs, scale) {
  for (const p of pairs) {
    p.detectedLarge = p.required === thresholdsFor(Infinity).required;
    p.sizeChoice    = 'detected';
    p.sizeFlipAa    = false;
    p.sizeFlipAaa   = false;
    annotatePair(p, scale);
  }
}

/**
 * Fill every per-pair check. A hand-set text size changes only the WCAG AA and
 * AAA thresholds (set by the caller), so the colour vision, cognitive, APCA and
 * vestibular checks always use the DETECTED size's threshold and pass value:
 * a manual choice can never loosen them.
 */
function annotatePair(p, scale) {
  const detected = thresholdsFor(p.detectedLarge ? Infinity : 0);
  const detectedPass = p.contrast >= detected.required;
  const cvd = {};
  let risk = false;
  for (const type of CVD_DICHROMACIES) {
    const sim  = cvdPairContrast(p.fgHex, p.bgHex, type);
    const pass = sim.contrast >= detected.required;
    cvd[type]  = { fgHex: sim.fgHex, bgHex: sim.bgHex, contrast: sim.contrast, pass };
    if (detectedPass && !pass) risk = true;
  }
  p.cvd     = cvd;
  p.cvdRisk = risk;

  p.apca       = apcaResult(p.fgHex, p.bgHex);
  p.vestibular = vestibularResult(p.fgHex, p.bgHex);
  const heightPx = p.bboxes.length ? Math.min(...p.bboxes.map((b) => b.h)) / scale : 0;
  p.cognitive  = cognitiveResult({
    contrast: p.contrast,
    passAA:   detectedPass,
    heightPx,
    apcaLc:   p.apca.lc,
    maxSat:   p.vestibular.maxSat
  });
  p.overall = overallVerdict(p);
}

/**
 * Set whether one pair is judged as large or small text, by hand. Only the
 * thresholds change: colours and contrast are untouched. Every check that uses
 * a threshold is recomputed, then the report's roll-up is refreshed.
 * `sizeFlipAa` / `sizeFlipAaa` are true when the choice turns a detected-size fail into a pass.
 *
 * @param {import('./schema.js').ReportData}  report
 * @param {import('./schema.js').ColourPair}  pair    one of report.colourPairs
 * @param {'detected'|'large'|'small'}        choice
 * @param {number} scale  image pixels per screen pixel (as for analyseImage)
 */
export function setPairSize(report, pair, choice, scale = 1) {
  const large = choice === 'detected' ? pair.detectedLarge : choice === 'large';
  const t = thresholdsFor(large ? Infinity : 0);
  const d = thresholdsFor(pair.detectedLarge ? Infinity : 0);
  pair.sizeChoice  = choice;
  pair.required    = t.required;
  pair.requiredAaa = t.requiredAaa;
  pair.pass        = pair.contrast >= t.required;
  pair.passAaa     = pair.contrast >= t.requiredAaa;
  pair.sizeFlipAa  = pair.pass && pair.contrast < d.required;
  pair.sizeFlipAaa = pair.passAaa && pair.contrast < d.requiredAaa;
  annotatePair(pair, scale);
  Object.assign(report, summariseReport(report.colourPairs));
}

/** Key that identifies a pair across re-analysis, for keeping hand-set sizes. */
export const sizeKey = (p) => `${p.fgHex}|${p.bgHex}|${p.detectedLarge}`;

/** Verdict, flag and detail sentence for a set of annotated pairs. */
function summariseReport(colourPairs) {
  const failures = colourPairs.filter((p) => !p.pass);
  const verdict  = failures.length ? 'FAIL' : 'PASS';
  const minCr    = Math.min(...colourPairs.map((p) => p.contrast));
  const maxCr    = Math.max(...colourPairs.map((p) => p.contrast));
  let detail;
  if (failures.length) {
    const worst = failures[0];
    detail = `${failures.length}/${colourPairs.length} colour combination(s) fail WCAG 2.2 AA — `
           + `worst: ${worst.fgHex} on ${worst.bgHex} `
           + `at ${worst.contrast.toFixed(1)}:1 (required ${worst.required}:1)`;
  } else {
    detail = `All ${colourPairs.length} colour combination(s) pass `
           + `(range ${minCr.toFixed(1)}–${maxCr.toFixed(1)}:1)`;
  }
  return { verdict, flag: verdict === 'FAIL', detail };
}

// ── OCR filter ───────────────────────────────────────────────────────────────

/**
 * Drop low-quality or degenerate OCR words before analysis.
 *   - text length < 2 or fewer than 2 alphanumeric characters
 *   - confidence below 25 % (long words) or 50 % (short words)
 *   - bbox smaller than 4 × 4 px
 *
 * @param {import('./schema.js').OcrWord[]} words
 * @returns {import('./schema.js').OcrWord[]}
 */
export function filterOcrDetections(words) {
  const out = [];
  for (const w of words) {
    const text = (w.text || '').trim();
    if (text.length < 2) continue;
    const alnum = (text.match(/[\p{L}\p{N}]/gu) || []).length;
    if (alnum < 2) continue;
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
        if (f.contrast < p.contrast) {
          p.contrast   = f.contrast;
          p.fgHex      = f.fgHex;
          p.bgHex      = f.bgHex;
          p.pass       = f.pass;
          p.passAaa    = f.passAaa;
          p.requiredAaa = f.requiredAaa;
        }
        p.examples.push(f.text);
        p.bboxes.push(f.bbox);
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
 * @returns {import('./schema.js').ReportData}
 */
export function analyseImage(imageData, ocrDetections, scale = 1) {
  const words = splitWordsAtGaps(imageData, filterOcrDetections(ocrDetections || []));

  if (words.length === 0) {
    return {
      hasText: false, colourPairs: [],
      verdict: 'NO_TEXT', flag: false,
      detail: 'No text detected by OCR'
    };
  }

  const findings = [];
  for (const w of words) {
    const { x, y, w: bw, h: bh } = w.bbox;
    const box = [Math.round(x), Math.round(y), Math.round(bw), Math.round(bh)];
    const result = worstStripContrast(imageData, ...box)?.solid;
    if (!result) continue;

    const { required, requiredAaa } = thresholdsFor(glyphHeight(imageData, ...box, scale));
    // Rounded down: WCAG does not let 2.995 count as 3. The 1e-6 absorbs float
    // error, so 21 does not become 20.99.
    const cr = Math.floor(result.contrast * 100 + 1e-6) / 100;
    findings.push({
      text: w.text,
      contrast: cr,
      fgHex:    result.fgHex,
      bgHex:    result.bgHex,
      bbox:     { x: Math.round(x), y: Math.round(y), w: Math.round(bw), h: Math.round(bh) },
      required, requiredAaa,
      pass:     cr >= required,
      passAaa:  cr >= requiredAaa
    });
  }

  if (findings.length === 0) {
    return {
      hasText: false, colourPairs: [],
      verdict: 'NO_TEXT', flag: false,
      detail: 'No text detected by OCR'
    };
  }

  const colourPairs = buildColourPairs(findings);
  annotatePairs(colourPairs, scale);

  return {
    hasText: true, colourPairs,
    ...summariseReport(colourPairs)
  };
}
