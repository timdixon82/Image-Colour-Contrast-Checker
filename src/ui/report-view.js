/**
 * DOM renderer for the report (summary table + per-image cards).
 * Consumes AnalysedEntry objects (see core/schema.js).
 *
 * @module ui/report-view
 */

import { makeClip, makePreview, makeThumb, makeCbSim, lineStart } from '../render/canvas.js';
import {
  THRESHOLDS_FOOTER, DISCLAIMER_TEXT, CVD_TYPES,
  vestibularCheckerUrl, VESTIBULAR_CHECKER_BRAND_LABEL, webaimCheckerUrl, WEBAIM_LABEL, checkerLinkName,
  RESULT_LABEL, CHECK_COLUMNS, cbSimAlt, previewAlt,
  SUMMARY_HEADING, PAIRS_HEADING, ABOUT_LABEL, resultsFor, SUMMARY_COLUMNS, PAIR_COLUMNS,
  NO_TEXT, DEPENDS_ON_SIZE, textColourLabel, backgroundLabel, pairButtonName,
  textItems, CLIP_CAPTION, CHECK_ELSEWHERE, CB_SIM_HEADING, CB_SIM_NOTE, cbSimSummary,
  DENSITY_HELP,
  SIZE_CHOICES, SIZE_NOTE, sizeControlLabel, sizeStatus, isOverridden, effectiveLarge
}                                                                   from '../export/strings.js';
import {
  pairChecks, wcagLine, advancedLine,
  imageBadges, statusWord, CHECK_GROUPS, reportChecks, badgeWord, rowTone, orderedPairs, resultCells, dependsOnSize
}                                                                   from '../export/checks.js';
import { densityControl } from './settings.js';
import { explanation } from './glossary.js';

const DENSITY_HELP_ID = 'density-help-results';

/**
 * @param {HTMLElement} headerEl
 * @param {string} timestamp
 * @param {{ sentence: string }} scope  from reportScope(); says exactly what was checked
 */
export function renderResultsHeader(headerEl, timestamp, scope) {
  headerEl.innerHTML = '';

  const time = document.createElement('p');
  time.className   = 'timestamp';
  time.textContent = timestamp;

  const disc = document.createElement('div');
  disc.className = 'results-disclaimer';
  disc.setAttribute('role', 'note');
  disc.innerHTML =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
    + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'
    + '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/>'
    + '<line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
    + `<span>${DISCLAIMER_TEXT}</span>`;

  const scopeP = document.createElement('p');
  scopeP.className   = 'report-scope';
  scopeP.textContent = scope.sentence;

  headerEl.append(time, scopeP);
  headerEl.append(disc);
}

export function renderThresholdsFooter(footerEl) {
  footerEl.innerHTML = '';
  const p = document.createElement('p');
  p.className   = 'thresholds-line';
  p.textContent = THRESHOLDS_FOOTER;
  footerEl.append(p);
}

/**
 * @param {HTMLElement} summaryEl
 * @param {Array<ReturnType<typeof summaryItemFromEntry>>} items
 */
export function renderSummary(summaryEl, items) {
  summaryEl.innerHTML = '';
  if (!items.length) return;

  const h3 = document.createElement('h3');
  h3.textContent = SUMMARY_HEADING;
  summaryEl.append(h3);

  const { scroll, tbody } = buildTable('summary-table', SUMMARY_COLUMNS);

  for (const item of items) {
    const tr = document.createElement('tr');

    const nameCell = document.createElement('th');
    nameCell.scope = 'row';
    const anchor = document.createElement('a');
    anchor.href        = `#card-${item.id}`;
    anchor.className   = 'summary-link';
    // Moved by script: a hash change would add a history entry between steps.
    anchor.addEventListener('click', (e) => {
      e.preventDefault();
      const title = document.querySelector(`#card-${item.id} .image-card-title`);
      title?.focus();
      title?.scrollIntoView({ block: 'start' });
    });
    if (item.thumb) anchor.append(item.thumb);
    const name = document.createElement('span');
    name.textContent = item.filename;
    anchor.append(name);
    nameCell.append(anchor);
    tr.append(nameCell);

    for (const cell of item.cells) tr.append(resultCell(cell));
    tbody.append(tr);
  }

  summaryEl.append(scroll);
}

/**
 * Render a single per-image card and append it to cardsEl.
 * Also populates entry.previewDataUrl, entry.pairAssets and entry.cbSimAssets
 * so the export modules can consume them without touching the DOM again.
 *
 * @param {HTMLElement} cardsEl
 * @param {Object} entry  App-internal entry augmented with sourceCanvas
 * @param {(entry: Object, scale: number) => void} onScaleChange  must update
 *   entry.report; the card then redraws its results.
 * @param {(entry: Object, pair: Object, choice: string) => void} onSizeChange
 *   must update the pair and entry.report; the card then redraws its results.
 */
export function renderImageCard(cardsEl, entry, onScaleChange, onSizeChange) {
  const { id, filename, sourceCanvas, report } = entry;

  if (!cardsEl.firstChild) {
    const help = document.createElement('p');
    help.id          = DENSITY_HELP_ID;
    help.className   = 'scale-help';
    help.textContent = DENSITY_HELP;
    cardsEl.append(help);
  }

  const card = document.createElement('article');
  card.className = cardClass(report);
  card.id = `card-${id}`;

  const title = document.createElement('h3');
  title.className   = 'image-card-title';
  title.textContent = resultsFor(filename);
  title.tabIndex    = -1;
  card.append(title);

  // Preview image — canvas does not support the alt attribute; role="img"
  // plus aria-label is the correct pattern (matches the CBSim canvas below).
  const preview = makePreview(sourceCanvas, 600);
  preview.canvas.className = 'image-card-preview';
  preview.canvas.setAttribute('role', 'img');
  preview.canvas.setAttribute('aria-label', previewAlt(filename));
  card.append(preview.canvas);
  entry.previewDataUrl = preview.dataUrl;

  // Redraws the results after a size choice. Focus returns to the same control
  // and the rows that were open stay open.
  const onPairSize = (pairIndex, choice) => {
    const open = [...results.querySelectorAll('.result-detail, .about-row')]
      .filter((row) => !row.hidden).map((row) => row.id);
    onSizeChange(entry, entry.report.colourPairs[pairIndex], choice);
    redraw(open);
    document.getElementById(`size-${entry.id}-${pairIndex}`)?.focus();
  };

  // Only the result line and the results are replaced.
  const redraw = (open) => {
    card.className = cardClass(entry.report);
    const next = buildResultLine(entry.report);
    resultLine.replaceWith(next);
    resultLine = next;
    results.replaceChildren();
    entry.pairAssets = [];
    renderContrastResults(results, entry, onPairSize, open);
  };

  let resultLine = buildResultLine(report);
  card.append(resultLine);
  // Density only affects text size, so an image without text has no choice to make.
  if (report.hasText) {
    // The control is not replaced, so focus stays on it.
    card.append(densityControl(entry, DENSITY_HELP_ID, (scale) => {
      onScaleChange(entry, scale);
      redraw([]);
    }));
  }

  const results = document.createElement('div');
  card.append(results);
  entry.pairAssets = [];
  if (report.hasText && report.colourPairs.length) {
    renderContrastResults(results, entry, onPairSize);
  }

  // Colour-blindness simulation — applies to the whole image, text or not
  renderCbSim(card, entry);

  cardsEl.append(card);
  return card;
}

// ── Internal helpers ─────────────────────────────────────────────────────────

function cardClass(report) {
  const clean = () => report.colourPairs.every((p) => rowTone(p, reportChecks(report)) === 'pass');
  let tone = 'no-text';
  if (report.flag) tone = 'fail';
  else if (report.verdict === 'PASS') tone = clean() ? 'pass' : 'warn';
  return `image-card image-card-${tone}`;
}

/** A scrolling table with column headers and an empty body. */
function buildTable(className, columns) {
  const scroll = document.createElement('div');
  scroll.className = 'table-scroll';
  const table = document.createElement('table');
  table.className = className;
  const head = document.createElement('tr');
  for (const text of columns) {
    const th = document.createElement('th');
    th.scope       = 'col';
    th.textContent = text;
    head.append(th);
  }
  const thead = document.createElement('thead');
  thead.append(head);
  const tbody = document.createElement('tbody');
  table.append(thead, tbody);
  scroll.append(table);
  return { scroll, tbody };
}

function dependsNote() {
  const note = document.createElement('span');
  note.className   = 'depends-note';
  note.textContent = DEPENDS_ON_SIZE;
  return note;
}

/** One result under its column heading: the word, plus a size warning if it applies. */
function resultCell({ text, status, depends }) {
  const td = document.createElement('td');
  if (!status) {
    td.textContent = text;
    return td;
  }
  td.append(pill(text, status));
  if (depends) td.append(dependsNote());
  return td;
}

/** The labelled native select that sets one colour pair's text size. */
function buildSizeControl(p, id, twin, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'size-control';

  const label = document.createElement('label');
  label.htmlFor     = id;
  label.className   = 'sr-only';
  label.textContent = sizeControlLabel(p, twin);

  const select = document.createElement('select');
  select.id        = id;
  select.className = 'theme-select size-select';
  for (const o of SIZE_CHOICES) select.add(new Option(o.label, o.value));
  select.value = effectiveLarge(p) ? 'large' : 'small';
  select.addEventListener('change', () => onChange(select.value));
  wrap.append(label, select);

  if (isOverridden(p)) {
    const status = document.createElement('span');
    status.id          = `${id}-status`;
    status.className   = 'size-status';
    status.textContent = sizeStatus(p);
    select.setAttribute('aria-describedby', status.id);
    wrap.append(status);
  }
  return wrap;
}

/**
 * The card's "Result" line: the two formal WCAG levels and the rolled-up
 * Advanced-checks verdict as separate badges.
 *
 * @param {import('../core/schema.js').ReportData} report
 * @returns {HTMLElement}
 */
function buildResultLine(report) {
  const line = document.createElement('p');
  line.className = 'image-card-result';

  const strong = document.createElement('strong');
  strong.textContent = RESULT_LABEL;
  line.append(strong, document.createTextNode(' '));

  if (report.hasText && report.colourPairs.length) {
    const badges = document.createElement('span');
    badges.className = 'card-verdict';
    for (const b of imageBadges(report)) {
      badges.append(badge(b));
      if (dependsOnSize(report.colourPairs, b.id, reportChecks(report))) badges.append(dependsNote());
    }
    line.append(badges);
  } else {
    line.append(document.createTextNode(NO_TEXT));
  }
  return line;
}

/**
 * Append a colour-blindness simulation grid: the source image transformed for
 * each common colour-vision deficiency. Also populates entry.cbSimAssets so
 * the export modules can embed the same images without redrawing.
 *
 * @param {HTMLElement} card
 * @param {Object} entry  Augmented entry with sourceCanvas + filename
 */
function renderCbSim(card, entry) {
  const { sourceCanvas, filename } = entry;

  const heading = document.createElement('h4');
  heading.textContent = CB_SIM_HEADING;
  card.append(heading);

  const details = document.createElement('details');
  details.className = 'cb-sim-details';
  const summary = document.createElement('summary');
  summary.textContent = cbSimSummary(filename);
  details.append(summary);

  const note = document.createElement('p');
  note.className   = 'cb-sim-note';
  note.textContent = CB_SIM_NOTE;
  details.append(note);

  const grid = document.createElement('div');
  grid.className = 'cb-sim-grid';
  entry.cbSimAssets = [];

  for (const t of CVD_TYPES) {
    const sim = makeCbSim(sourceCanvas, t.key, 600);

    const figure = document.createElement('figure');
    figure.className = 'cb-sim-figure';

    sim.canvas.className = 'cb-sim-canvas';
    sim.canvas.setAttribute('role', 'img');
    sim.canvas.setAttribute('aria-label', cbSimAlt(filename, t));

    const caption = document.createElement('figcaption');
    caption.className = 'cb-sim-caption';
    caption.innerHTML = `<strong>${escapeHtml(t.label)}</strong><span>${escapeHtml(t.note)}</span>`;

    figure.append(sim.canvas, caption);
    grid.append(figure);

    entry.cbSimAssets.push({ key: t.key, label: t.label, note: t.note, dataUrl: sim.dataUrl });
  }

  details.append(grid);
  card.append(details);
}

/**
 * Append the table of colour combinations: one row per pair with the colours
 * (row header and expand button), the text and its size, and one column each
 * for WCAG AA, WCAG AAA and the Advanced checks. The expanded row holds every
 * check. Rows stay collapsed until the reader chooses to open them.
 *
 * @param {HTMLElement} card
 * @param {Object} entry
 * @param {(pairIndex: number, choice: string) => void} onPairSize
 * @param {string[]} [openRows]  ids of the detail and About rows that start open
 */
function renderContrastResults(card, entry, onPairSize, openRows = []) {
  const { id, sourceCanvas, report } = entry;
  const pairs = report.colourPairs;
  const on    = reportChecks(report);

  const heading = document.createElement('h4');
  heading.textContent = PAIRS_HEADING;
  card.append(heading);

  // Split summary: one line for WCAG checks, one for Advanced checks
  const summaryGroup = document.createElement('div');
  summaryGroup.className   = 'results-summary-group';
  summaryGroup.setAttribute('aria-live', 'polite');
  summaryGroup.setAttribute('aria-atomic', 'true');

  for (const text of [wcagLine(report), advancedLine(report)]) {
    if (!text) continue;
    const line = document.createElement('p');
    line.className   = 'results-overall';
    line.textContent = text;
    summaryGroup.append(line);
  }
  card.append(summaryGroup);

  const sizeNote = document.createElement('p');
  sizeNote.className   = 'size-help';
  sizeNote.textContent = SIZE_NOTE;
  card.append(sizeNote);

  const { scroll, tbody } = buildTable('results-table', PAIR_COLUMNS);

  // The order is fixed when the image is analysed, so a size change never moves a row.
  entry.pairOrder = orderedPairs(entry);

  for (const p of entry.pairOrder) {
    const i      = pairs.indexOf(p);
    const twin   = pairs.some((q) => q !== p && q.fgHex === p.fgHex && q.bgHex === p.bgHex);
    const clip   = makeClip(sourceCanvas, p.bboxes);
    const crop   = makeClip(sourceCanvas, p.bboxes.slice(0, 1).map(lineStart), 4, false);
    entry.pairAssets.push({ pair: p, clipDataUrl: clip.dataUrl });

    const detailId = `detail-${id}-${i}`;

    // ── Collapsed header row ──
    const hdr = document.createElement('tr');
    hdr.className = `result-row result-row-${rowTone(p, on)}`;

    const colourCell = document.createElement('th');
    colourCell.scope = 'row';
    const toggle = document.createElement('button');
    toggle.type      = 'button';
    toggle.className = 'row-toggle';
    toggle.setAttribute('aria-controls', detailId);
    toggle.setAttribute('aria-label', pairButtonName(p, twin));
    const caret = document.createElement('span');
    caret.className = 'caret';
    caret.setAttribute('aria-hidden', 'true');
    const hexes = document.createElement('span');
    hexes.className = 'pair-hexes';
    // The space keeps the visible words inside the spoken name (WCAG 2.5.3); flex hides it.
    hexes.append(
      colourLine(textColourLabel(p.fgHex), p.fgHex), ' ',
      colourLine(backgroundLabel(p.bgHex), p.bgHex)
    );
    toggle.append(caret, hexes);
    colourCell.append(toggle);

    const textCell = document.createElement('td');
    crop.canvas.className = 'row-crop';
    crop.canvas.setAttribute('aria-hidden', 'true');
    const words = document.createElement('div');
    words.className   = 'examples';
    words.textContent = p.examples.map((e) => `"${e}"`).join(', ');
    const count = document.createElement('div');
    count.className   = 'item-count';
    count.textContent = textItems(p.bboxes.length);
    textCell.append(crop.canvas, words, count,
      buildSizeControl(p, `size-${id}-${i}`, twin, (choice) => onPairSize(i, choice)));

    hdr.append(colourCell, textCell);
    for (const cell of resultCells(report, p)) hdr.append(resultCell(cell));

    // ── Expandable detail row ──
    clip.canvas.setAttribute('aria-hidden', 'true');
    const det = document.createElement('tr');
    det.className = 'result-detail';
    det.id = detailId;
    const detCell = document.createElement('td');
    detCell.colSpan = PAIR_COLUMNS.length;
    detCell.append(buildDetailPanel(p, clip.canvas, on, `about-${id}-${i}`, openRows));
    det.append(detCell);

    const show = (open) => {
      det.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      caret.textContent = open ? '▾' : '▸';
    };
    show(openRows.includes(detailId));
    toggle.addEventListener('click', () => show(det.hidden));

    tbody.append(hdr, det);
  }

  card.append(scroll);
}

/**
 * Build the expanded detail panel for one colour pair: a table of every check,
 * split into WCAG-compliance and Advanced-check groups, the links to other
 * checkers, then the cropped image region.
 *
 * @param {Object} p             ColourPair (see core/schema.js)
 * @param {HTMLCanvasElement} clipCanvas
 * @param {string[]} on  the check ids that were run
 * @param {string} aboutId  id prefix for the check explanations
 * @param {string[]} openRows
 * @returns {HTMLElement}
 */
function buildDetailPanel(p, clipCanvas, on, aboutId, openRows) {
  const panel = document.createElement('div');
  panel.className = 'detail-panel';

  const scroll = document.createElement('div');
  scroll.className = 'table-scroll';

  const table = document.createElement('table');
  table.className = 'check-table';
  table.innerHTML = `
    <thead>
      <tr>${CHECK_COLUMNS.map((c) => `<th scope="col">${c}</th>`).join('')}</tr>
    </thead>
    <tbody></tbody>
  `;
  const tbody = table.querySelector('tbody');
  const checks = pairChecks(p, on);

  for (const grp of CHECK_GROUPS) {
    if (!checks.some((check) => check.group === grp.id)) continue;
    const groupRow = document.createElement('tr');
    groupRow.className = 'check-group-row';
    const gh = document.createElement('th');
    gh.colSpan     = CHECK_COLUMNS.length;
    gh.scope       = 'rowgroup';
    gh.textContent = grp.label;
    groupRow.append(gh);
    tbody.append(groupRow);

    for (const c of checks.filter((check) => check.group === grp.id)) {
      tbody.append(...checkRows(c, `${aboutId}-${c.id}`, CHECK_COLUMNS.length, openRows));
    }
  }

  scroll.append(table);
  panel.append(scroll);

  const elsewhere = document.createElement('p');
  elsewhere.className   = 'check-elsewhere';
  elsewhere.textContent = CHECK_ELSEWHERE;
  const links = document.createElement('ul');
  links.className = 'external-checkers-list';
  for (const [tool, href] of [
    [WEBAIM_LABEL, webaimCheckerUrl(p.fgHex, p.bgHex)],
    [VESTIBULAR_CHECKER_BRAND_LABEL, vestibularCheckerUrl(p.fgHex, p.bgHex)]
  ]) {
    const li = document.createElement('li');
    li.append(checkerLink(tool, href, p));
    links.append(li);
  }
  panel.append(elsewhere, links);

  const fig = document.createElement('figure');
  fig.className = 'detail-clip';
  const cap = document.createElement('figcaption');
  cap.textContent = CLIP_CAPTION;
  clipCanvas.className = 'detail-clip-canvas';
  fig.append(cap, clipCanvas);
  panel.append(fig);

  return panel;
}

/**
 * One check as a table row, and the hidden row its About button opens under it.
 * The button sits under the check name, in the first column: in a column of its
 * own, focusing it on a phone scrolled the table and opened the explanation off screen.
 */
export function checkRows(c, id, span, openRows) {
  const tr = document.createElement('tr');
  tr.className = 'check-row';

  const nameCell = document.createElement('th');
  nameCell.scope     = 'row';
  nameCell.className = 'check-name';
  // The row header is announced as the check name alone, not the name and the button.
  const name = document.createElement('span');
  name.id          = `${id}-name`;
  name.textContent = c.label;
  nameCell.setAttribute('aria-labelledby', name.id);

  const about = document.createElement('button');
  about.type        = 'button';
  about.className   = 'button about';
  about.textContent = ABOUT_LABEL;
  about.setAttribute('aria-controls', id);
  const spoken = document.createElement('span');
  spoken.className   = 'sr-only';
  spoken.textContent = ` ${c.label}`;
  about.append(spoken);
  nameCell.append(name, about);

  const valueCell = document.createElement('td');
  valueCell.className   = 'check-value';
  valueCell.textContent = c.value || '—';

  const statusCell = document.createElement('td');
  statusCell.append(pill(statusWord(c.status), c.status));

  const meaningCell = document.createElement('td');
  meaningCell.className   = 'check-meaning';
  meaningCell.textContent = c.detail;

  tr.append(nameCell, valueCell, statusCell, meaningCell);

  const row = document.createElement('tr');
  row.className = 'about-row';
  row.id = id;
  const cell = document.createElement('td');
  cell.colSpan = span;
  const text = document.createElement('div');
  text.className = 'about-text';
  text.append(...explanation(c.id));
  cell.append(text);
  row.append(cell);

  const show = (open) => {
    row.hidden = !open;
    about.setAttribute('aria-expanded', String(open));
  };
  show(openRows.includes(id));
  about.addEventListener('click', () => show(row.hidden));
  return [tr, row];
}

/** One colour beside its own hex value. The swatch is hidden from screen readers. */
function colourLine(label, hex) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'chip');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const rect = document.createElementNS(ns, 'rect');
  for (const [name, value] of [['x', 1], ['y', 1], ['width', 22], ['height', 22], ['fill', hex]]) {
    rect.setAttribute(name, value);
  }
  svg.append(rect);
  const line = document.createElement('span');
  line.className = 'colour-line';
  const text = document.createElement('span');
  text.textContent = label;
  line.append(svg, text);
  return line;
}

function pill(text, status) {
  const span = document.createElement('span');
  span.className   = `pill pill-${pillClass(status)}`;
  span.textContent = text;
  return span;
}

/**
 * A roll-up badge on the result line. The short visible text and the full
 * spoken text are separate, because aria-label on a plain span is often ignored.
 *
 * @param {{ id:string, short:string, label:string, status:string, scope:string|null }} b
 */
function badge(b) {
  // A bare Pass on a reduced run would read as a full pass: name the checks it covers.
  const word = badgeWord(b);
  const span = pill('', b.status);
  span.classList.add('badge');
  const shown = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  shown.textContent = `${b.short} ${word}`;
  const spoken = document.createElement('span');
  spoken.className   = 'sr-only';
  spoken.textContent = `${b.label}: ${word}`;
  span.append(shown, spoken);
  return span;
}

function pillClass(status) {
  if (status === 'PASS' || status === 'SAFE') return 'pass';
  if (status === 'FAIL' || status === 'HIGH') return 'fail';
  return 'warn'; // WARN, HARSH
}

function checkerLink(tool, href, pair) {
  const a = document.createElement('a');
  a.href   = href;
  a.target = '_blank';
  a.rel    = 'noopener noreferrer';
  a.setAttribute('aria-label', checkerLinkName(tool, pair));
  a.textContent = tool;
  // Decorative: the spoken name already says it opens in a new window.
  const arrow = document.createElement('span');
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = ' ↗';
  a.append(arrow);
  return a;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/**
 * Build summary row data for a processed entry. Called by main.js after
 * each image completes so the summary table can be refreshed incrementally.
 *
 * @param {Object} entry
 * @param {HTMLCanvasElement} sourceCanvas
 * @returns {Object}
 */
export function summaryItemFromEntry(entry, sourceCanvas) {
  const thumbCanvas = sourceCanvas ? makeThumb(sourceCanvas, 40).canvas : null;
  if (thumbCanvas) thumbCanvas.setAttribute('aria-hidden', 'true');
  return {
    id:       entry.id,
    filename: entry.filename,
    thumb:    thumbCanvas,
    cells:    resultCells(entry.report)
  };
}
