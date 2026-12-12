/**
 * PDF export via PDFKit — ISO 14289-1 (PDF/UA-1) compliant.
 *
 * Replaces the pdfmake implementation. Uses the `src/lib/pdf-ua/` wrapper
 * which handles PDFKit 0.18.0 bug workarounds (see ADR 010 and the wrapper's
 * module-level comment).
 *
 * Public API is unchanged:
 *   downloadPdf(entries, timestamp, filename) — browser download
 *
 * Additional export for tests:
 *   buildPdf(entries, timestamp) — returns Promise<Buffer>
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
  artifact,
  toBlob,
  toBuffer,
} from '../lib/pdf-ua/index.js';

import {
  APP_NAME,
  SITE_URL,
  THRESHOLDS_FOOTER,
  DISCLAIMER_TEXT,
  vestibularCheckerUrl,
  VESTIBULAR_CHECKER_FULL_LABEL,
  checkInfoUrl,
  screenshotScaleLine,
  sizeLine,
} from './strings.js';

import {
  pairChecks,
  wcagLine,
  badgeWord,
  advancedLine,
  pairBadges,
  statusWord,
  CHECK_GROUPS,
  reportChecks,
  reportScope,
  resultDetail,
  resultGroups,
  imageBadges,
} from './checks.js';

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
  return { text: label, ...c, font: { size: 8 }, padding: [6, 2, 6, 2] };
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

/**
 * The summary table: one column for each result group that was run (one batch
 * shares one selection), in the screen's words.
 *
 * @param {import('../core/schema.js').AnalysedEntry[]} entries
 */
export function summaryTable(entries) {
  const groups = resultGroups(reportChecks(entries[0]?.report));
  const head = (text) => ({ type: 'TH', scope: 'column', text, font: { src: 'Medium' }, backgroundColor: '#E7EAED' }); /* Muted Light --neutral-bg */
  return {
    columnStyles: [{ width: PAGE_W - RESULT_COL_W * groups.length }, ...groups.map(() => ({ width: RESULT_COL_W }))],
    data: [
      [head('Image'), ...groups.map((g) => head(g.label))],
      ...entries.map((e) => {
        const badges = imageBadges(e.report);
        const cells  = groups.map((g, i) => (badges.length
          ? pillCell(badges[i].status, badgeWord(badges[i]))
          : pillCell('NO_TEXT', 'No text')));
        return [{ text: e.filename }, ...cells];
      }),
    ],
  };
}

// ── Document builder ─────────────────────────────────────────────────────────

async function buildDocument(entries, timestamp) {
  const fonts = await loadFonts();
  const doc   = createDocument({
    title: 'Audit Report',
    fonts,
    lang:    'en',
    size:    'A4',
    margins: { top: 50, bottom: 50, left: 40, right: 40 },
  });

  // ── Branded header ────────────────────────────────────────────────────────
  const HEADER_H     = 88;
  const HEADER_PAD_L = 12;
  const HEADER_TEXT_W = PAGE_W - HEADER_PAD_L * 2;  // 491pt (12pt left + 12pt right inner pad)

  const headerTop = doc.y;
  artifact(doc, (d) => {
    d.rect(doc.page.margins.left, headerTop, PAGE_W, HEADER_H).fill('#234A73'); /* Muted Light --accent */
  });
  doc.y = headerTop + 12;  // top padding inside header

  const h1 = doc.struct('H1');
  doc.addStructure(h1);
  h1.add(() => {
    const x = doc.page.margins.left + HEADER_PAD_L;
    doc.font('Medium').fontSize(18)
       .fillColor('#FFFFFF') /* --accent-text on #234A73 header */
       .text('Image Colour ', x, doc.y, { continued: true, link: null, underline: false, oblique: false, width: HEADER_TEXT_W })
       .fillColor('#FFFFFF') /* keep white: --warm (#703D1F) does not contrast on #234A73 */
       .text('Contrast Checker', { continued: false, link: null, underline: false, oblique: false });
  });
  h1.end();

  // Tagline: write with explicit x to maintain inner padding (addParagraph resets to margin)
  const taglineStruct = doc.struct('P');
  doc.addStructure(taglineStruct);
  taglineStruct.add(() => {
    const x = doc.page.margins.left + HEADER_PAD_L;
    doc.font('Regular').fontSize(8.75).fillColor('#FFFFFF') /* white on #234A73 header */
       .text(
         'Drop in images for WCAG 2.2 AA / AAA compliance and advanced perceptual checks. '
         + 'Runs entirely in your browser — nothing is uploaded.',
         x, doc.y,
         { continued: false, link: null, underline: false, oblique: false, width: HEADER_TEXT_W }
       );
  });
  taglineStruct.end();

  doc.y = headerTop + HEADER_H + 12;

  // ── Report title + timestamp ──────────────────────────────────────────────
  doc.fillColor('#2B3138'); /* Muted Light --fg */
  addHeading(doc, 2, 'Audit Report',            { font: 'Medium', fontSize: 14 });
  addParagraph(doc, `Generated ${timestamp}`,   { fontSize: 9, fillColor: '#444B55' });
  writeParagraph(doc, [
    { text: 'Generated by ',  fontSize: 9, color: '#444B55' },
    { text: APP_NAME,         fontSize: 9, color: '#234A73', link: SITE_URL }, /* Muted Light --accent */
  ]);
  doc.moveDown(0.5);

  // ── Scope: exactly what was checked,  ──
  const scope = reportScope(entries);
  addParagraph(doc, scope.sentence, { font: 'Medium', fontSize: 10, fillColor: '#2B3138' }); /* Muted Light --fg */
  doc.moveDown(0.5);

  // ── Disclaimer ────────────────────────────────────────────────────────────
  const DISCL_H      = 56;
  const DISCL_PAD_L  = 10;
  const DISCL_TEXT_W = PAGE_W - DISCL_PAD_L * 2;  // 495pt

  const disclTop = doc.y;
  artifact(doc, (d) => {
    d.roundedRect(doc.page.margins.left, disclTop, PAGE_W, DISCL_H, 4).fill('#EDE6D2'); /* Muted Light --warn-bg */
  });
  doc.y = disclTop + 10;  // top padding inside block

  const shortDisclaimer = DISCLAIMER_TEXT.replace(
    'This report is generated automatically to help speed up accessibility review. ', ''
  );
  // "Automated analysis only" bold + regular continuation, with inner horizontal padding
  const disclStruct = doc.struct('P');
  doc.addStructure(disclStruct);
  disclStruct.add(() => {
    const x = doc.page.margins.left + DISCL_PAD_L;
    doc.font('Medium').fontSize(9).fillColor('#2B3138') /* Muted Light --fg */
       .text('Automated analysis only', x, doc.y, {
         continued: true, link: null, underline: false, oblique: false, width: DISCL_TEXT_W,
       });
    doc.font('Regular')
       .text(` — ${shortDisclaimer}`, {
         continued: false, link: null, underline: false, oblique: false,
       });
  });
  disclStruct.end();
  doc.y = disclTop + DISCL_H + 12;

  // ── Summary table ─────────────────────────────────────────────────────────
  doc.fillColor('#2B3138'); /* Muted Light --fg */
  addHeading(doc, 2, 'Summary', { font: 'Medium', fontSize: 14 });
  doc.moveDown(0.3);
  doc.table({
    structParent: doc,
    defaultStyle: { fontSize: 10 },
    ...summaryTable(entries),
  });
  doc.moveDown();

  // ── Per-image sections ────────────────────────────────────────────────────
  entries.forEach((entry, idx) => {
    if (idx > 0) doc.addPage();
    doc.fillColor('#2B3138'); /* Muted Light --fg */

    // Heading + preview
    addHeading(doc, 2, entry.filename, { font: 'Medium', fontSize: 14 });
    doc.moveDown(0.3);
    if (entry.previewDataUrl) {
      addFigure(doc, entry.previewDataUrl, `Preview of ${entry.filename}`, { fit: [PAGE_W, 480] });
    }

    // Result line — bold "Result:", one coloured verdict per group, plain detail
    const badges   = imageBadges(entry.report);
    const verdicts = badges.length
      ? badges.map((bd) => ({ text: `${bd.label} ${badgeWord(bd)}`, status: bd.status }))
      : [{ text: 'No text', status: 'NO_TEXT' }];
    const vsColor  = { pass: '#1E5631', fail: '#822727', warn: '#4E3C18', neutral: '#444B55' }; /* Muted Light palette */
    doc.fillColor('#2B3138');
    writeParagraph(doc, [
      { text: 'Result: ', font: 'Medium', fontSize: 10, color: '#2B3138' },
      ...verdicts.flatMap((v, i) => [
        ...(i ? [{ text: ' · ', font: 'Regular', fontSize: 10, color: '#2B3138' }] : []),
        { text: v.text, font: 'Medium', fontSize: 10, color: vsColor[statusStyle(v.status)] },
      ]),
      { text: ` — ${resultDetail(entry.report)}`, font: 'Regular', fontSize: 10, color: '#2B3138' },
    ]);

    if (entry.report.hasText) {
      addParagraph(doc, screenshotScaleLine(entry.screenshotScale), { fontSize: 10, fillColor: '#2B3138' });
    }

    // CVD simulations — 2-column grid matching the reference layout
    if (entry.cbSimAssets && entry.cbSimAssets.length) {
      doc.fillColor('#2B3138');
      addHeading(doc, 3, 'Colour-blindness simulation', { font: 'Medium', fontSize: 12 });
      doc.moveDown(0.3);

      const CVD_COLS    = 2;
      const CVD_GAP     = 15;
      const CVD_COL_W   = Math.floor((PAGE_W - CVD_GAP) / CVD_COLS);  // ~250pt per column
      const CVD_IMG     = CVD_COL_W - 5;   // 245pt: max image dimension per cell
      const CVD_LBL_H   = 20;              // height reserved for label text below image
      const CVD_ROW_GAP = 12;              // gap between grid rows

      for (let row = 0; row < Math.ceil(entry.cbSimAssets.length / CVD_COLS); row++) {
        // Bug 1 fix: guard against row overflowing the page bottom.
        // CVD images are placed at absolute y positions — PDFKit will clip
        // them silently when rowTop + rowHeight exceeds the page bottom.
        // Add a page break before the row if it would not fit.
        const rowContentH = CVD_IMG + CVD_LBL_H;
        const pageBottom  = doc.page.height - doc.page.margins.bottom;
        if (doc.y + rowContentH > pageBottom) {
          doc.addPage();
          doc.y = doc.page.margins.top;
        }
        const rowTop = doc.y;

        // Images row
        for (let col = 0; col < CVD_COLS; col++) {
          const idx   = row * CVD_COLS + col;
          const asset = entry.cbSimAssets[idx];
          if (!asset) continue;

          const imgX = doc.page.margins.left + col * (CVD_COL_W + CVD_GAP);
          // addFigure passes all options to doc.image(), so x/y/fit work fine
          addFigure(doc, asset.dataUrl,
            `${asset.label} colour vision simulation — ${asset.note}`,
            { fit: [CVD_IMG, CVD_IMG], x: imgX, y: rowTop }
          );
        }

        // Labels row — rendered at fixed y below the image row
        const labelY = rowTop + CVD_IMG + 4;
        for (let col = 0; col < CVD_COLS; col++) {
          const idx   = row * CVD_COLS + col;
          const asset = entry.cbSimAssets[idx];
          if (!asset) continue;

          const lblX      = doc.page.margins.left + col * (CVD_COL_W + CVD_GAP);
          const lblStruct = doc.struct('P');
          doc.addStructure(lblStruct);
          lblStruct.add(() => {
            doc.font('Regular').fontSize(8).fillColor('#444B55') /* Muted Light --fg-muted */
               .text(`${asset.label} — ${asset.note}`, lblX, labelY, {
                 continued: false, link: null, underline: false, oblique: true, width: CVD_COL_W,
               });
          });
          lblStruct.end();
        }

        doc.y  = labelY + CVD_LBL_H + CVD_ROW_GAP;
        doc._x = doc.page.margins.left;  // reset cursor after absolute-positioned grid labels
      }
      // Bug 2 fix: explicitly reset x to the left margin after the CVD grid.
      // Absolute-positioned image rendering can leave doc.x stranded at the
      // right-column position (e.g. 305pt) when a page overflow occurs mid-loop.
      doc.x = doc.page.margins.left;
      doc.moveDown(0.5);
    }

    // Contrast results + per-pair blocks
    if (entry.report.hasText && entry.report.colourPairs && entry.report.colourPairs.length) {
      doc.fillColor('#2B3138');
      addHeading(doc, 3, 'Contrast results', { font: 'Medium', fontSize: 12 });
      doc.moveDown(0.3);
      for (const line of [wcagLine(entry.report), advancedLine(entry.report)]) {
        if (line) addParagraph(doc, line, { fontSize: 10, fillColor: '#444B55', oblique: true }); /* Muted Light --fg-muted */
      }
      const on = reportChecks(entry.report);

      const assetMap = new Map((entry.pairAssets || []).map((a) => [a.pair, a]));

      for (const pair of entry.report.colourPairs) {
        const asset = assetMap.get(pair);
        doc.moveDown(0.5);
        doc.fillColor('#2B3138');

        // 1.9.1 Swatch (decorative) + badge strip + hex pair label
        if (asset?.swatchDataUrl) {
          const swatchY = doc.y;
          artifact(doc, (d) => {
            d.image(asset.swatchDataUrl, doc.page.margins.left, swatchY, { width: 48, height: 14 });
          });
          doc.y = swatchY + 18;
        }
        const badges = pairBadges(pair, on)
          .map((b) => `${b.short} ${badgeWord(b)}`)
          .join('    ');
        addParagraph(doc,
          `${badges}    Background ${pair.bgHex}  ·  Foreground ${pair.fgHex}`,
          { font: 'Regular', fontSize: 10, fillColor: '#2B3138' }
        );

        addParagraph(doc, sizeLine(pair), { font: 'Regular', fontSize: 9, fillColor: '#2B3138' });

        // 1.9.2 Examples + links (with working hyperlinks)
        const webaim = `https://webaim.org/resources/contrastchecker/?fcolor=${pair.fgHex.slice(1)}&bcolor=${pair.bgHex.slice(1)}`;
        const exampleSpans = pair.examples && pair.examples.length
          ? [{ text: pair.examples.map((e) => `"${e}"`).join(', ') + '   ', fontSize: 9, color: '#444B55', oblique: true }]
          : [];
        writeParagraph(doc, [
          ...exampleSpans,
          { text: `Check ${pair.fgHex}/${pair.bgHex} on WebAIM Contrast Checker`, fontSize: 9, color: '#234A73', link: webaim }, /* Muted Light --accent */
          { text: '   ',                             fontSize: 9, color: '#444B55' },
          { text: VESTIBULAR_CHECKER_FULL_LABEL,     fontSize: 9, color: '#234A73', link: vestibularCheckerUrl(pair.fgHex, pair.bgHex) },
        ]);

        // 1.9.3 Checks table — Check column cells carry hyperlinks (requires addTable)
        const checks     = pairChecks(pair, on);
        const tableData  = [[
          { type: 'TH', scope: 'column', content: 'Check',         font: 'Medium', fontSize: 9, backgroundColor: '#E7EAED' }, /* Muted Light --neutral-bg */
          { type: 'TH', scope: 'column', content: 'Value',         font: 'Medium', fontSize: 9, backgroundColor: '#E7EAED' },
          { type: 'TH', scope: 'column', content: 'Status',        font: 'Medium', fontSize: 9, backgroundColor: '#E7EAED' },
          { type: 'TH', scope: 'column', content: 'What it means', font: 'Medium', fontSize: 9, backgroundColor: '#E7EAED' },
        ]];

        for (const grp of CHECK_GROUPS) {
          if (!checks.some((ch) => ch.group === grp.id)) continue;
          tableData.push([
            { type: 'TH', scope: 'row', content: grp.label,
              font: 'Medium', fontSize: 8,
              backgroundColor: '#D2D8DE', color: '#2B3138' }, /* Muted Light --border / --fg */
            { content: '' }, { content: '' }, { content: '' },
          ]);
          for (const c of checks.filter((ch) => ch.group === grp.id)) {
            const pill = pillCell(c.status);
            tableData.push([
              { content: [{ text: c.label, link: checkInfoUrl(c.id), color: '#234A73', underline: true }] }, /* Muted Light --accent */
              { content: c.value || '—' },
              { content: pill.text, backgroundColor: pill.backgroundColor, color: pill.color, fontSize: 8 },
              { content: c.detail, oblique: true },
            ]);
          }
        }

        doc.moveDown(0.3);
        addTable(doc, {
          rows: tableData,
          columnStyles: [
            { width: 110 }, { width: 80 }, { width: 80 }, { width: 225 },
          ],
        });

        // 1.9.4 Clip image (conditional)
        if (asset?.clipDataUrl) {
          addParagraph(doc, 'Where this combination appears:', {
            fontSize: 9, fillColor: '#444B55', oblique: true, /* Muted Light --fg-muted */
          });
          addFigure(doc, asset.clipDataUrl,
            `Cropped region showing where ${pair.bgHex} background with `
            + `${pair.fgHex} foreground text appears in the image`,
            { width: 360 }
          );
        }
      }
    }
  });

  // ── Footer ────────────────────────────────────────────────────────────────
  doc.moveDown();
  doc.fillColor('#2B3138');
  addParagraph(doc, THRESHOLDS_FOOTER, { fontSize: 9, fillColor: '#444B55', oblique: true }); /* Muted Light --fg-muted */
  writeParagraph(doc, [
    { text: 'Generated by ', fontSize: 9, color: '#444B55' },
    { text: APP_NAME,        fontSize: 9, color: '#234A73', link: SITE_URL }, /* Muted Light --accent */
  ]);

  return doc;
}

// ── Public API ───────────────────────────────────────────────────────────────

export async function downloadPdf(entries, timestamp, filename) {
  const blob = await toBlob(await buildDocument(entries, timestamp));
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function buildPdf(entries, timestamp) {
  return toBuffer(await buildDocument(entries, timestamp));
}
