/**
 * DOM renderer for the results step: the three verdict cards and one card per
 * image, with one short row per colour pair. Consumes AnalysedEntry objects
 * (see core/schema.js).
 *
 * @module ui/report-view
 */

import { makeClip, makePreview, makeSwatch, makeCbSim, sourceDataUrl } from '../render/canvas.js';
import {
  THRESHOLDS_FOOTER, CVD_TYPES,
  vestibularCheckerUrl, VESTIBULAR_CHECKER_BRAND_LABEL, webaimCheckerUrl, WEBAIM_LABEL,
  screenScope, passScopeNote, cbSimAlt, NO_TEXT, DEPENDS_ON_SIZE,
  CB_VIEWS_LABEL, forFile, SIZE_OPTIONS, SIZE_LABEL, screenSizeStatus, effectiveLarge, isOverridden,
  swatchText, swatchBackground, detailsName, aboutName, checkHint, screenLinkText, screenLinkName,
  uncheckedHeading, uncheckedItem, uncheckedColours, UNCHECKED_NOTE,
  CROP_CUT_HIDDEN,
  showLine, wholeLineAlt, showArea, wholeAreaAlt, showPicture, wholePictureAlt,
  UNCERTAIN_NOTE, ESTIMATE_DEPENDS, WARNING_ALT
}                                                                   from '../export/strings.js';
import {
  pairChecks, resultCells, reportChecks, orderedPairs, statusWord, summaryCards, checkLine, reliesOnChoice, imageBadges
}                                                                   from '../export/checks.js';
import { densityControl, scaleSource } from './settings.js';
import { lineStartWidth, lineSlices } from '../core/split-boxes.js';
import { iconButton, namedIcon, disclosure, pictureButton } from './icons.js';

/** Widest row crop, in crop heights: under 10rem at the 2.75rem set in styles.css. */
const CROP_RATIO = 3.6;
/** Widest slice of an opened line: about 3rem tall across a 320 px screen. */
const SLICE_RATIO = 5.5;

const make = (tag, className = '', text = '') => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

const picture = (src, alt, className) => {
  const img = make('img', className);
  img.src = src;
  img.alt = alt;
  return img;
};

/** A warning triangle and the words that go with it. */
function estimateNote(tag, text) {
  const note = make(tag, 'estimate-note');
  note.append(namedIcon('warning', WARNING_ALT), make('span', '', text));
  return note;
}

/**
 * @param {HTMLElement} headerEl
 * @param {string[]} checks  the check ids that were run
 */
export function renderResultsHeader(headerEl, checks) {
  headerEl.replaceChildren(
    make('p', 'report-scope', screenScope(checks)),
    make('p', 'report-scope', passScopeNote())
  );
}

export function renderThresholdsFooter(footerEl) {
  footerEl.replaceChildren(make('p', 'thresholds-line', THRESHOLDS_FOOTER));
}

/**
 * The verdict cards, over every checked image.
 *
 * @param {HTMLElement} summaryEl
 * @param {import('../core/schema.js').ReportData[]} reports
 * @param {number} failed  images that could not be checked
 */
export function renderSummary(summaryEl, reports, failed) {
  summaryEl.replaceChildren(...(reports.length ? summaryCards(reports, failed) : []).map((c) => {
    const card = make('div', 'card');
    card.append(make('h3', '', c.label), verdict(c.word, c.status), make('p', 'muted', c.note));
    if (c.depends) card.append(make('p', 'depends-note', DEPENDS_ON_SIZE));
    if (c.estimate) card.append(estimateNote('p', ESTIMATE_DEPENDS));
    return card;
  }));
}

/**
 * Render a single per-image card and append it to cardsEl.
 * Also populates entry.previewDataUrl, entry.pairAssets, entry.uncheckedAssets,
 * entry.cbSimAssets and entry.scaleSource so the export modules can consume them without touching the DOM again.
 *
 * @param {HTMLElement} cardsEl
 * @param {Object} entry  App-internal entry augmented with sourceCanvas
 * @param {(entry: Object, scale: number) => void} onScaleChange  must update
 *   entry.report; the card then redraws its results.
 * @param {(entry: Object, pair: Object, choice: string) => void} onSizeChange
 *   must update the pair and entry.report; the row and tiles then redraw.
 */
export function renderImageCard(cardsEl, entry, onScaleChange, onSizeChange) {
  const { id, filename, sourceCanvas, report } = entry;
  const card = make('article', 'card image-card');
  card.id = `card-${id}`;

  entry.previewDataUrl = makePreview(sourceCanvas, 600).dataUrl;

  const head  = make('div', 'image-head');
  const about = make('div');
  const title = make('h3', 'image-card-title', filename);
  title.tabIndex = -1;
  about.append(title);
  const rollup = make('div', 'rollup');
  const drawRollup = () => rollup.replaceChildren(tiles(entry.report));
  const [open, whole] = pictureButton({
    shown: picture(entry.previewDataUrl, '', 'thumb'),
    name: showPicture(filename),
    alt: wholePictureAlt(filename),
    full: () => sourceDataUrl(sourceCanvas),
    id: `whole-image-${id}`
  });
  // The opened picture comes last, so it takes its own row under the header.
  head.append(open, about, rollup, whole);

  const list = make('ul', 'plain pair-list');
  list.setAttribute('role', 'list');
  const drawPairs = () => {
    entry.pairAssets = [];
    const pairs = entry.report.colourPairs;
    // The order is fixed when the image is analysed, so a size change never moves a row.
    entry.pairOrder = orderedPairs(entry);
    list.replaceChildren(...entry.pairOrder.map((p) => pairRow(entry, p, pairs.indexOf(p), onSizeChange, drawRollup)));
    // Reports print the scale with where it came from, as the control does.
    entry.scaleSource = scaleSource(entry);
  };

  // Density only affects text size, so an image without text has no choice to make.
  if (report.hasText) {
    // The control is not replaced, so focus stays on it.
    about.append(densityControl(entry, '', (scale) => {
      onScaleChange(entry, scale);
      drawRollup();
      drawPairs();
    }));
  }

  drawRollup();
  card.append(head);
  // Colour-blindness views apply to the whole image, text or not.
  renderCbSim(card, entry);
  entry.uncheckedAssets = [];
  if (report.unchecked?.length) card.append(uncheckedList(entry));
  card.append(list);
  drawPairs();

  cardsEl.append(card);
  return card;
}

// ── Internal helpers ─────────────────────────────────────────────────────────

/** The areas that could not be checked, each with its picture, listed before the colour pairs. */
function uncheckedList(entry) {
  const { sourceCanvas } = entry;
  const { unchecked } = entry.report;
  const list = make('ul', 'plain unchecked-list');
  list.setAttribute('role', 'list');
  unchecked.forEach((u, i) => {
    const { dataUrl } = makeClip(sourceCanvas, [u.bbox], Math.ceil(u.bbox.h / 2), false);
    entry.uncheckedAssets.push(dataUrl);
    const words = make('div');
    words.append(make('p', '', uncheckedItem(u, i)), make('p', 'muted', `Colours: ${uncheckedColours(u)}`));
    const item = make('li');
    const [open, whole] = pictureButton({
      shown: picture(dataUrl, '', 'area-picture'),
      name: showArea(u, i),
      alt: wholeAreaAlt(u),
      full: () => dataUrl,
      id: `whole-area-${entry.id}-${i}`
    });
    item.append(open);
    if (u.fgHex) item.append(picture(makeSwatch(u.fgHex, u.bgHex).dataUrl, '', 'swatch-picture'));
    item.append(words, whole);
    list.append(item);
  });
  const box = make('div', 'unchecked');
  box.append(make('h4', '', uncheckedHeading(unchecked.length)), make('p', 'muted', UNCHECKED_NOTE), list);
  return box;
}

/** A verdict word as a pill; "No text detected" is plain text. */
function verdict(text, status) {
  return make('span', status ? `pill pill-${pillClass(status)}` : 'no-verdict', text);
}

function pillClass(status) {
  if (status === 'PASS' || status === 'SAFE') return 'pass';
  if (status === 'FAIL' || status === 'HIGH') return 'fail';
  return 'warn'; // WARN, HARSH
}

/** The verdicts of the groups that were run, for one pair or the whole image. */
function tiles(report, pair) {
  if (!pair && !imageBadges(report).length) return make('p', 'no-verdict', NO_TEXT);
  const list = make('ul', 'tiles');
  list.setAttribute('role', 'list');
  resultCells(report, pair).forEach((cell) => {
    const item = make('li');
    item.append(make('span', 'tile-label', cell.short), verdict(cell.text, cell.status));
    if (cell.depends) item.append(make('span', 'depends-note', DEPENDS_ON_SIZE));
    if (cell.estimate) item.append(estimateNote('span', ESTIMATE_DEPENDS));
    list.append(item);
  });
  return list;
}

/**
 * The first line of a pair, drawn at one height so its letters stay readable.
 * A long line shows its start, which screen readers are told after the button.
 * The picture is a button that opens the whole line under the row, in slices
 * when it is too long to be legible as one.
 */
function rowCrop(sourceCanvas, box, { id, words, name }) {
  // The margin grows with the text: a read box can sit tight on, or inside, the letters.
  const margin = Math.ceil(box.h / 4);
  const max    = Math.floor(CROP_RATIO * (box.h + 2 * margin)) - margin;
  const cut    = box.w + margin > max;
  let shown = box;
  let pixels;
  if (cut) {
    pixels = sourceCanvas.getContext('2d').getImageData(box.x, box.y, box.w, box.h);
    // makeClip pads both sides alike, so take the right-hand padding off first.
    shown = { ...box, w: lineStartWidth(pixels, max, margin) - margin };
  }
  const { dataUrl } = makeClip(sourceCanvas, [shown], margin, false);
  // The screen opens these, and both reports embed them.
  const height = box.h + 2 * margin;
  const slices = cut
    ? lineSlices(pixels, Math.floor(SLICE_RATIO * height), margin).map(({ x, w }) =>
      makeClip(sourceCanvas, [{ x: box.x + x, y: box.y - margin, w, h: height }], 0, false).dataUrl)
    : [dataUrl];
  const [open, whole] = pictureButton({
    shown: picture(dataUrl, '', 'crop-picture'),
    name: showLine(name),
    alt: wholeLineAlt(words),
    full: () => slices,
    id: `whole-${id}`
  });
  whole.className += ' whole-line';
  const crop = make('div', 'crop');
  crop.append(open);
  if (cut) crop.append(make('span', 'sr-only', CROP_CUT_HIDDEN));
  return { crop, whole, dataUrl, lineSlices: slices, cut };
}

/** One colour pair: crop, words, text size, colours, verdicts and the details button. */
export function pairRow(entry, p, index, onSizeChange, afterSize) {
  const { sourceCanvas, report } = entry;
  const id    = `${entry.id}-${index}`;
  const words = p.examples.join(', ');
  // Two rows can hold the same words; their colours keep the control names apart.
  const twin  = report.colourPairs.some((q) => q !== p && q.examples.join(', ') === words);

  const item = make('li', 'pair');
  const row  = make('div', 'pair-row');

  const wordsBox = make('div', 'pair-words');
  const override = make('p', 'override');
  override.id = `override-${id}`;
  wordsBox.append(make('h4', '', words), override);

  const { crop, whole, dataUrl, lineSlices: slices, cut } = rowCrop(sourceCanvas, p.bboxes[0], {
    id, words, name: twin ? `${words}, text ${p.fgHex} on ${p.bgHex}` : words
  });
  entry.pairAssets.push({ pair: p, cropDataUrl: dataUrl, lineSlices: slices, cut });

  const sizeBox = make('div', 'pair-size');
  const label   = make('label', '', SIZE_LABEL);
  label.htmlFor = `size-${id}`;
  label.append(make('span', 'sr-only', forFile(words, p, twin)));
  const size = make('select', 'theme-select');
  size.id = `size-${id}`;
  for (const o of SIZE_OPTIONS) size.add(new Option(o.label, o.value));
  size.value = effectiveLarge(p) ? 'large' : 'small';
  sizeBox.append(label, size);

  const colours = make('div', 'swatch');
  const hexes   = make('span');
  hexes.append(make('span', '', swatchText(p.fgHex)), make('br'), make('span', '', swatchBackground(p.bgHex)));
  colours.append(picture(makeSwatch(p.fgHex, p.bgHex).dataUrl, '', 'swatch-picture'), hexes);
  if (p.uncertain) colours.append(estimateNote('span', UNCERTAIN_NOTE));

  const verdicts = make('div', 'pair-tiles');

  const detail = make('div', 'detail');
  detail.id = `detail-${id}`;
  const more = iconButton('down', detailsName(words, p, twin), 'chevron');
  more.setAttribute('aria-controls', detail.id);
  disclosure(more, detail);

  const paint = () => {
    verdicts.replaceChildren(tiles(entry.report, p));
    override.hidden = !isOverridden(p);
    override.textContent = isOverridden(p) ? screenSizeStatus(p, reliesOnChoice(p, reportChecks(entry.report))) : '';
    if (isOverridden(p)) size.setAttribute('aria-describedby', override.id);
    else size.removeAttribute('aria-describedby');
    detail.replaceChildren(...detailContent(p, reportChecks(entry.report), id));
  };
  size.addEventListener('change', () => {
    onSizeChange(entry, p, size.value);
    // The row stays, so focus stays on the select and an open row stays open.
    paint();
    afterSize();
  });
  paint();

  row.append(wordsBox, crop, sizeBox, colours, verdicts, more, whole);
  item.append(row, detail);
  return item;
}

/** One card for each check that was run, then the two outside checkers. */
export function detailContent(p, on, id) {
  const cards = make('div', 'checks-cards');
  for (const c of pairChecks(p, on)) {
    const card = make('div', 'check-card');
    const top  = make('div', 'check-top');
    const tip  = make('p', 'explain', checkHint(c.id));
    tip.id = `about-${id}-${c.id}`;
    const info = iconButton('info', aboutName(c.label));
    info.setAttribute('aria-controls', tip.id);
    disclosure(info, tip);
    top.append(make('strong', '', c.label), verdict(statusWord(c.status), c.status), info);
    card.append(top, make('p', 'muted', checkLine(c)), tip);
    cards.append(card);
  }

  const links = make('p', 'checker-links');
  for (const [tool, href] of [
    [WEBAIM_LABEL, webaimCheckerUrl(p.fgHex, p.bgHex)],
    [VESTIBULAR_CHECKER_BRAND_LABEL, vestibularCheckerUrl(p.fgHex, p.bgHex)]
  ]) {
    const a = make('a', '', screenLinkText(tool));
    a.href   = href;
    a.target = '_blank';
    a.rel    = 'noopener noreferrer';
    a.setAttribute('aria-label', screenLinkName(tool, p));
    links.append(a);
  }
  return [cards, links];
}

/**
 * Colour-blindness views: the source image transformed for each common
 * colour-vision deficiency, in one expanding section. Also populates
 * entry.cbSimAssets so the export modules can embed the same images.
 */
function renderCbSim(card, entry) {
  const { sourceCanvas, filename } = entry;

  // A native expander: keyboard and open or closed state come with it.
  const views   = make('details', 'image-views');
  const summary = make('summary', '', CB_VIEWS_LABEL);
  summary.append(make('span', 'sr-only', forFile(filename)));
  const grid = make('div', 'sims');
  views.append(summary, grid);

  entry.cbSimAssets = [];
  for (const t of CVD_TYPES) {
    const sim    = makeCbSim(sourceCanvas, t.key, 600);
    const figure = make('figure');
    figure.append(
      picture(sim.dataUrl, cbSimAlt(filename, t), 'thumb'),
      make('figcaption', '', `${t.label} (${t.note})`)
    );
    grid.append(figure);
    entry.cbSimAssets.push({ key: t.key, label: t.label, note: t.note, dataUrl: sim.dataUrl });
  }

  card.append(views);
}
