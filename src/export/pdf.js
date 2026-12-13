/**
 * PDF export via PDFKit — ISO 14289-1 (PDF/UA-1) compliant.
 *
 * Replaces the pdfmake implementation. Uses the `src/lib/pdf-ua/` wrapper
 * which handles PDFKit 0.18.0 bug workarounds (see ADR 010 and the wrapper's
 * module-level comment).
 *
 * Public API is unchanged:
 *   downloadPdf(entries, timestamp, filename, failed) — browser download
 *
 * Additional export for tests:
 *   buildPdf(entries, timestamp, failed) — returns Promise<Buffer>
 *
 * @module export/pdf
 */

import {
  createDocument,
  addHeading,
  addParagraph,
  addFigure,
  addLink,
  addTable,
  normaliseImageSrc,
  artifact,
  toBlob,
  toBuffer,
} from '../lib/pdf-ua/index.js';

import {
  APP_NAME, SITE_URL, THRESHOLDS_FOOTER, screenScope, passScopeNote, checkInfoUrl,
  vestibularCheckerUrl, webaimCheckerUrl, VESTIBULAR_CHECKER_BRAND_LABEL, WEBAIM_LABEL,
  checkerLinkName, CHECK_ELSEWHERE, densityLine,
  REPORT_TITLE, SUMMARY_HEADING, IMAGES_HEADING, PAIRS_HEADING, CHECKS_HEADING,
  IMAGE_COLUMNS, PAIR_COLUMNS, UNCHECKED_COLUMNS, CHECK_COLUMNS, DEPENDS_ON_SIZE,
  uncheckedHeading, uncheckedItem, uncheckedColours, uncheckedAlt, UNCHECKED_NOTE,
  REPORT_SIZE_NOTE, CB_VIEWS_LABEL, cbSimAlt, previewAlt, CROP_MARK, CROP_NOTE, cropAlt,
  SIZE_OPTIONS, effectiveLarge, isOverridden, screenSizeStatus, swatchText, swatchBackground,
  pairHeading, detailsHeading, failedHeading, failedItem, NO_TEXT,
} from './strings.js';

import {
  pairChecks, statusWord, CHECK_GROUPS, summaryCards, reliesOnChoice,
  reportChecks, resultCells, resultGroups, orderedPairs,
} from './checks.js';

import { LOGO_RECTS, LOGO_SIZE } from './logo.js';

// ── Palette (Muted Light, print-safe) ────────────────────────────────────────
// Every text/background pair below is checked at >= 7:1 (WCAG 2.2 AAA) by
// pdf.test.js. Values mirror the Muted Light tokens in src/styles.css.
export const PDF_TEXT_PAIRS = [
  { name: 'page text on white',            fg: '#2B3138', bg: '#FFFFFF' },
  { name: 'muted text on white',           fg: '#444B55', bg: '#FFFFFF' },
  { name: 'link text on white',            fg: '#234A73', bg: '#FFFFFF' },
  { name: 'white on header band',          fg: '#FFFFFF', bg: '#234A73' },
  { name: 'text on table header',          fg: '#2B3138', bg: '#E7EAED' },
  { name: 'link text on table header',     fg: '#234A73', bg: '#E7EAED' },
  { name: 'text on group row',             fg: '#2B3138', bg: '#D2D8DE' },
  { name: 'pass pill',                     fg: '#1E5631', bg: '#DDEEE2' },
  { name: 'fail pill',                     fg: '#822727', bg: '#F0DCDC' },
  { name: 'warn pill',                     fg: '#4E3C18', bg: '#EDE6D2' },
  { name: 'neutral pill',                  fg: '#444B55', bg: '#E7EAED' },
  { name: 'fail result text on white',     fg: '#822727', bg: '#FFFFFF' },
  { name: 'pass result text on white',     fg: '#1E5631', bg: '#FFFFFF' },
  { name: 'warn result text on white',     fg: '#4E3C18', bg: '#FFFFFF' },
];

// ── Font loading ─────────────────────────────────────────────────────────────
// Browser (Vite): fonts are served from /fonts/ by the dev server and
//   copied to dist/fonts/ by the production build via scripts/copy-models.mjs.
//   Loaded as ArrayBuffer via fetch() so no Node.js built-ins are needed.
// Node.js (Vitest): node:url / node:path are available; fonts are read from
//   node_modules/pdfmake/fonts/ by filesystem path.
//   The dynamic import('node:url') branch is dead code in browser builds and
//   tree-shaken by Vite/Rolldown before it can reach the bundler's module
//   externalization check.

let _fonts = null;

async function loadFonts() {
  if (_fonts) return _fonts;

  if (typeof window === 'undefined') {
    // Node.js / Vitest — use filesystem paths so PDFKit reads fonts directly.
    const { fileURLToPath } = await import('node:url');
    const { join }          = await import('node:path');
    const __dirname = fileURLToPath(new URL('.', import.meta.url));
    const fontDir   = join(__dirname, '../../node_modules/pdfmake/fonts/Roboto');
    _fonts = {
      regular: join(fontDir, 'Roboto-Regular.ttf'),
      medium:  join(fontDir, 'Roboto-Medium.ttf'),
    };
  } else {
    // Browser — fetch fonts from /fonts/ (served by Vite dev and production build).
    // Pass the raw ArrayBuffer directly: pdfkit's PDFFontFactory.open has an
    // `instanceof ArrayBuffer` branch that wraps it with `new Uint8Array(src)`
    // internally before handing it to fontkit.  This avoids any cross-realm
    // or polyfill issue with `src instanceof Uint8Array` failing on a Buffer
    // or externally-constructed Uint8Array.
    const [regBuf, medBuf] = await Promise.all([
      fetch('/fonts/Roboto-Regular.ttf').then((r) => r.arrayBuffer()),
      fetch('/fonts/Roboto-Medium.ttf').then((r)  => r.arrayBuffer()),
    ]);
    _fonts = {
      regular: regBuf,
      medium:  medBuf,
    };
  }
  return _fonts;
}

// Available page width for A4 with 40 pt left/right margins
const PAGE_W = 515;
// One column widths for both tables of an image, so its results sit directly above
// the same columns of its rows: picture, then text, size and colours, then a column
// for each result.
const PICTURE_W = 108;
const SIZE_COL_W = 58;
const COLOURS_COL_W = 102;
const RESULT_COL_W = 52;

// ── Helpers ──────────────────────────────────────────────────────────────────

function statusStyle(status) {
  if (status === 'NO_TEXT') return 'neutral';
  if (status === 'PASS' || status === 'SAFE') return 'pass';
  if (status === 'FAIL' || status === 'HIGH') return 'fail';
  return 'warn';
}

function pillColours(status) {
  // Muted Light palette — print-safe; all five checkers SAFE/PASS.
  const colours = {
    pass:    { backgroundColor: '#DDEEE2', color: '#1E5631' },
    fail:    { backgroundColor: '#F0DCDC', color: '#822727' },
    warn:    { backgroundColor: '#EDE6D2', color: '#4E3C18' },
    neutral: { backgroundColor: '#E7EAED', color: '#444B55' },
  };
  return colours[statusStyle(status)] || colours.neutral;
}

/**
 * Write a paragraph (P structure element) containing multiple inline spans.
 * Each span can carry a link, colour, fontSize, and font switch.
 *
 * @param {import('pdfkit')} doc
 * @param {Array<{
 *   text: string,
 *   link?: string,
 *   color?: string,
 *   fontSize?: number,
 *   font?: string,
 *   oblique?: boolean,
 * }>} spans
 */
function writeParagraph(doc, spans) {
  const p = doc.struct('P');
  doc.addStructure(p);

  spans.forEach((span, i) => {
    const isLast = i === spans.length - 1;

    if (span.link) {
      addLink(doc, p, span.text, span.link, {
        font:      span.font,
        fontSize:  span.fontSize,
        color:     span.color,
        continued: !isLast,
      });
    } else {
      p.add(() => {
        if (span.font)     doc.font(span.font);
        if (span.fontSize) doc.fontSize(span.fontSize);
        if (span.color)    doc.fillColor(span.color);
        doc.text(span.text, {
          continued: !isLast,
          link:      null,
          underline: false,
          oblique:   !!span.oblique,
        });
      });
    }
  });

  p.end();
}

/** A column header cell for addTable. */
const th = (content, align = 'left') => ({
  type: 'TH', scope: 'column', content, align, font: 'Medium', fontSize: 8, backgroundColor: '#E7EAED', /* Muted Light --neutral-bg */
});

/** One result, centred in its column, in the screen's words. */
const resultCell = (cell) => ({
  content: cell.depends ? `${cell.text}\n${DEPENDS_ON_SIZE}` : cell.text,
  align: 'center', fontSize: 8, ...pillColours(cell.status ?? 'NO_TEXT'),
});

/**
 * The verdict cards as a table: a column for each check group, its result, then
 * the line that says what the result counts.
 *
 * @param {import('../core/schema.js').AnalysedEntry[]} entries
 * @param {number} [failed]  images that could not be checked
 */
export function summaryTable(entries, failed = 0) {
  const cards = summaryCards(entries.map((e) => e.report), failed);
  return {
    columnStyles: cards.map(() => ({ width: PAGE_W / cards.length })),
    rows: [
      cards.map((c) => th(c.label, 'center')),
      cards.map((c) => ({
        content: c.word, align: 'center', font: 'Medium', fontSize: 11, ...pillColours(c.status ?? 'NO_TEXT'),
      })),
      cards.map((c) => ({ content: c.depends ? `${c.note}\n${DEPENDS_ON_SIZE}` : c.note, align: 'center', fontSize: 9 })),
    ],
  };
}

// ── Layout helpers ───────────────────────────────────────────────────────────

/** Starts a new page unless `height` points are left, so a heading stays with what follows it. */
function ensureSpace(doc, height) {
  if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
}

/** The height an image takes when fitted into a box. */
function fittedHeight(doc, src, [maxW, maxH]) {
  const img = doc.openImage(normaliseImageSrc(src));
  return img.height * Math.min(maxW / img.width, maxH / img.height);
}

/** A section heading at the left margin. */
function heading(doc, level, text, fontSize) {
  doc.x = doc.page.margins.left;
  doc.fillColor('#2B3138'); /* Muted Light --fg */
  addHeading(doc, level, text, { font: 'Medium', fontSize });
  doc.moveDown(0.3);
}

const body = (doc, text, options = {}) =>
  addParagraph(doc, text, { font: 'Regular', fontSize: 10, fillColor: '#2B3138', ...options });

/** The band with the app logo (decorative: the name is beside it) and the app name. */
function drawHeader(doc) {
  const HEADER_H = 56;
  const LOGO = 36;
  const top  = doc.y;
  const left = doc.page.margins.left;
  artifact(doc, (d) => {
    d.rect(left, top, PAGE_W, HEADER_H).fill('#234A73'); /* Muted Light --accent */
    d.save().translate(left + 10, top + 10).scale(LOGO / LOGO_SIZE);
    for (const r of LOGO_RECTS) d.roundedRect(r.x, r.y, r.w, r.h, r.r).fill(r.fill);
    d.restore();
  });
  const h1 = doc.struct('H1');
  doc.addStructure(h1);
  h1.add(() => {
    doc.font('Medium').fontSize(18).fillColor('#FFFFFF') /* --accent-text on #234A73 header */
       .text(APP_NAME, left + LOGO + 22, top + 17, { link: null, underline: false, oblique: false, width: PAGE_W - LOGO - 34 });
  });
  h1.end();
  doc.x = left;
  doc.y = top + HEADER_H + 14;
}

function generatedBy(doc) {
  writeParagraph(doc, [
    { text: 'Generated by ', fontSize: 9, color: '#444B55', font: 'Regular' },
    { text: APP_NAME,        fontSize: 9, color: '#234A73', link: SITE_URL }, /* Muted Light --accent */
  ]);
}

/** A tagged list. */
function drawList(doc, items) {
  const list = doc.struct('L');
  doc.addStructure(list);
  for (const item of items) {
    const li = doc.struct('LI');
    list.add(li);
    const lbody = doc.struct('LBody');
    li.add(lbody);
    lbody.add(() => {
      doc.font('Regular').fontSize(10).fillColor('#2B3138')
         .text(`• ${item}`, doc.page.margins.left, doc.y, { link: null, underline: false, oblique: false, width: PAGE_W });
    });
    lbody.end();
    li.end();
  }
  list.end();
}

/** The screen's image header: thumbnail, name and scale, then the results. */
function drawImageHead(doc, entry) {
  const { report, filename, previewDataUrl } = entry;
  // An image with no text has no results: the screen says so in their place.
  const cells = report.hasText || report.unchecked?.length ? resultCells(report) : [];
  const n = cells.length || 1;
  const widths = [PICTURE_W, PAGE_W - PICTURE_W - RESULT_COL_W * n, ...Array(n).fill(RESULT_COL_W)];
  const results = cells.length ? cells : [{ short: 'Result', text: NO_TEXT, status: null }];
  if (!cells.length) widths.splice(1, 2, widths[1] - RESULT_COL_W, RESULT_COL_W * 2);
  addTable(doc, {
    columnStyles: widths.map((width) => ({ width })),
    rows: [
      [...IMAGE_COLUMNS.map((c) => th(c)), ...results.map((c) => th(c.short, 'center'))],
      [
        previewDataUrl
          ? { content: '', image: { src: previewDataUrl, alt: previewAlt(filename), box: [PICTURE_W, 90] } }
          : { content: '' },
        { type: 'TH', scope: 'row', fontSize: 9,
          content: [filename, report.hasText ? densityLine(entry.screenshotScale, entry.scaleSource) : ''].filter(Boolean).join('\n') },
        ...results.map(resultCell),
      ],
    ],
  });
  doc.moveDown(0.5);
}

/** Each area that could not be checked: its picture, where it is and its colours. */
function drawUnchecked(doc, entry) {
  const missed = entry.report.unchecked ?? [];
  if (!missed.length) return;
  ensureSpace(doc, 110);
  heading(doc, 4, uncheckedHeading(missed.length), 12);
  body(doc, UNCHECKED_NOTE);
  doc.moveDown(0.3);
  addTable(doc, {
    flow: true,
    columnStyles: [PICTURE_W, PAGE_W - PICTURE_W - COLOURS_COL_W, COLOURS_COL_W].map((width) => ({ width })),
    rows: [
      UNCHECKED_COLUMNS.map((c) => th(c)),
      ...missed.map((u, i) => [
        entry.uncheckedAssets?.[i]
          ? { content: '', image: { src: entry.uncheckedAssets[i], alt: uncheckedAlt(u), box: [PICTURE_W, 60] } }
          : { content: '' },
        { type: 'TH', scope: 'row', fontSize: 9, content: uncheckedItem(u, i) },
        { fontSize: 9, content: uncheckedColours(u), ...(u.fgHex && { swatches: [u.fgHex, u.bgHex] }) },
      ]),
    ],
  });
  doc.moveDown(0.5);
}

/** The screen's rows, one per colour pair, in one table. */
function drawRows(doc, entry) {
  const { report } = entry;
  const on = reportChecks(report);
  const groups = resultGroups(on);
  const textW = PAGE_W - PICTURE_W - SIZE_COL_W - COLOURS_COL_W - RESULT_COL_W * groups.length;
  const assets = new Map((entry.pairAssets || []).map((a) => [a.pair, a]));

  ensureSpace(doc, 120);
  heading(doc, 4, PAIRS_HEADING, 12);
  if ([...assets.values()].some((a) => a.cut)) {
    body(doc, CROP_NOTE, { fontSize: 9, fillColor: '#444B55' }); /* Muted Light --fg-muted */
    doc.moveDown(0.3);
  }
  addTable(doc, {
    flow: true,
    columnStyles: [PICTURE_W, textW, SIZE_COL_W, COLOURS_COL_W, ...groups.map(() => RESULT_COL_W)].map((width) => ({ width })),
    rows: [
      [...PAIR_COLUMNS.map((c) => th(c)), ...groups.map((g) => th(g.short, 'center'))],
      ...orderedPairs(entry).map((pair) => {
        const asset = assets.get(pair);
        const words = pair.examples.join(', ');
        const size = SIZE_OPTIONS[effectiveLarge(pair) ? 1 : 0].label;
        return [
          asset?.cropDataUrl
            ? { content: asset.cut ? CROP_MARK : '', align: 'right', image: { src: asset.cropDataUrl, alt: cropAlt(words, asset.cut), box: [PICTURE_W, 32] } }
            : { content: '' },
          { type: 'TH', scope: 'row', fontSize: 9, content: words },
          { fontSize: 8, content: isOverridden(pair) ? `${size}\n${screenSizeStatus(pair, reliesOnChoice(pair, on))}` : size },
          { fontSize: 8, swatches: [pair.fgHex, pair.bgHex], content: `${swatchText(pair.fgHex)}\n${swatchBackground(pair.bgHex)}` },
          ...resultCells(report, pair).map(resultCell),
        ];
      }),
    ],
  });
  doc.moveDown(0.5);
}

/** What the screen shows behind a row's details button: the checks and the two links. */
function drawDetails(doc, report, pair) {
  const on   = reportChecks(report);
  const twin = report.colourPairs.some((q) => q !== pair && q.fgHex === pair.fgHex && q.bgHex === pair.bgHex);

  doc.moveDown(0.5);
  ensureSpace(doc, 150);
  heading(doc, 5, detailsHeading(pairHeading(pair, twin), pair.examples.join(', ')), 11);

  const checks = pairChecks(pair, on);
  const rows = [CHECK_COLUMNS.map((c) => th(c))];
  for (const grp of CHECK_GROUPS) {
    if (!checks.some((ch) => ch.group === grp.id)) continue;
    rows.push([
      { type: 'TH', scope: 'row', content: grp.label,
        font: 'Medium', fontSize: 8,
        backgroundColor: '#D2D8DE', color: '#2B3138' }, /* Muted Light --border / --fg */
      { content: '' }, { content: '' }, { content: '' },
    ]);
    for (const c of checks.filter((ch) => ch.group === grp.id)) {
      rows.push([
        { content: [{ text: c.label, link: checkInfoUrl(c.id), color: '#234A73', underline: true }] }, /* Muted Light --accent */
        { content: c.value || '—' },
        { content: statusWord(c.status), fontSize: 8, ...pillColours(c.status) },
        { content: c.detail, oblique: true },
      ]);
    }
  }
  addTable(doc, { rows, columnStyles: [{ width: 110 }, { width: 80 }, { width: 80 }, { width: 245 }] });

  doc.moveDown(0.5);
  ensureSpace(doc, 45);
  body(doc, CHECK_ELSEWHERE, { font: 'Medium', fontSize: 9 });
  for (const [tool, url] of [
    [WEBAIM_LABEL, webaimCheckerUrl(pair.fgHex, pair.bgHex)],
    [VESTIBULAR_CHECKER_BRAND_LABEL, vestibularCheckerUrl(pair.fgHex, pair.bgHex)],
  ]) {
    const p = doc.struct('P');
    doc.addStructure(p);
    addLink(doc, p, tool, url, {
      font: 'Regular', fontSize: 9, color: '#234A73', /* Muted Light --accent */
      alt: checkerLinkName(tool, pair, false),
    });
    p.end();
  }
}

/** The four colour-blindness pictures, two to a row. */
function drawSimulations(doc, entry) {
  const COL_GAP = 15;
  const COL_W   = Math.floor((PAGE_W - COL_GAP) / 2);
  const BOX     = [COL_W - 5, 180];
  const LABEL_H = 20;
  const assets  = entry.cbSimAssets;
  const rowH    = fittedHeight(doc, assets[0].dataUrl, BOX) + 4 + LABEL_H;

  ensureSpace(doc, rowH + 30);
  heading(doc, 4, CB_VIEWS_LABEL, 12);

  for (let row = 0; row < assets.length; row += 2) {
    ensureSpace(doc, rowH);
    const rowTop = doc.y;
    const pair   = assets.slice(row, row + 2);
    const x      = (col) => doc.page.margins.left + col * (COL_W + COL_GAP);
    pair.forEach((asset, col) => {
      addFigure(doc, asset.dataUrl, cbSimAlt(entry.filename, asset), { fit: BOX, x: x(col), y: rowTop });
    });
    pair.forEach((asset, col) => {
      const label = doc.struct('P');
      doc.addStructure(label);
      label.add(() => {
        doc.font('Regular').fontSize(8).fillColor('#444B55') /* Muted Light --fg-muted */
           .text(`${asset.label} (${asset.note})`, x(col), rowTop + rowH - LABEL_H, {
             continued: false, link: null, underline: false, oblique: false, width: COL_W,
           });
      });
      label.end();
    });
    doc.x = doc.page.margins.left;
    doc.y = rowTop + rowH + 8;
  }
}

/** One image, in the order the screen shows it. */
function drawImage(doc, entry, first) {
  const { report, filename } = entry;
  if (first) {
    ensureSpace(doc, 200);
    heading(doc, 2, IMAGES_HEADING, 14);
  } else {
    doc.addPage();
  }
  heading(doc, 3, filename, 13);
  drawImageHead(doc, entry);
  if (entry.cbSimAssets?.length) drawSimulations(doc, entry);
  drawUnchecked(doc, entry);
  if (report.hasText && report.colourPairs.length) {
    drawRows(doc, entry);
    for (const pair of orderedPairs(entry)) drawDetails(doc, report, pair);
  }
}

// ── Document builder ─────────────────────────────────────────────────────────

async function buildDocument(entries, timestamp, failed) {
  const fonts = await loadFonts();
  const doc   = createDocument({
    title: REPORT_TITLE,
    fonts,
    lang:    'en',
    size:    'A4',
    margins: { top: 50, bottom: 50, left: 40, right: 40 },
  });

  drawHeader(doc);
  heading(doc, 2, REPORT_TITLE, 14);
  body(doc, timestamp, { fontSize: 9, fillColor: '#444B55' });
  generatedBy(doc);
  doc.moveDown(0.5);
  const checks = reportChecks(entries[0]?.report);
  body(doc, screenScope(checks));
  body(doc, passScopeNote());
  doc.moveDown(0.5);

  if (entries.length) {
    ensureSpace(doc, 120);
    heading(doc, 2, SUMMARY_HEADING, 14);
    addTable(doc, summaryTable(entries, failed.length));
    doc.moveDown();
  }

  if (failed.length) {
    heading(doc, 2, failedHeading(failed.length), 14);
    drawList(doc, failed.map((f) => failedItem(f.filename, f.error)));
    doc.moveDown();
  }

  if (entries.some((e) => e.report.hasText && e.report.colourPairs.length)) body(doc, REPORT_SIZE_NOTE);

  entries.forEach((entry, i) => drawImage(doc, entry, i === 0));

  doc.moveDown();
  ensureSpace(doc, 80);
  heading(doc, 2, CHECKS_HEADING, 14);
  body(doc, THRESHOLDS_FOOTER, { fontSize: 9, fillColor: '#444B55' }); /* Muted Light --fg-muted */
  generatedBy(doc);

  return doc;
}

// ── Public API ───────────────────────────────────────────────────────────────

export async function downloadPdf(entries, timestamp, filename, failed = []) {
  const blob = await toBlob(await buildDocument(entries, timestamp, failed));
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function buildPdf(entries, timestamp, failed = []) {
  return toBuffer(await buildDocument(entries, timestamp, failed));
}
