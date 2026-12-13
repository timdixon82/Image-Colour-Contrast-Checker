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
  APP_NAME, SITE_URL, THRESHOLDS_FOOTER, DISCLAIMER_TEXT, passScopeNote, checkInfoUrl,
  vestibularCheckerUrl, webaimCheckerUrl, VESTIBULAR_CHECKER_BRAND_LABEL, WEBAIM_LABEL,
  checkerLinkName, CHECK_ELSEWHERE, densityLine, sizeLine,
  REPORT_TITLE, SUMMARY_HEADING, IMAGES_HEADING, PAIRS_HEADING, CHECKS_HEADING,
  SUMMARY_COLUMNS, PAIR_COLUMNS, CHECK_COLUMNS, RESULT_LABEL, NO_TEXT, DEPENDS_ON_SIZE,
  uncheckedHeading, uncheckedItem, UNCHECKED_NOTE,
  REPORT_SIZE_NOTE, CLIP_CAPTION, CB_SIM_HEADING, CB_SIM_NOTE, cbSimAlt, clipAlt, previewAlt,
  textColourLabel, backgroundLabel, pairHeading, textItems, failedHeading, failedItem,
} from './strings.js';

import {
  pairChecks, wcagLine, advancedLine, badgeWord, statusWord, CHECK_GROUPS,
  reportChecks, reportScope, imageBadges, resultDetail, resultCells, resultGroups, orderedPairs, dependsOnSize,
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
  { name: 'text on disclaimer panel',      fg: '#2B3138', bg: '#EDE6D2' },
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
const RESULT_COL_W = 90;
// Summary table words: file names and results alike, above the 10 pt body text.
const SUMMARY_SIZE = 11;
// Colours, then text and size, then a column for each result: adds up to PAGE_W.
const COLOURS_COL_W = 120;
const PAIR_RESULT_COL_W = 80;

// ── Helpers ──────────────────────────────────────────────────────────────────

function statusStyle(status) {
  if (status === 'NO_TEXT') return 'neutral';
  if (status === 'PASS' || status === 'SAFE') return 'pass';
  if (status === 'FAIL' || status === 'HIGH') return 'fail';
  return 'warn';
}

function pillCell(status, label = statusWord(status)) {
  // Muted Light palette — print-safe; all five checkers SAFE/PASS.
  const colours = {
    pass:    { backgroundColor: '#DDEEE2', color: '#1E5631' },
    fail:    { backgroundColor: '#F0DCDC', color: '#822727' },
    warn:    { backgroundColor: '#EDE6D2', color: '#4E3C18' },
    neutral: { backgroundColor: '#E7EAED', color: '#444B55' },
  };
  const c = colours[statusStyle(status)] || colours.neutral;
  return { text: label, ...c, font: { size: SUMMARY_SIZE }, padding: [6, 2, 6, 2] };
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

/** Words and colours for one result cell, in the screen's words. */
function resultText(cell) {
  return cell.depends ? `${cell.text}\n${DEPENDS_ON_SIZE}` : cell.text;
}

/**
 * The summary table: the screen's columns and words.
 *
 * @param {import('../core/schema.js').AnalysedEntry[]} entries
 */
export function summaryTable(entries) {
  const head = (text) => ({ type: 'TH', scope: 'column', text, font: { src: 'Medium' }, backgroundColor: '#E7EAED' }); /* Muted Light --neutral-bg */
  const groups = resultGroups(reportChecks(entries[0]?.report));
  return {
    columnStyles: [{ width: PAGE_W - RESULT_COL_W * groups.length }, ...groups.map(() => ({ width: RESULT_COL_W }))],
    data: [
      [...SUMMARY_COLUMNS, ...groups.map((g) => g.label)].map(head),
      ...entries.map((e) => [
        { text: e.filename, font: { size: SUMMARY_SIZE } },
        ...resultCells(e.report).map((c) => pillCell(c.status ?? 'NO_TEXT', resultText(c))),
      ]),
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

/**
 * A heading, any lines of text and an image, kept on one page. PDFKit must
 * never break the page inside the Figure itself.
 */
function figureBlock(doc, { heading, lines = [], src, alt, box }) {
  const height = fittedHeight(doc, src, box);
  ensureSpace(doc, height + (heading ? 30 : 0) + lines.length * 16);
  if (heading) addHeading(doc, heading.level, heading.text, { font: 'Medium', fontSize: heading.size });
  for (const line of lines) addParagraph(doc, line, { font: 'Regular', fontSize: 10, fillColor: '#2B3138' });
  const top = doc.y;
  addFigure(doc, src, alt, { fit: box });
  doc.x = doc.page.margins.left;
  doc.y = top + height + 8;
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

function drawDisclaimer(doc) {
  const PAD   = 10;
  const textW = PAGE_W - PAD * 2;
  doc.font('Regular').fontSize(9);
  const height = doc.heightOfString(DISCLAIMER_TEXT, { width: textW }) + PAD * 2;
  const top  = doc.y;
  const left = doc.page.margins.left;
  artifact(doc, (d) => {
    d.roundedRect(left, top, PAGE_W, height, 4).fill('#EDE6D2'); /* Muted Light --warn-bg */
  });
  const p = doc.struct('P');
  doc.addStructure(p);
  p.add(() => {
    doc.font('Regular').fontSize(9).fillColor('#2B3138') /* Muted Light --fg */
       .text(DISCLAIMER_TEXT, left + PAD, top + PAD, { link: null, underline: false, oblique: false, width: textW });
  });
  p.end();
  doc.x = left;
  doc.y = top + height + 12;
}

/** The image's result line: each group named, as the screen's badges are. */
function drawResultLine(doc, report) {
  const colours = { pass: '#1E5631', fail: '#822727', warn: '#4E3C18', neutral: '#444B55' }; /* Muted Light palette */
  const on = reportChecks(report);
  const verdicts = imageBadges(report).map((b) => ({
    text: `${b.label}: ${badgeWord(b)}` + (dependsOnSize(report.colourPairs, b.id, on) ? ` (${DEPENDS_ON_SIZE})` : ''),
    status: b.status,
  }));
  if (!verdicts.length) verdicts.push({ text: NO_TEXT, status: 'NO_TEXT' });
  writeParagraph(doc, [
    { text: `${RESULT_LABEL} `, font: 'Medium', fontSize: 10, color: '#2B3138' },
    ...verdicts.flatMap((v, i) => [
      ...(i ? [{ text: ' · ', font: 'Regular', fontSize: 10, color: '#2B3138' }] : []),
      { text: v.text, font: 'Medium', fontSize: 10, color: colours[statusStyle(v.status)] },
    ]),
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

/** A column header cell for addTable. */
const th = (content) => ({
  type: 'TH', scope: 'column', content, font: 'Medium', fontSize: 9, backgroundColor: '#E7EAED', /* Muted Light --neutral-bg */
});

/** One colour pair: its heading, its row from the screen's table, then all the detail. */
function drawPair(doc, report, pair, asset) {
  const on   = reportChecks(report);
  const twin = report.colourPairs.some((q) => q !== pair && q.fgHex === pair.fgHex && q.bgHex === pair.bgHex);

  doc.moveDown(0.5);
  ensureSpace(doc, 150);
  heading(doc, 5, pairHeading(pair, twin), 11);
  const words = pair.examples.map((e) => `"${e}"`).join(', ');
  const groups = resultGroups(on);
  const textW = PAGE_W - COLOURS_COL_W - PAIR_RESULT_COL_W * groups.length;
  addTable(doc, {
    columnStyles: [COLOURS_COL_W, textW, ...groups.map(() => PAIR_RESULT_COL_W)].map((width) => ({ width })),
    rows: [
      [...PAIR_COLUMNS, ...groups.map((g) => g.label)].map(th),
      [
        { type: 'TH', scope: 'row', fontSize: 9, swatches: [pair.fgHex, pair.bgHex],
          content: `${textColourLabel(pair.fgHex)}\n${backgroundLabel(pair.bgHex)}` },
        { fontSize: 9, content: [words, textItems(pair.bboxes.length), sizeLine(pair)].filter(Boolean).join('\n') },
        ...resultCells(report, pair).map((c) => {
          const pill = pillCell(c.status ?? 'NO_TEXT', resultText(c));
          return { content: pill.text, backgroundColor: pill.backgroundColor, color: pill.color, fontSize: 9 };
        }),
      ],
    ],
  });
  doc.moveDown(0.5);

  const checks = pairChecks(pair, on);
  const rows = [CHECK_COLUMNS.map(th)];
  for (const grp of CHECK_GROUPS) {
    if (!checks.some((ch) => ch.group === grp.id)) continue;
    rows.push([
      { type: 'TH', scope: 'row', content: grp.label,
        font: 'Medium', fontSize: 8,
        backgroundColor: '#D2D8DE', color: '#2B3138' }, /* Muted Light --border / --fg */
      { content: '' }, { content: '' }, { content: '' },
    ]);
    for (const c of checks.filter((ch) => ch.group === grp.id)) {
      const pill = pillCell(c.status);
      rows.push([
        { content: [{ text: c.label, link: checkInfoUrl(c.id), color: '#234A73', underline: true }] }, /* Muted Light --accent */
        { content: c.value || '—' },
        { content: pill.text, backgroundColor: pill.backgroundColor, color: pill.color, fontSize: 8 },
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

  if (asset?.clipDataUrl) {
    doc.moveDown(0.3);
    figureBlock(doc, { lines: [CLIP_CAPTION], src: asset.clipDataUrl, alt: clipAlt(pair), box: [360, 320] });
  }
}

/** The four colour-blindness pictures, two to a row. */
function drawSimulations(doc, entry) {
  const COL_GAP = 15;
  const COL_W   = Math.floor((PAGE_W - COL_GAP) / 2);
  const BOX     = [COL_W - 5, COL_W - 5];
  const LABEL_H = 20;
  const assets  = entry.cbSimAssets;
  const rowH    = fittedHeight(doc, assets[0].dataUrl, BOX) + 4 + LABEL_H;

  doc.moveDown(0.5);
  ensureSpace(doc, rowH + 60);
  heading(doc, 4, CB_SIM_HEADING, 12);
  body(doc, CB_SIM_NOTE);
  doc.moveDown(0.3);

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
           .text(`${asset.label}: ${asset.note}`, x(col), rowTop + rowH - LABEL_H, {
             continued: false, link: null, underline: false, oblique: true, width: COL_W,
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
  const preview = entry.previewDataUrl;
  const box = [PAGE_W, 360];
  if (first) {
    ensureSpace(doc, 70 + (preview ? fittedHeight(doc, preview, box) : 0));
    heading(doc, 2, IMAGES_HEADING, 14);
  } else {
    doc.addPage();
  }

  if (preview) {
    figureBlock(doc, { heading: { level: 3, text: filename, size: 13 }, src: preview, alt: previewAlt(filename), box });
  } else {
    heading(doc, 3, filename, 13);
  }

  drawResultLine(doc, report);
  // Reports only: one sentence naming what failed or passed.
  if (report.hasText) body(doc, resultDetail(report));
  if (report.hasText) body(doc, densityLine(entry.screenshotScale));
  const missed = report.unchecked ?? [];
  if (missed.length) {
    doc.moveDown(0.5);
    ensureSpace(doc, 80);
    heading(doc, 4, uncheckedHeading(missed.length), 12);
    body(doc, UNCHECKED_NOTE);
    drawList(doc, missed.map(uncheckedItem));
  }

  if (report.hasText && report.colourPairs.length) {
    doc.moveDown(0.5);
    ensureSpace(doc, 230);
    heading(doc, 4, PAIRS_HEADING, 12);
    for (const line of [wcagLine(report), advancedLine(report)]) if (line) body(doc, line);
    body(doc, REPORT_SIZE_NOTE, { fillColor: '#444B55' }); /* Muted Light --fg-muted */
    const assetMap = new Map((entry.pairAssets || []).map((a) => [a.pair, a]));
    for (const pair of orderedPairs(entry)) drawPair(doc, report, pair, assetMap.get(pair));
  }

  if (entry.cbSimAssets?.length) drawSimulations(doc, entry);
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
  body(doc, reportScope(entries).sentence, { font: 'Medium' });
  body(doc, passScopeNote());
  doc.moveDown(0.5);
  drawDisclaimer(doc);

  if (failed.length) {
    heading(doc, 2, failedHeading(failed.length), 14);
    drawList(doc, failed.map((f) => failedItem(f.filename, f.error)));
    doc.moveDown();
  }

  ensureSpace(doc, 90);
  heading(doc, 2, SUMMARY_HEADING, 14);
  doc.table({
    structParent: doc,
    defaultStyle: { fontSize: 10 },
    ...summaryTable(entries),
  });
  doc.x = doc.page.margins.left;
  doc.moveDown();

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
