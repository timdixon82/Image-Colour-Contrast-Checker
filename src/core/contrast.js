/**
 * Pure WCAG 2.2 contrast math.
 * No DOM, no browser APIs — safe to run in Node, workers, or the browser.
 *
 * @module core/contrast
 */

// sRGB linearisation per IEC 61966-2-1 (threshold 0.04045).
export function linearise(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

// Pre-computed look-up table for the pixel loop hot path.
const LIN_LUT = new Float64Array(256);
for (let i = 0; i < 256; i++) LIN_LUT[i] = linearise(i);

/** Relative luminance from integer 0–255 RGB channels. */
export function luminance(r, g, b) {
  return 0.2126 * LIN_LUT[r] + 0.7152 * LIN_LUT[g] + 0.0722 * LIN_LUT[b];
}

/** Relative luminance from float RGB (rounds to nearest integer first). */
export function luminanceFloat(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return luminance(clamp(r), clamp(g), clamp(b));
}

/** WCAG contrast ratio between two relative luminance values. */
export function wcagContrast(l1, l2) {
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/** Parse a 6-digit hex colour string to [r, g, b] integers. */
export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16)
  ];
}

/** Encode integer RGB to uppercase hex string with leading #. */
export function rgbToHex(r, g, b) {
  const c = (n) => Math.max(0, Math.min(255, Math.round(n)))
    .toString(16).padStart(2, '0').toUpperCase();
  return '#' + c(r) + c(g) + c(b);
}

/** Euclidean distance between two hex colour strings. */
export function colourDistance(h1, h2) {
  const [r1, g1, b1] = hexToRgb(h1);
  const [r2, g2, b2] = hexToRgb(h2);
  const dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * 1-D k-means with k=2.
 * Initialises from the 25th/75th percentile values and iterates to
 * fixed-point. Returns [dark, light] centroids, or null for < 4 values.
 * @param {ArrayLike<number>} values
 * @returns {[number, number]|null}
 */
export function kmeans2(values) {
  if (!values || values.length < 4) return null;

  const sv = Float64Array.from(values).sort();
  const n  = sv.length;
  let c0 = sv[Math.floor(n * 0.25)];
  let c1 = sv[Math.floor(n * 0.75)];
  if (c0 === c1) c1 = c0 + 1e-9;

  for (let iter = 0; iter < 60; iter++) {
    let s0 = 0, s1 = 0, n0 = 0, n1 = 0;
    for (let i = 0; i < n; i++) {
      const v = sv[i];
      if (Math.abs(v - c1) < Math.abs(v - c0)) { s1 += v; n1++; }
      else                                      { s0 += v; n0++; }
    }
    const nc0 = n0 ? s0 / n0 : c0;
    const nc1 = n1 ? s1 / n1 : c1;
    if (Math.abs(nc0 - c0) < 1e-7 && Math.abs(nc1 - c1) < 1e-7) { c0 = nc0; c1 = nc1; break; }
    c0 = nc0; c1 = nc1;
  }

  if (c0 > c1) { const t = c0; c0 = c1; c1 = t; }
  return [c0, c1];
}

// Thresholds for isTextLike. All are relative to the cluster separation or to
// the strip size, so faint text is judged by its shape and never by its
// absolute contrast.
//
//   BAND         0.15  hysteresis half-band as a share of separation.
//   LINE_CHANGES 2     bg, stroke, bg: the minimum for a stroke crossing.
//   LINE_SHARE   0.20  share of rows AND of columns that must be stroke-like.
//   MIN_MINORITY 0.02  smaller cluster must hold at least this share of pixels.
//   MAX_CORE     0.35  at most this share of the minority pixels may have their
//                      whole (2R+1) square inside the cluster, R = strip height
//                      / CORE_DIV (18), at least 1 px. Strokes are thin; a
//                      ribbon is a wide blob.
//   MAX_SPREAD   0.40  std dev of the minority cluster's luminance as a share
//                      of the separation. A stroke is one solid colour.
//   MIN_RUN      0.25  longest unbroken vertical run of minority pixels, as a
//                      share of the strip height: a glyph has a stem or a
//                      curve at least this tall ...
//   COMPACT      0.50  ... or the run is at least this share of the rows the
//                      minority pixels occupy at all: a full stop or comma is
//                      short but is one compact blob, whereas a thin line
//                      crossing at a slope touches many rows with a short run
//                      in each.
//
// Why each rule exists, from per-strip numbers on a real chart screenshot
// (dark labels on flat panels, gradient ribbons between them; fixtures in
// src/core/__fixtures__). Real text strips (35 kept): smaller line share 0.22
// to 0.9, core 0.00 to 0.29, spread 0.09 to 0.32. Ribbon strips
// the first version wrongly kept:
//   - ribbon edges with one axis only (row share 0.00 to 0.08, or column
//     share 0.04): rejected by requiring BOTH axes. A glyph has strokes
//     across its rows and its columns; a one-pixel-wide ribbon edge has them
//     in one direction only. (The first version accepted either axis.)
//   - wide ribbon blobs against a dark panel (core 0.43 to 0.64): rejected by
//     MAX_CORE (real strips reach 0.29, so that margin is small).
//   - a hard panel edge plus gradient (spread 0.52 to 0.53): rejected by
//     MAX_SPREAD; the minority "cluster" is a mixture, not one colour.
// Second round, same chart, boxes "kWh GRID" and "24.69% 63.33 kWh": a thin
// (2 to 3 px) ribbon edge line crossing the dark gap between panels, faint
// (separation 0.05 to 0.08) but with crossings on both axes, one solid colour
// and no core, so every rule above accepted it (1.71 and 1.56 reported). What
// separates it is its direction: it runs across the strip at a shallow slope,
// so its longest vertical run is 0.10 to 0.21 of the strip height and only
// 0.20 to 0.36 of the rows it occupies. Real text strips (including the
// genuinely faint "63.33 kWh" at separation 0.06) have a longest run of 0.30
// to 1.00 of the strip height. Dots and commas fail the height test but their
// run fills their own rows (ratio near 1), so the COMPACT alternative keeps
// them: a first version without it made a punctuation-only box pass in 40 more
// steep-ramp sweep cases. Not hardened further: a near-vertical edge line
// would still pass.
// Sharpness of steps relative to the separation was measured too and did not
// separate them (ribbon edges are as crisp as glyph edges), so it is not used.
const BAND = 0.15;
const LINE_CHANGES = 2;
const LINE_SHARE = 0.20;
const MIN_MINORITY = 0.02;
const MAX_CORE = 0.35;
const CORE_DIV = 18;
const MAX_SPREAD = 0.40;
const MIN_RUN = 0.25;
const COMPACT = 0.50;

/**
 * Does a region's dark/light split look like text rather than a smooth ramp,
 * a single hard edge, or a gradient ribbon? Labels each pixel dark or light
 * with hysteresis (a Schmitt trigger, so noise on a ramp makes no fake
 * transitions), then requires all of:
 *   1. stroke crossings (background, stroke, background) on enough rows AND
 *      enough columns;
 *   2. a minority cluster that is thin (little of it survives erosion);
 *   3. a minority cluster of one solid colour (small luminance spread);
 *   4. a stem, curve or compact mark: a vertical run of minority pixels at
 *      least MIN_RUN of the strip height, or at least COMPACT of the rows the
 *      minority pixels occupy (a shallow thin line has neither).
 *
 * @param {Float64Array} lums    Row-major luminance, rw * rh values
 * @param {number} rw
 * @param {number} rh
 * @param {number} cDark         Dark k-means centre
 * @param {number} cLight        Light k-means centre
 * @returns {boolean}
 */
export function isTextLike(lums, rw, rh, cDark, cLight) {
  const sep = cLight - cDark;
  const mid = (cDark + cLight) / 2;
  const lo = mid - BAND * sep;
  const hi = mid + BAND * sep;

  /**
   * Hysteresis-label every line along one axis. Returns the share of lines
   * with a stroke crossing and, when `labels` is given, writes the labels.
   */
  const scan = (lines, len, lineStride, step, labels) => {
    let strokeLines = 0;
    for (let l = 0; l < lines; l++) {
      let i = l * lineStride;
      let state = lums[i] >= mid;
      let changes = 0;
      for (let k = 0; k < len; k++, i += step) {
        const v = lums[i];
        if (state ? v < lo : v > hi) { state = !state; changes++; }
        if (labels) labels[i] = state ? 1 : 0;
      }
      if (changes >= LINE_CHANGES) strokeLines++;
    }
    return strokeLines / lines;
  };

  const n = rw * rh;
  const labels = new Uint8Array(n);
  const rowShare = scan(rh, rw, rw, 1, labels);
  let light = 0;
  for (let i = 0; i < n; i++) light += labels[i];
  const minLabel = light <= n - light ? 1 : 0;
  if (Math.min(light, n - light) / n < MIN_MINORITY) return false;
  if (rowShare < LINE_SHARE) return false;
  if (scan(rw, rh, 1, rw) < LINE_SHARE) return false;

  // Spread of the minority cluster's luminance.
  let count = 0, sum = 0, sumSq = 0;
  for (let i = 0; i < n; i++) {
    if (labels[i] !== minLabel) continue;
    count++; sum += lums[i]; sumSq += lums[i] * lums[i];
  }
  const mean = sum / count;
  if (Math.sqrt(Math.max(0, sumSq / count - mean * mean)) / sep > MAX_SPREAD) return false;

  // Longest vertical run of the minority cluster, and how many rows it occupies.
  let longest = 0;
  const occupied = new Uint8Array(rh);
  for (let x = 0; x < rw; x++) {
    let run = 0;
    for (let y = 0; y < rh; y++) {
      if (labels[y * rw + x] === minLabel) {
        run++;
        occupied[y] = 1;
        if (run > longest) longest = run;
      } else {
        run = 0;
      }
    }
  }
  const rows = occupied.reduce((a, v) => a + v, 0);
  if (longest < MIN_RUN * rh && longest < COMPACT * rows) return false;

  return coreShare(labels, rw, rh, minLabel, count) <= MAX_CORE;
}

/**
 * Share of the `which`-labelled pixels whose whole (2R+1) square is also
 * `which`, R = strip height / CORE_DIV (at least 1 px). Strokes are thin and
 * have few such pixels; a card, pill or ribbon is a blob and has most of them.
 *
 * @param {Uint8Array} labels  one label per pixel
 * @param {number} rw
 * @param {number} rh
 * @param {number} which       the label to measure
 * @param {number} count       how many pixels carry that label
 * @returns {number}
 */
function coreShare(labels, rw, rh, which, count) {
  const R = Math.max(1, Math.round(rh / CORE_DIV));
  let core = 0;
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      if (labels[y * rw + x] !== which) continue;
      let deep = true;
      for (let dy = -R; dy <= R && deep; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= rh) continue;
        for (let dx = -R; dx <= R; dx++) {
          const xx = x + dx;
          if (xx >= 0 && xx < rw && labels[yy * rw + xx] !== which) { deep = false; break; }
        }
      }
      if (deep) core++;
    }
  }
  return core / count;
}

/**
 * Contrast result for a single image region.
 * @typedef {Object} RegionResult
 * @property {number} contrast
 * @property {string} fgHex
 * @property {string} bgHex
 * @property {number[]} fgRgb
 * @property {number[]} bgRgb
 * @property {RegionResult} [solid]  The reading to report and judge: the solid
 *           ink colour where there is one, otherwise the same values. The outer
 *           fields (cluster means) only drive the strip rules.
 * @property {boolean} [estimated]  `solid` only: read from the stroke centres
 * @property {boolean} [soft]       `solid` only: blurred or thin text, see isSoft
 */

/**
 * Sample a rectangular region of an ImageData and return the WCAG contrast
 * ratio between the text (minority pixel cluster) and background (majority).
 * Expands the region by 2 px on every side to capture anti-aliasing fringe.
 * Where the ink has a solid colour, `solid` carries it (see solidInk).
 * Returns null for regions that are too small or near-uniform (no real text).
 *
 * @param {ImageData} imageData
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @returns {RegionResult|null}
 */
export function regionContrast(imageData, x, y, w, h) {
  const m = measureRegion(imageData, x, y, w, h, false);
  return m ? { ...m.result, solid: m.read() } : null;
}

/**
 * Shared body of regionContrast. When `checkShape` is true it also reports
 * whether the region's two clusters are arranged like text (see isTextLike).
 * The flag stays internal so RegionResult keeps its shape.
 *
 * `inkCore` (only with `wantCore`) is how much of the ink cluster is solid
 * blob rather than stroke, see coreShare.
 *
 * There are two readings. `result` is the plain mean of the ink cluster (the
 * bands, `bandInk`, use its BAND_SHARE strongest part). It decides which strips
 * count as text and which of them wins, because those rules were measured on it.
 * The mean mixes in anti-aliased edges and under-reports contrast, so `read()`,
 * the reading that is reported and judged, uses the solid ink colour (see
 * solidInk) when there is one and it gives more contrast, and `result`
 * otherwise.
 *
 * @returns {{ result: RegionResult, read: () => RegionResult, textLike: boolean, inkShare: number, inkLighter: boolean, inkCore: number }|null}
 */
function measureRegion(imageData, x, y, w, h, checkShape, wantCore = false, bandInk = false) {
  const W = imageData.width, H = imageData.height;
  const data = imageData.data;

  const x1 = Math.max(0, x - 2), y1 = Math.max(0, y - 2);
  const x2 = Math.min(W, x + w + 2), y2 = Math.min(H, y + h + 2);
  const rw = x2 - x1, rh = y2 - y1;
  if (rw < 4 || rh < 4) return null;

  const lums = new Float64Array(rw * rh);
  let i = 0;
  for (let yy = y1; yy < y2; yy++) {
    const rowStart = yy * W;
    for (let xx = x1; xx < x2; xx++) {
      const off = (rowStart + xx) * 4;
      lums[i++] = 0.2126 * LIN_LUT[data[off]]
                + 0.7152 * LIN_LUT[data[off + 1]]
                + 0.0722 * LIN_LUT[data[off + 2]];
    }
  }

  const c = kmeans2(lums);
  if (!c) return null;
  const [cDark, cLight] = c;

  // Skip near-uniform regions — prevents false positives where OCR strips
  // land on pure background and k-means splits anti-aliasing noise.
  if (cLight - cDark < 0.02) return null;

  let r0 = 0, g0 = 0, b0 = 0, n0 = 0;
  let r1 = 0, g1 = 0, b1 = 0, n1 = 0;
  const side = wantCore ? new Uint8Array(rw * rh) : null;
  i = 0;
  for (let yy = y1; yy < y2; yy++) {
    const rowStart = yy * W;
    for (let xx = x1; xx < x2; xx++) {
      const off = (rowStart + xx) * 4;
      const v = lums[i++];
      if (Math.abs(v - cLight) < Math.abs(v - cDark)) {
        r1 += data[off]; g1 += data[off + 1]; b1 += data[off + 2]; n1++;
        if (side) side[i - 1] = 1;
      } else {
        r0 += data[off]; g0 += data[off + 1]; b0 += data[off + 2]; n0++;
      }
    }
  }

  const mean0 = n0 ? [r0 / n0, g0 / n0, b0 / n0] : [0, 0, 0];
  const mean1 = n1 ? [r1 / n1, g1 / n1, b1 / n1] : [255, 255, 255];

  // Text = minority cluster; background = majority.
  const inkSide = (n0 <= n1) ? 0 : 1;
  const meanInk = inkSide ? mean1 : mean0;
  const bgRgb = inkSide ? mean0 : mean1;
  const inkLum = inkSide ? cLight : cDark;
  const bgLum = inkSide ? cDark : cLight;
  const pair = (fgRgb, bg = bgRgb) => ({
    contrast: wcagContrast(luminanceFloat(...fgRgb), luminanceFloat(...bg)),
    fgHex: rgbToHex(...fgRgb),
    bgHex: rgbToHex(...bg),
    fgRgb,
    bgRgb: bg
  });

  const result = pair((bandInk && deepestInk(data, lums, x1, y1, rw, rh, W, inkLum, bgLum)) || meanInk);

  return {
    result,
    left: x1,
    right: x2,
    solidColour: () => solidInk(data, lums, x1, y1, rw, rh, W, inkLum, bgLum, bgRgb),
    read: () => {
      const ink = solidInk(data, lums, x1, y1, rw, rh, W, inkLum, bgLum, bgRgb);
      const solid = ink && pair(ink, flatBackground(data, lums, x1, y1, rw, rh, W, inkLum, bgLum, bgRgb));
      return solid && solid.contrast > result.contrast ? solid : result;
    },
    reaches: (rgb) => inkAt(data, lums, x1, y1, rw, rh, W, inkLum, bgLum, rgb, WINDOW * rgbDist(rgb, bgRgb)),
    textLike: checkShape ? isTextLike(lums, rw, rh, cDark, cLight) : false,
    // Share of the region the minority (ink) cluster covers, and whether that
    // ink is the lighter of the two clusters. Used by thinBrightLine.
    inkShare: Math.min(n0, n1) / (n0 + n1),
    inkLighter: n1 < n0,
    inkCore: side ? coreShare(side, rw, rh, n1 < n0 ? 1 : 0, Math.min(n0, n1)) : 0
  };
}

// For solidInk. WINDOW and RAMP_STEP are shares of the ink's full depth (its
// RGB distance from the background). SOLID_INK is the share of the ink cluster
// that must have one colour. Measured on Arial of known colour, and on made-up
// gradients and noise (contrast.ink.test.js). At SOLID_INK 0.2 or RAMP_STEP 0.1, heavy noise could lift
// a failing colour over a threshold more often.
const WINDOW = 0.1;
const RAMP_STEP = 0.15;
const SOLID_INK = 0.3;

// Right, down and the two diagonals: each with its opposite makes a line through
// a pixel.
const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]];

/** Share of the ink cluster within `tolerance` (RGB distance) of one colour. */
function inkAt(data, lums, x1, y1, rw, rh, W, inkLum, bgLum, rgb, tolerance) {
  let ink = 0, near = 0, i = 0;
  for (let y = y1; y < y1 + rh; y++) {
    for (let x = x1; x < x1 + rw; x++, i++) {
      if (Math.abs(lums[i] - inkLum) >= Math.abs(lums[i] - bgLum)) continue;
      ink++;
      const o = (y * W + x) * 4;
      if (rgbDist([data[o], data[o + 1], data[o + 2]], rgb) <= tolerance) near++;
    }
  }
  return ink ? near / ink : 0;
}

/**
 * The solid colour of the ink, or null when it has none.
 *
 * An anti-aliased edge pixel sits on a ramp: one neighbour is clearly closer to
 * the background and the opposite one clearly further from it. Those pixels are
 * set aside. Among the rest, the colour is the one that at least SOLID_INK of
 * the whole ink cluster shares (within WINDOW). If two colours qualify, the one
 * nearer the background wins, so pale text is not hidden by a dark shadow or by
 * darker text beside it. A gradient or very noisy ink has no such colour.
 *
 * shortcut: a pale part under SOLID_INK of the ink, or 1 px wide between the
 * background and a darker colour (it looks like an edge), is not seen. Needs
 * per-stroke segmentation if that matters.
 *
 * @returns {number[]|null}  [r, g, b]
 */
function solidInk(data, lums, x1, y1, rw, rh, W, inkLum, bgLum, bg) {
  const H = data.length / 4 / W;
  const depthAt = (x, y) => {
    const o = (y * W + x) * 4;
    return Math.hypot(data[o] - bg[0], data[o + 1] - bg[1], data[o + 2] - bg[2]);
  };

  const ink = [];
  let i = 0;
  for (let y = y1; y < y1 + rh; y++) {
    for (let x = x1; x < x1 + rw; x++, i++) {
      const v = lums[i];
      if (Math.abs(v - inkLum) < Math.abs(v - bgLum)) ink.push({ x, y, depth: depthAt(x, y) });
    }
  }
  if (ink.length < 4) return null;
  ink.sort((a, b) => a.depth - b.depth);
  // The 98th percentile, so a few stray pixels do not set the scale.
  const full = ink[Math.floor((ink.length - 1) * 0.98)].depth;
  const step = full * RAMP_STEP;

  const flat = ink.filter(({ x, y, depth }) => !DIRECTIONS.some(([dx, dy]) => {
    if (x - dx < 0 || x + dx >= W || y - Math.abs(dy) < 0 || y + Math.abs(dy) >= H) return false;
    const before = depthAt(x - dx, y - dy) - depth;
    const after = depthAt(x + dx, y + dy) - depth;
    return (before > step && after < -step) || (before < -step && after > step);
  }));

  // ends[s]: one past the last pixel within WINDOW of pixel s.
  const ends = [];
  for (let s = 0, e = 0; s < flat.length; s++) {
    while (e < flat.length && flat[e].depth <= flat[s].depth + full * WINDOW) e++;
    ends.push(e);
  }
  const size = (s) => ends[s] - s;
  const need = Math.max(4, ink.length * SOLID_INK);
  const first = ends.findIndex((_, s) => size(s) >= need);
  if (first < 0) return null;
  // The first window to qualify may only clip the colour: take the fullest one
  // that starts within it.
  let best = first;
  for (let s = first + 1; s < ends[first]; s++) if (size(s) > size(best)) best = s;

  // The median, so the few part-covered pixels in the window do not pull the
  // colour towards the background.
  const colours = flat.slice(best, ends[best]).map(({ x, y }) => (y * W + x) * 4);
  return [0, 1, 2].map((c) => colours.map((o) => data[o + c]).sort((a, b) => a - b)[colours.length >> 1]);
}

// A background is flat when FLAT_SHARE of it is within FLAT_STEP (RGB distance,
// about 3 grey levels) of its median. The rest is then the faint edges of glyphs.
// A gradient or a second shade covering more than a quarter is not flat.
const FLAT_SHARE = 0.75;
const FLAT_STEP = 6;

/**
 * The background colour without the faint anti-aliased pixels that pull its mean
 * towards the ink: the median of the background cluster when that is flat,
 * otherwise the mean.
 * @returns {number[]}  [r, g, b]
 */
function flatBackground(data, lums, x1, y1, rw, rh, W, inkLum, bgLum, mean) {
  const offsets = [];
  let i = 0;
  for (let y = y1; y < y1 + rh; y++) {
    for (let x = x1; x < x1 + rw; x++, i++) {
      if (Math.abs(lums[i] - inkLum) >= Math.abs(lums[i] - bgLum)) offsets.push((y * W + x) * 4);
    }
  }
  const median = [0, 1, 2].map((c) => offsets.map((o) => data[o + c]).sort((a, b) => a - b)[offsets.length >> 1]);
  const near = offsets.filter((o) => rgbDist([data[o], data[o + 1], data[o + 2]], median) <= FLAT_STEP);
  return near.length >= offsets.length * FLAT_SHARE ? median : mean;
}

/**
 * The ink colour of a region measured from its strongest pixels: the BAND_SHARE
 * of the ink cluster that lies furthest (in luminance) from the background
 * cluster. Anti-aliased edge pixels sit between ink and background, so the
 * plain cluster mean is lighter than the stroke; at reduced scale most pixels
 * of a thin stroke are edge pixels.
 * @returns {number[]|null}  [r, g, b], or null when the cluster is too small
 */
function deepestInk(data, lums, x1, y1, rw, rh, W, inkLum, bgLum) {
  const px = [];
  let i = 0;
  for (let yy = y1; yy < y1 + rh; yy++) {
    for (let xx = x1; xx < x1 + rw; xx++, i++) {
      const v = lums[i];
      if (Math.abs(v - inkLum) < Math.abs(v - bgLum)) px.push([Math.abs(v - bgLum), (yy * W + xx) * 4]);
    }
  }
  if (px.length < 4) return null;
  px.sort((a, b) => b[0] - a[0]);
  const n = Math.max(1, Math.ceil(px.length * BAND_SHARE));
  let r = 0, g = 0, b = 0;
  for (let k = 0; k < n; k++) { const o = px[k][1]; r += data[o]; g += data[o + 1]; b += data[o + 2]; }
  return [r / n, g / n, b / n];
}

/**
 * Split a bounding box into narrow vertical strips (~one character wide at
 * 60 % of cap height) and return the text strip with the lowest contrast.
 * This ensures each letter in a word is individually sampled. `solid` is the
 * lowest solid reading of any of those strips, which need not be the same one.
 *
 * Only strips that look like text (see isTextLike) compete, so a stretch of
 * plain background between words cannot win. If no strip looks like text the
 * box is measured whole. When that whole-box reading is itself a card against
 * a gap rather than text (see isSolidBlob), the box is also tried as
 * overlapping horizontal bands (see BAND_HEIGHT), so text with a card edge or
 * a gap under it is found; a band reading replaces the whole-box one only when
 * it is clearly lower (BAND_MARGIN), so the retry can only add a failure, never
 * hide one, and a half-covered stroke cannot pass as one. If nothing
 * can be measured it falls back to the lowest of all strips, so a real failure
 * is never silenced.
 *
 * @param {ImageData} imageData
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {{ dropRibbonLines?: boolean, bands?: boolean }} [options]
 *        `dropRibbonLines: false` keeps every text-like strip, and
 *        `bands: false` skips the band retry. Together they give the behaviour
 *        before work item 020 follow-up; tests use that as the baseline a
 *        change must not make worse.
 * @returns {RegionResult|null}
 */
export function worstStripContrast(imageData, x, y, w, h, { dropRibbonLines = true, bands = true } = {}) {
  const first = textStrips(imageData, x, y, w, h, dropRibbonLines);
  const worstOf = (list) =>
    list.reduce((worst, m) => (m.result.contrast < worst.result.contrast ? m : worst), list[0]);
  const report = (list) => ({
    ...worstOf(list).result,
    solid: worstReading(list, (colour, bg) => darkTextOnly(imageData, x, y, w, h, colour, bg))
  });
  // `strips` are the box's text strips: none, when it was read some other way.
  const flagSoft = (read, strips = []) => {
    if (isSoft(imageData, x, y, w, h, read.solid, strips)) read.solid = { ...read.solid, soft: true };
    return read;
  };
  if (first.text.length) {
    const read = report(first.text);
    if (read.solid.contrast < CORE_ONLY_BELOW && first.text.every((m) => m.result.contrast >= CORE_FLOOR) && !first.all.some((m) => m.solidColour())) {
      const core = strokeCore(imageData, x, y, w, h, read.solid);
      if (core) read.solid = { ...core, estimated: true };
    }
    return flagSoft(read, first.text);
  }

  const whole = measureRegion(imageData, x, y, w, h, false, true);
  const bandH = Math.round(h * BAND_HEIGHT);
  if (bands && whole && isSolidBlob(whole, w, h) && bandH >= MIN_BAND) {
    const seen = [];
    BAND_STARTS.forEach((start, band) => {
      const by = y + Math.round(h * start);
      for (const m of textStrips(imageData, x, by, w, Math.min(bandH, y + h - by), dropRibbonLines, true).text) {
        seen.push({ m, band });
      }
    });
    // A pair that shows only in the lowest band is the top edge of text that
    // lies mostly below the box (a box set a few pixels high at reduced scale),
    // not text in the box: leave that to the box that holds it.
    const last = BAND_STARTS.length - 1;
    const found = seen
      .filter(({ m, band }) => band < last || seen.some((o) => o.band < last && pairRelation(o.m.result, m.result)))
      .map(({ m }) => m);
    if (found.length && worstOf(found).result.contrast < whole.result.contrast - BAND_MARGIN) return flagSoft(report(found));
  }

  if (whole) return flagSoft(report([whole]));
  return first.all.length ? flagSoft(report(first.all)) : null;
}

// For isSoft. Measured on the sweep renderings: of single-colour boxes read
// more than a quarter out, 94 in 100 are soft; of crisp ones read within a
// tenth, 1 in 129.
const SOFT_PEAK = 1.2;

/**
 * Is the measured colour unreliable because the text is blurred or very thin?
 * The box then holds pixels well past the reading (its 98th percentile of
 * contrast is SOFT_PEAK times it) and its strips do not all have a solid
 * colour. Whether the text is also small is the caller's question.
 */
function isSoft(imageData, x, y, w, h, { bgRgb, fgRgb, contrast }, strips) {
  if (strips.length && strips.every((m) => m.solidColour())) return false;
  const { data, width, height } = imageData;
  const bgLum = luminanceFloat(...bgRgb);
  const towards = luminanceFloat(...fgRgb) < bgLum ? -1 : 1;
  const inked = [];
  for (let yy = Math.max(0, y); yy < Math.min(height, y + h); yy++) {
    for (let xx = Math.max(0, x); xx < Math.min(width, x + w); xx++) {
      const o = (yy * width + xx) * 4;
      const rgb = [data[o], data[o + 1], data[o + 2]];
      const lum = luminanceFloat(...rgb);
      if (towards * (lum - bgLum) > 0 && rgbDist(rgb, bgRgb) > INK_STEP) inked.push(wcagContrast(lum, bgLum));
    }
  }
  inked.sort((a, b) => a - b);
  return inked.length > 0 && inked[Math.floor((inked.length - 1) * 0.98)] >= SOFT_PEAK * contrast;
}

// A strip of small text often has no solid colour (every pixel of a thin stroke
// is part covered), so it reads as the mean of its ink, far lighter than the
// text. Such a strip is left out only on evidence that it is a darker colour read
// badly: SOLID_STRIPS other strips of the box read that darker solid colour on the
// same background, the strip's own ink reaches it on NEAR_INK of its pixels, and
// so does every letter-sized piece under the strip (see darkTextOnly). Without
// all of that the strip is judged. Small dark text measured 0.23 to 0.53. The
// darker colour must also give CLEARLY times the contrast: with less between
// them, noise alone can reach it.
// shortcut: a grey character touching a dark one inside the same half-height
// piece, and nowhere else in the box, is not judged. Needs glyph segmentation.
const NEAR_INK = 0.15;
const SOLID_STRIPS = 2;
const CLEARLY = 1.5;
// RGB distance from the background from which a pixel counts as ink.
const INK_STEP = 20;
// Share of a piece's inked rows that must reach the dark colour: a line under or
// through pale letters touches only a few.
const DARK_ROWS = 0.4;
// Share of a piece's ink that must be dark or next to a dark pixel: the soft
// edges of a dark letter are, the body of a pale letter beside a mark is not.
const TOUCHING = 0.9;

/**
 * Which stretches of a box hold nothing but text of `colour`, however thin?
 * An underline, divider, border or ribbon can carry a dark colour into the ink
 * of pale text, so the box is checked twice. A run of the colour wider than the
 * box is tall is a line or a fill, not a letter: then nowhere counts. Otherwise
 * the inked columns are cut into pieces (see inkPieces), and a piece counts when
 * the colour is on NEAR_INK of its ink and DARK_ROWS of its inked rows. Pale
 * letters fail that, so their strips stay judged.
 *
 * @returns {(left: number, right: number) => boolean}
 */
function darkTextOnly(imageData, x, y, w, h, colour, bg) {
  const near = WINDOW * rgbDist(colour, bg);
  const { x1, pale } = inkPieces(imageData, x, y, w, h, {
    isInk: (rgb) => rgbDist(rgb, bg) > INK_STEP,
    isDark: (rgb) => rgbDist(rgb, colour) <= near,
    reach: 1,
    touching: TOUCHING
  });
  return (left, right) => !pale.subarray(left - x1, right - x1).includes(1);
}

/**
 * Cut a box's inked columns into pieces up to half the box height wide, and mark
 * the columns of every piece that is not held by dark ink: too few dark pixels
 * (NEAR_INK), dark in too few rows (DARK_ROWS) or too much ink further than
 * `reach` pixels from a dark one (`touching`). A run of dark wider than the box
 * is tall marks every column. With `edges`, the edges of neighbouring shapes
 * are not counted as ink (see dropEdgeShapes).
 *
 * @returns {{ x1: number, pale: Uint8Array }}  one flag per column from x1
 */
function inkPieces(imageData, x, y, w, h, { isInk, isDark, reach, touching, edges = false }) {
  const { data, width, height } = imageData;
  const x1 = Math.max(0, x - 2), x2 = Math.min(width, x + w + 2);
  const y1 = Math.max(0, y - 2), y2 = Math.min(height, y + h + 2);
  const wide = x2 - x1;
  const dark = new Uint8Array(wide * (y2 - y1));
  const ink = new Uint8Array(dark.length);
  const pale = new Uint8Array(wide);
  for (let i = 0, run = 0; i < dark.length; i++) {
    const o = ((y1 + Math.floor(i / wide)) * width + x1 + (i % wide)) * 4;
    const rgb = [data[o], data[o + 1], data[o + 2]];
    if (i % wide === 0) run = 0;
    ink[i] = isInk(rgb) ? 1 : 0;
    dark[i] = isDark(rgb) ? 1 : 0;
    run = dark[i] ? run + 1 : 0;
    if (run > h) return { x1, pale: pale.fill(1) };
  }
  /** Is there a dark pixel within `reach` pixels of pixel `i`? */
  const byDark = (i) => {
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const column = (i % wide) + dx;
        if (column >= 0 && column < wide && dark[i + dy * wide + dx]) return true;
      }
    }
    return false;
  };
  if (edges) dropEdgeShapes(ink, wide, byDark);
  const columns = Array.from({ length: wide }, () => ({ ink: 0, dark: 0, touching: 0, rows: [], darkRows: [] }));
  for (let i = 0; i < dark.length; i++) {
    const column = columns[i % wide], row = Math.floor(i / wide);
    if (ink[i]) { column.ink++; column.rows.push(row); if (byDark(i)) column.touching++; }
    if (dark[i]) { column.dark++; column.darkRows.push(row); }
  }
  const widest = Math.max(1, Math.round(h / 2));
  for (let start = 0, end = 0; start < columns.length; start = end + 1) {
    for (end = start; end < columns.length && columns[end].ink;) end++;
    const size = Math.ceil((end - start) / Math.ceil((end - start) / widest));
    for (let a = start; a < end; a += size) {
      const piece = columns.slice(a, Math.min(a + size, end));
      const count = (key) => piece.reduce((n, c) => n + c[key], 0);
      const rows = (key) => new Set(piece.flatMap((c) => c[key])).size;
      if (count('dark') < NEAR_INK * count('ink') || count('touching') < touching * count('ink') || rows('darkRows') < DARK_ROWS * rows('rows')) {
        pale.fill(1, a, a + piece.length);
      }
    }
  }
  return { x1, pale };
}

// The share of the box height, at its top and bottom, that a neighbouring shape
// may reach into.
const EDGE_DEPTH = 0.3;

/**
 * Take out of `ink` the parts that come in over the top or bottom of a box, stay
 * in that margin and lie away from all dark: the rounded corner or border of a
 * card next to the label. No letter of the line sits wholly there.
 */
function dropEdgeShapes(ink, wide, byDark) {
  const tall = ink.length / wide, deep = Math.round(tall * EDGE_DEPTH);
  for (const edge of [0, tall - 1]) {
    const seen = new Uint8Array(ink.length);
    for (let start = edge * wide; start < (edge + 1) * wide; start++) {
      if (!ink[start] || seen[start] || byDark(start)) continue;
      const part = [start];
      seen[start] = 1;
      let inMargin = true;
      for (let k = 0; k < part.length; k++) {
        const column = part[k] % wide, row = Math.floor(part[k] / wide);
        inMargin &&= Math.abs(row - edge) < deep;
        for (let yy = Math.max(0, row - 1); yy <= Math.min(tall - 1, row + 1); yy++) {
          for (let xx = Math.max(0, column - 1); xx <= Math.min(wide - 1, column + 1); xx++) {
            const n = yy * wide + xx;
            if (ink[n] && !seen[n] && !byDark(n)) { seen[n] = 1; part.push(n); }
          }
        }
      }
      if (inMargin) for (const i of part) ink[i] = 0;
    }
  }
}

// For strokeCore. Thin text that was blurred or saved as JPEG has no solid
// colour: nearly every pixel is part background, so the mean of the ink reads
// black text as a mid tone. Its stroke centres are still dark. All of these must
// hold before they are believed, so that grey text which fails stays failing:
//   - no strip has a solid colour, and every strip reads CORE_FLOOR or more
//     (a pale word beside dark text reads far lower);
//   - a centre reaches CORE_GATE, a quarter past the 4.5:1 small text needs,
//     after it is moved towards the background by CORE_NOISE times the noise
//     there (the CORE_QUIET percentile of the box's distance from it, in grey
//     levels, low enough to sit on background in a box full of text);
//   - every letter-sized piece of the box has such centres (see inkPieces), and
//     CORE_TOUCHING of its ink is within CORE_REACH pixels of one;
//   - no paler mark lies apart from all of them (see paleMarkApart).
// Ink starts CORE_INK from the background (RGB distance), past the colour noise
// round JPEG strokes. shortcut: on strongly sharpened or shadowed text a few
// failing colours still pass (under 1 in 200 renderings); needs glyph
// segmentation to do better.
const CORE_ONLY_BELOW = 4.5;
const CORE_FLOOR = 3;
const CORE_GATE = 5.6;
const CORE_NOISE = 1;
const CORE_QUIET = 0.15;
const CORE_INK = 80;
const CORE_REACH = 2;
const CORE_TOUCHING = 0.75;
// For paleMarkApart. A mark is any pixel PALE_INK from the background (RGB
// distance), or three times the noise. It is accounted for by a pixel reaching
// PALE_SUPPORT within CORE_REACH. Unaccounted marks are a letter when, within
// PALE_WIDE of the box height across, they fill rows worth PALE_TALL of it: a
// line or a speck does not.
const PALE_INK = 30;
const PALE_SUPPORT = 4.5;
const PALE_WIDE = 0.15;
const PALE_TALL = 0.25;

/**
 * The reading of a box from the centres of its strokes, or null when they do not
 * show that every letter is far from the background. Works for dark text on
 * light and light text on dark.
 *
 * shortcut: a pale character blurred into a dark one inside one piece is not
 * seen. Needs glyph segmentation if that matters.
 *
 * @returns {RegionResult|null}
 */
function strokeCore(imageData, x, y, w, h, { bgRgb, fgRgb }) {
  const { data, width, height } = imageData;
  const bgLum = luminanceFloat(...bgRgb);
  const towards = luminanceFloat(...fgRgb) < bgLum ? 1 : -1;
  const away = [];
  for (let yy = Math.max(0, y); yy < Math.min(height, y + h); yy++) {
    for (let xx = Math.max(0, x); xx < Math.min(width, x + w); xx++) {
      const o = (yy * width + xx) * 4;
      away.push(Math.abs(0.3 * (data[o] - bgRgb[0]) + 0.6 * (data[o + 1] - bgRgb[1]) + 0.1 * (data[o + 2] - bgRgb[2])));
    }
  }
  const noise = CORE_NOISE * away.sort((a, b) => a - b)[Math.floor(away.length * CORE_QUIET)];
  const cores = [];
  const { pale } = inkPieces(imageData, x, y, w, h, {
    isInk: (rgb) => rgbDist(rgb, bgRgb) > CORE_INK,
    isDark: (rgb) => {
      const lum = luminanceFloat(...rgb.map((c) => c + towards * noise));
      const core = towards * (bgLum - lum) > 0 && wcagContrast(lum, bgLum) >= CORE_GATE;
      if (core) cores.push(rgb);
      return core;
    },
    reach: CORE_REACH,
    touching: CORE_TOUCHING,
    edges: true
  });
  if (!cores.length || pale.includes(1) || paleMarkApart(imageData, x, y, w, h, bgRgb, noise)) return null;
  const fg = [0, 1, 2].map((c) => cores.map((rgb) => rgb[c]).sort((a, b) => a - b)[cores.length >> 1]);
  return {
    contrast: wcagContrast(luminanceFloat(...fg), bgLum),
    fgHex: rgbToHex(...fg),
    bgHex: rgbToHex(...bgRgb),
    fgRgb: fg,
    bgRgb
  };
}

/**
 * Is there a mark in the box, too pale to be ink for the stroke centres, that no
 * dark stroke accounts for? That is a very pale letter or word beside the dark
 * text, which would otherwise be ignored and pass with it. `noise` is how far
 * the background itself strays, in grey levels.
 */
export function paleMarkApart(imageData, x, y, w, h, bgRgb, noise = 0) {
  const { data, width, height } = imageData;
  const x1 = Math.max(0, x), y1 = Math.max(0, y);
  const wide = Math.min(width, x + w) - x1, tall = Math.min(height, y + h) - y1;
  const bgLum = luminanceFloat(...bgRgb);
  const faint = Math.max(PALE_INK, 3 * noise);
  const marked = new Uint8Array(wide * tall);
  const support = new Uint8Array(wide * tall);
  for (let i = 0; i < marked.length; i++) {
    const o = ((y1 + Math.floor(i / wide)) * width + x1 + (i % wide)) * 4;
    const rgb = [data[o], data[o + 1], data[o + 2]];
    marked[i] = rgbDist(rgb, bgRgb) > faint ? 1 : 0;
    support[i] = wcagContrast(luminanceFloat(...rgb), bgLum) >= PALE_SUPPORT ? 1 : 0;
  }
  const rows = Array.from({ length: wide }, () => []);
  for (let i = 0; i < marked.length; i++) {
    if (!marked[i]) continue;
    const column = i % wide, row = Math.floor(i / wide);
    let near = false;
    for (let yy = Math.max(0, row - CORE_REACH); yy <= Math.min(tall - 1, row + CORE_REACH) && !near; yy++) {
      for (let xx = Math.max(0, column - CORE_REACH); xx <= Math.min(wide - 1, column + CORE_REACH); xx++) {
        if (support[yy * wide + xx]) { near = true; break; }
      }
    }
    if (!near) rows[column].push(row);
  }
  const across = Math.max(2, Math.round(h * PALE_WIDE)), need = Math.max(3, Math.round(h * PALE_TALL));
  return rows.some((_, start) => new Set(rows.slice(start, start + across).flat()).size >= need);
}

/** The lowest reading among a box's strips that says something about its colour. */
function worstReading(list, darkOnly) {
  const readings = list.map((m) => ({ m, r: m.read() }));
  const solid = readings.filter(({ m, r }) => r !== m.result);
  const vouched = solid
    .filter(({ r }) => solid.filter((o) => pairRelation(o.r, r) === 'same').length >= SOLID_STRIPS)
    .map(({ r }) => r);
  const checked = new Map();
  const onlyDarkAt = (v, m) => {
    const key = `${v.fgHex} ${v.bgHex}`;
    if (!checked.has(key)) checked.set(key, darkOnly(v.fgRgb, v.bgRgb));
    return checked.get(key)(m.left, m.right);
  };
  const partCovered = ({ m, r }) => r === m.result && vouched.some((v) =>
    v.contrast >= CLEARLY * r.contrast && rgbDist(v.bgRgb, r.bgRgb) <= LINE_SAME
    && m.reaches(v.fgRgb) >= NEAR_INK && onlyDarkAt(v, m));
  return readings.filter((x) => !partCovered(x)).map((x) => x.r)
    .reduce((a, r) => (r.contrast < a.contrast ? r : a));
}

// A box that reaches past the text (below a card into the gap, or up over its
// edge) puts three colours in every strip, so no strip looks like text. The
// retry (see isSolidBlob for when it runs) looks at BAND_HEIGHT of the box at each of BAND_STARTS (top, middle,
// bottom), so the band holding the text is free of what lies beyond it. The
// numbers are not tuned finely: 0.5 to 0.7 of the height, with three or four
// starts, gave the same result within 3 % on the sweep fixtures. MIN_BAND keeps
// a band from shrinking below a readable glyph.
const BAND_HEIGHT = 0.6;
const BAND_STARTS = [0, 0.2, 0.4];
const MIN_BAND = 8;

// A band cuts the glyphs, so at reduced scale the strokes it sees are half
// covered and the ink reads lighter than the text is: by up to 0.5 contrast on
// the energy screenshot at 0.6x to 1x. Such a reading is lower than the real
// text, and it then pulls down the pair of every other label that shares its
// colours ("595.07" 3.18 to 2.69 at 0.85x). Two measures, both checked on real
// OCR boxes (contrast.realboxes.test.js) and on the dumped sweeps:
//   - a band compares its ink as the mean of the BAND_SHARE strongest
//     part of the ink cluster (see deepestInk), the strokes that are not
//     half covered;
//   - the band reading replaces the whole-box one only when it is lower by
//     BAND_MARGIN, a smaller difference being about what noise does when the
//     retry has found nothing. The real finds are 0.6 to 1.1 lower (faint
//     63.33 kWh 2.7 to 1.7; MWh kWh 3.5 to 2.6).
// Neither number is fitted finer than a sweep of 0.2 to 0.45 and 0.5 to 0.75.
const BAND_MARGIN = 0.3;
const BAND_SHARE = 0.6;

// The retry runs only when the whole-box reading is itself not text: the box is
// wide enough to hold several items (WIDE_BOX times its height), and its ink
// cluster is a solid blob (SOLID_CORE) that takes up less than SOLID_SHARE of it,
// a card, pill or gap rather than strokes. That is what a box reaching past a
// card looks like. A box of plain text on one background has stroke-thin ink
// and is usually a single label; cutting it into bands only leaves half-covered
// strokes, so the whole-box reading stands. Measured on real OCR boxes
// (contrast.realboxes.test.js): without this the retry lowered 70 or more
// readings of plain text, some from a pass to a fail ("43.69%" 6.2 to 3.7).
// The three numbers are the loosest that kept every such box out on that data;
// they were not fitted finer.
const WIDE_BOX = 5;
const SOLID_CORE = 0.6;
const SOLID_SHARE = 0.4;

/** Is a whole-box reading one solid region against another, in a wide box, rather than text? */
const isSolidBlob = (m, w, h) => w >= WIDE_BOX * h && m.inkShare <= SOLID_SHARE && m.inkCore >= SOLID_CORE;

/**
 * Measure one box as vertical strips. `noBrightLines` is for the bands: see
 * dropBandLines.
 * @returns {{ text: object[], all: object[] }}  measureRegion results: the
 *          text-like strips that survive the ribbon rules, and every strip
 *          that was measured
 */
function textStrips(imageData, x, y, w, h, dropRibbonLines, noBrightLines = false) {
  const stripW  = Math.max(4, Math.floor(h * 0.6));
  const nStrips = Math.max(3, Math.round(w / stripW));
  const actualW = w / nStrips;
  const strips  = [];

  for (let s = 0; s < nStrips; s++) {
    const sx = x + Math.round(s * actualW);
    const sw = Math.max(4, Math.round(actualW));
    strips.push(measureRegion(imageData, sx, y, sw, h, true, false, noBrightLines));
  }

  const lines = dropRibbonLines ? thinBrightLines(strips) : [];
  const kept = strips.map((m, s) => !!(m && m.textLike && !(lines.length && isRibbonLine(strips, s, lines))));
  if (dropRibbonLines) dropLoneLines(strips, kept);
  if (noBrightLines) dropBandLines(strips, kept);

  return {
    text: strips.filter((m, s) => kept[s]),
    all: strips.filter(Boolean)
  };
}

// LINE_SAME is the largest RGB distance (0..255 scale) at which two strips'
// colours count as the same pair. It is not a tuned value: ribbon strips in the
// fixtures differ by under 25, and a different pair differs by 50 or more.
const LINE_SAME = 30;

// THIN_INK is the largest share of a strip a bright line covers. It is measured
// on the fixtures, not derived: ribbon and chevron edges cover 4 to 28 % of a
// strip, the light text of a pill on a dark panel covers 36 % or more.
const THIN_INK = 0.25;

const rgbDist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/** How two strips' colour pairs relate: 'same', 'swapped' (ink and background trade places) or null. */
function pairRelation(a, b) {
  if (rgbDist(a.fgRgb, b.fgRgb) <= LINE_SAME && rgbDist(a.bgRgb, b.bgRgb) <= LINE_SAME) return 'same';
  if (rgbDist(a.fgRgb, b.bgRgb) <= LINE_SAME && rgbDist(a.bgRgb, b.fgRgb) <= LINE_SAME) return 'swapped';
  return null;
}

/** A strip whose ink is the lighter colour and covers little of it: a thin bright line. */
const isThinBright = (m) => m.inkLighter && m.inkShare <= THIN_INK;

/**
 * The thin bright line strips: the slices of a ribbon edge or chevron, whether
 * or not they pass the shape test. A thin bright strip only
 * counts as a line if no strip of real text vouches for its pair. A strip vouches
 * when it is text-like, is not a thin bright line itself, holds the same pair
 * with ink and background the same way round, and does not itself look like a
 * slice of a line (continuesLine). A word has several such strips; the steep
 * spots of a line only have each other.
 *
 * @param {({ result: RegionResult, textLike: boolean, inkShare: number, inkLighter: boolean }|null)[]} strips
 */
function thinBrightLines(strips) {
  return strips.filter((m, s) =>
    m && isThinBright(m) &&
    !strips.some((q, j) =>
      j !== s && q && q.textLike && !isThinBright(q) && pairRelation(q.result, m.result) === 'same' &&
      !continuesLine(strips, j)));
}

/**
 * Is a text-like strip really one slice of a long thin bright line (a ribbon
 * edge or a chevron over a darker panel)? Such a line passes the shape test on
 * the odd strip where it is steep, and where it covers half a strip the roles
 * swap: the dark panel becomes the minority. Dropping a real text strip is
 * worse than keeping a line, because the pair then comes from boundary strips
 * between two backgrounds or from a brighter word, so a strip is dropped only
 * when both hold:
 *   1. at least two strips within three of it (itself included) are uncorroborated
 *      thin bright line strips (see thinBrightLines) with the same pair either
 *      way round, so one bright sliver, such as the edge of a pill, is not
 *      enough;
 *   2. its neighbours show it is a slice of a longer line (see continuesLine).
 *
 * @param {({ result: RegionResult, textLike: boolean, inkShare: number, inkLighter: boolean }|null)[]} strips
 * @param {number} s  index of a text-like strip
 * @param {typeof strips} lines  the result of thinBrightLines(strips)
 */
function isRibbonLine(strips, s, lines) {
  const onLine = [-3, -2, -1, 0, 1, 2, 3].filter((d) => {
    const n = strips[s + d];
    return n && lines.includes(n) && pairRelation(n.result, strips[s].result);
  }).length >= 2;
  return onLine && continuesLine(strips, s);
}

/**
 * Do a strip's neighbours show it is part of a longer line? They hold the same
 * two colours but either do not look like text, or have ink and background the
 * other way round (the line is the minority in one strip and the majority in
 * the next). A glyph has bare background (a gap), a text-like strip with the
 * same ink, or different colours beside it. A strip with no coloured neighbour
 * at all is kept, so a lone character is never dropped.
 *
 * @param {({ result: RegionResult, textLike: boolean }|null)[]} strips
 * @param {number} s  index of a text-like strip
 */
function continuesLine(strips, s) {
  let line = 0;
  for (const n of [strips[s - 1], strips[s + 1]]) {
    if (!n) continue;
    const rel = pairRelation(n.result, strips[s].result);
    if (!rel || (n.textLike && rel === 'same')) return false;
    line++;
  }
  return line > 0;
}

/**
 * In a band, the text sought lies under a card edge and is dark on the card. A
 * thin bright line is the ribbon crossing the gap, so it is never that text,
 * and any other strip whose ink is the lighter colour has to be held by a
 * second strip of the same pair: one such strip is the texture of the gap
 * between two cards. Edits `kept` in place.
 *
 * @param {({ result: RegionResult, inkShare: number, inkLighter: boolean }|null)[]} strips
 * @param {boolean[]} kept
 */
function dropBandLines(strips, kept) {
  const keep = kept.map((k, s) => k && !isThinBright(strips[s]));
  kept.forEach((k, s) => {
    kept[s] = keep[s] && (!strips[s].inkLighter ||
      keep.some((other, j) => other && j !== s && pairRelation(strips[j].result, strips[s].result)));
  });
}

/**
 * Does a strip beside a thin bright line carry the line on? A ribbon edge
 * crosses its neighbours in the same dark gap and at a contrast within 1 of the
 * line's, just a slightly different colour. A lone teal "kW" glyph next to white
 * digits has a contrast several points away, so it is text, not a line.
 */
const continuesInColour = (n, line) =>
  Math.abs(n.result.contrast - line.result.contrast) <= 1 && rgbDist(n.result.bgRgb, line.result.bgRgb) <= LINE_SAME;

/**
 * Drop a lone thin bright line from the text-like strips (in place). Where a
 * ribbon edge crosses a gap it passes the shape test on one strip where it is
 * steep, and the strips either side are not text, so it is a strip of its own
 * pair; isRibbonLine does not see it because it needs two such strips. A word
 * has several strips of one pair, so a text-like strip is dropped only when
 * all hold:
 *   1. it is a thin bright line (see isThinBright);
 *   2. no other kept strip has its pair (so it is not part of a word);
 *   3. other kept strips do hold a pair together (so there is real text to
 *      report instead, and a box with a single odd strip is left alone);
 *   4. the strips beside it that hold anything are all non-text, and one of
 *      them carries the line on in a similar colour (see continuesInColour), so
 *      a glyph with blank space round it is never taken for a line.
 *
 * @param {({ result: RegionResult, textLike: boolean, inkShare: number, inkLighter: boolean }|null)[]} strips
 * @param {boolean[]} kept  one flag per strip; entries are cleared when dropped
 */
function dropLoneLines(strips, kept) {
  const paired = kept.map((k, s) => k && kept.some((other, j) =>
    other && j !== s && pairRelation(strips[j].result, strips[s].result) === 'same'));
  if (!paired.some(Boolean)) return;
  kept.forEach((k, s) => {
    if (!k || paired[s] || !isThinBright(strips[s])) return;
    const beside = [strips[s - 1], strips[s + 1]].filter(Boolean);
    if (beside.length && beside.every((n) => !n.textLike) && beside.some((n) => continuesInColour(n, strips[s]))) kept[s] = false;
  });
}

// LARGE_GLYPH: the median height of the glyphs in a box, in original image
// pixels, from which text counts as large (24 px font or more). Measured on the app's own OCR
// boxes in 20 fonts, two weights: under 24 px the median reaches 23 (Comic Sans
// brackets), usually under 20. 26 leaves a margin. Box height cannot do this: 23
// px fonts give boxes up to 40 px high. The price is that most text from 24 to
// about 40 px is judged as normal size, which is the stricter side.
// The caller's `scale` turns image pixels into screen pixels (resize factor times
// screenshot scale, see screenshot-scale.js).
const LARGE_GLYPH = 26;
// Fewer pieces than this say too little: one may be an icon, a rule or a card.
const MIN_GLYPHS = 3;
// Pieces shorter than this are dots, dashes and noise.
const MIN_PIECE = 4;

/**
 * Median height of the connected pieces of ink in a box (roughly one per
 * glyph) in imageData pixels divided by `scale`, or 0 when there are too few to judge.
 *
 * @param {ImageData} imageData
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} [scale=1]  imageData pixels per screen pixel
 * @returns {number}
 */
export function glyphHeight(imageData, x, y, w, h, scale = 1) {
  const W = imageData.width, data = imageData.data;
  const x1 = Math.max(0, x), y1 = Math.max(0, y);
  const rw = Math.min(W, x + w) - x1, rh = Math.min(imageData.height, y + h) - y1;
  if (rw < 1 || rh < LARGE_GLYPH * scale) return 0;

  const lums = new Float64Array(rw * rh);
  for (let i = 0; i < lums.length; i++) {
    const o = ((y1 + Math.floor(i / rw)) * W + x1 + (i % rw)) * 4;
    lums[i] = luminance(data[o], data[o + 1], data[o + 2]);
  }
  const c = kmeans2(lums);
  if (!c) return 0;
  const mid = (c[0] + c[1]) / 2;
  const light = lums.reduce((n, v) => n + (v > mid), 0);
  const inkIsLight = light < lums.length / 2;
  const ink = Uint8Array.from(lums, (v) => (v > mid) === inkIsLight);

  const heights = [];
  const stack = [];
  const take = (i) => { if (ink[i]) { ink[i] = 0; stack.push(i); } };
  for (let start = 0; start < ink.length; start++) {
    take(start);
    let top = rh, bottom = -1;
    while (stack.length) {
      const i = stack.pop();
      const px = i % rw, py = (i - px) / rw;
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
      for (let yy = Math.max(0, py - 1); yy <= Math.min(rh - 1, py + 1); yy++) {
        for (let xx = Math.max(0, px - 1); xx <= Math.min(rw - 1, px + 1); xx++) take(yy * rw + xx);
      }
    }
    if (bottom - top + 1 >= MIN_PIECE) heights.push(bottom - top + 1);
  }
  if (heights.length < MIN_GLYPHS) return 0;
  heights.sort((a, b) => a - b);
  return heights[(heights.length - 1) >> 1] / scale;
}

/**
 * WCAG AA / AAA thresholds for text of the given glyph height (see glyphHeight).
 *
 * @param {number} glyphPx
 * @returns {{ isLarge: boolean, required: number, requiredAaa: number }}
 */
export function thresholdsFor(glyphPx) {
  const isLarge = glyphPx >= LARGE_GLYPH;
  return {
    isLarge,
    required:    isLarge ? 3.0 : 4.5,
    requiredAaa: isLarge ? 4.5 : 7.0
  };
}
