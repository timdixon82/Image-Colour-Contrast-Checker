/**
 * Markdown export — single .md file with embedded base64 images.
 * Accepts AnalysedEntry[] (see core/schema.js); no app internals needed.
 *
 * @module export/markdown
 */

import {
  APP_NAME, SITE_URL, THRESHOLDS_FOOTER, checkInfoUrl,
  vestibularCheckerUrl, webaimCheckerUrl, VESTIBULAR_CHECKER_BRAND_LABEL, WEBAIM_LABEL,
  checkerLinkName, CHECK_ELSEWHERE, densityLine,
  REPORT_TITLE, SUMMARY_HEADING, IMAGES_HEADING, PAIRS_HEADING, CHECKS_HEADING,
  IMAGE_COLUMNS, PAIR_COLUMNS, UNCHECKED_COLUMNS, CHECK_COLUMNS, NO_TEXT, DEPENDS_ON_SIZE,
  REPORT_SIZE_NOTE, CB_VIEWS_LABEL, cbSimAlt, previewAlt, wholeLineAlt, wholeAreaAlt,
  SIZE_OPTIONS, effectiveLarge, isOverridden, screenSizeStatus, swatchText, swatchBackground,
  screenScope, passScopeNote, pairHeading, detailsHeading, failedHeading, failedItem,
  uncheckedHeading, uncheckedItem, uncheckedColours, UNCHECKED_NOTE
} from './strings.js';
import {
  pairChecks, statusWord, CHECK_GROUPS, summaryCards, reliesOnChoice,
  reportChecks, resultCells, resultGroups, orderedPairs
} from './checks.js';
import { logoDataUrl } from './logo.js';

/*
 * File names, error messages and words read from an image are untrusted: stop
 * them breaking a table or becoming HTML.
 */
const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/\|/g, '&#124;').replace(/[\r\n]+/g, ' ');

/** A picture; brackets in its alt text would otherwise end it early. */
const image = (alt, src) => `![${esc(alt).replace(/[\\[\]]/g, '\\$&')}](${src})`;

/** One Markdown table: a header row, then the rows. The last `centred` columns are centred. */
const table = (columns, rows, centred = 0) => [
  `| ${columns.join(' | ')} |`,
  `|${columns.map((_, i) => (i >= columns.length - centred ? ':---:|' : '---|')).join('')}`,
  ...rows.map((cells) => `| ${cells.join(' | ')} |`)
];

/** A result cell in the screen's words. */
const mdCell = (c) => (c.status ? `**${c.text}**` : c.text) + (c.depends ? `<br>${DEPENDS_ON_SIZE}` : '');

/** The verdict cards: a column for each check group, its result, then what it counts. */
function summarySection(entries, failed) {
  const cards = summaryCards(entries.map((e) => e.report), failed);
  return table(cards.map((c) => c.label), [
    cards.map((c) => mdCell({ text: c.word, status: c.status, depends: c.depends })),
    cards.map((c) => c.note)
  ], cards.length);
}

/** A link whose spoken name says which colour pair it checks, as on screen. */
const checkerLink = (tool, href, p) =>
  `<a href="${href.replace(/&/g, '&amp;')}" aria-label="${checkerLinkName(tool, p, false)}">${tool}</a>`;

/** Text colour above background as one picture; decorative, the values are beside it. */
const swatch = (fg, bg) => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="36">'
    + `<rect width="14" height="18" fill="${fg}"/><rect y="18" width="14" height="18" fill="${bg}"/>`
    + '<rect x="0.5" y="0.5" width="13" height="35" fill="none" stroke="#46505E"/></svg>';
  return `<img src="data:image/svg+xml,${encodeURIComponent(svg)}" alt="" width="14" height="36" align="left">`;
};

/** The screen's image header: name, image scale and results. */
function imageHead(entry) {
  const { filename, report, previewDataUrl } = entry;
  const cells = report.hasText || report.unchecked?.length
    ? resultCells(report)
    : [{ short: 'Result', text: NO_TEXT, status: null }];
  return table([...IMAGE_COLUMNS, ...cells.map((c) => c.short)], [[
    previewDataUrl ? image(previewAlt(filename), previewDataUrl) : '',
    [esc(filename), report.hasText ? densityLine(entry.screenshotScale, entry.scaleSource) : ''].filter(Boolean).join('<br>'),
    ...cells.map(mdCell)
  ]], cells.length);
}

/** The screen's rows, one per colour pair. Each line's picture is under its details heading, at full width. */
function pairTable(entry) {
  const { report } = entry;
  const on = reportChecks(report);
  const groups = resultGroups(on);
  return table([...PAIR_COLUMNS.slice(1), ...groups.map((g) => g.short)], orderedPairs(entry).map((p) => {
    const size = SIZE_OPTIONS[effectiveLarge(p) ? 1 : 0].label;
    return [
      p.examples.map(esc).join(', '),
      isOverridden(p) ? `${size}<br>${screenSizeStatus(p, reliesOnChoice(p, on))}` : size,
      `${swatch(p.fgHex, p.bgHex)}${swatchText(p.fgHex)}<br>${swatchBackground(p.bgHex)}`,
      ...resultCells(report, p).map(mdCell)
    ];
  }), groups.length);
}

/** What the screen shows behind a row's details button: the checks and the two links. */
function pairDetails(report, p, line) {
  const on    = reportChecks(report);
  const twin  = report.colourPairs.some((q) => q !== p && q.fgHex === p.fgHex && q.bgHex === p.bgHex);

  const lines = [`##### ${detailsHeading(pairHeading(p, twin), p.examples.map(esc).join(', '))}`, ''];
  if (line) lines.push(image(wholeLineAlt(p.examples.join(', ')), line), '');
  const checks = pairChecks(p, on);
  const rows = [];
  for (const grp of CHECK_GROUPS) {
    const inGroup = checks.filter((check) => check.group === grp.id);
    if (!inGroup.length) continue;
    rows.push([`**${grp.label}**`, '', '', '']);
    for (const c of inGroup) {
      rows.push([`[${c.label}](${checkInfoUrl(c.id)})`, c.value || '—', `**${statusWord(c.status)}**`, c.detail]);
    }
  }
  lines.push(...table(CHECK_COLUMNS, rows), '');

  lines.push(CHECK_ELSEWHERE, '');
  lines.push(`- ${checkerLink(WEBAIM_LABEL, webaimCheckerUrl(p.fgHex, p.bgHex), p)}`);
  lines.push(`- ${checkerLink(VESTIBULAR_CHECKER_BRAND_LABEL, vestibularCheckerUrl(p.fgHex, p.bgHex), p)}`, '');
  return lines;
}

/** One image, in the order the screen shows it. */
function imageSection(entry) {
  const { filename, report, cbSimAssets = [] } = entry;
  const lines = [`### ${esc(filename)}`, '', ...imageHead(entry), ''];

  if (cbSimAssets.length) {
    lines.push(`#### ${CB_VIEWS_LABEL}`, '');
    for (const a of cbSimAssets) {
      lines.push(image(cbSimAlt(filename, a), a.dataUrl), '', `${a.label} (${a.note})`, '');
    }
  }

  const missed = report.unchecked ?? [];
  if (missed.length) {
    lines.push(`#### ${uncheckedHeading(missed.length)}`, '', UNCHECKED_NOTE, '');
    lines.push(...table(UNCHECKED_COLUMNS, missed.map((u, i) => {
      const area = entry.uncheckedAssets?.[i];
      return [area ? image(wholeAreaAlt(u), area) : '', esc(uncheckedItem(u, i)), uncheckedColours(u)];
    })), '');
  }

  if (report.hasText && report.colourPairs.length) {
    lines.push(`#### ${PAIRS_HEADING}`, '', ...pairTable(entry), '');
    for (const p of orderedPairs(entry)) {
      lines.push(...pairDetails(report, p, entry.pairAssets?.find((a) => a.pair === p)?.lineDataUrl));
    }
  }
  return lines;
}

/**
 * Build the full Markdown string for a batch of analysed entries.
 *
 * @param {import('../core/schema.js').AnalysedEntry[]} entries
 * @param {string} timestamp
 * @param {Array<{ filename: string, error: string }>} [failed]  images that could not be checked
 * @returns {string}
 */
export function buildMarkdown(entries, timestamp, failed = []) {
  const lines = [
    `# ![](${logoDataUrl()}) ${APP_NAME}`, '',
    `## ${REPORT_TITLE}`, '',
    timestamp, '',
    `Generated by [${APP_NAME}](${SITE_URL})`, '',
    screenScope(reportChecks(entries[0]?.report)), '',
    passScopeNote(), ''
  ];

  if (entries.length) lines.push(`## ${SUMMARY_HEADING}`, '', ...summarySection(entries, failed.length), '');

  if (failed.length) {
    lines.push(`## ${failedHeading(failed.length)}`, '');
    for (const f of failed) lines.push(`- ${esc(failedItem(f.filename, f.error))}`);
    lines.push('');
  }

  if (entries.some((e) => e.report.hasText && e.report.colourPairs.length)) lines.push(REPORT_SIZE_NOTE, '');

  lines.push(`## ${IMAGES_HEADING}`, '');
  for (const entry of entries) lines.push(...imageSection(entry));

  lines.push(`## ${CHECKS_HEADING}`, '', THRESHOLDS_FOOTER, '');
  return lines.join('\n');
}

/**
 * Trigger a browser download of the Markdown report.
 *
 * @param {string} markdown
 * @param {string} filename
 */
export function downloadMarkdown(markdown, filename) {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
