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
  screenScope, passScopeNote, pairHeading, pairBlockHeading, failedHeading, failedItem,
  uncheckedHeading, uncheckedItem, uncheckedColours, UNCHECKED_NOTE,
  UNCERTAIN_NOTE, ESTIMATE_DEPENDS, WARNING_ALT, GENERATED_BY
} from './strings.js';
import {
  pairChecks, statusWord, CHECK_GROUPS, summaryCards, reliesOnChoice,
  reportChecks, resultCells, resultGroups, orderedPairs
} from './checks.js';
import { logoDataUrl } from './logo.js';

/*
 * File names, error messages and words read from an image are untrusted: stop
 * them breaking a table, becoming HTML, or making a link, picture or code span.
 * Character references show as the character and are never read as syntax.
 */
const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/[|[\]()`\\]/g, (c) => `&#${c.charCodeAt(0)};`)
  .replace(/[\r\n]+/g, ' ');

const image = (alt, src) => `![${esc(alt)}](${src})`;

/** One Markdown table: a header row, then the rows. The last `centred` columns are centred. */
const table = (columns, rows, centred = 0) => [
  `| ${columns.join(' | ')} |`,
  `|${columns.map((_, i) => (i >= columns.length - centred ? ':---:|' : '---|')).join('')}`,
  ...rows.map((cells) => `| ${cells.join(' | ')} |`)
];

/** A warning triangle, then the words that go with it. */
const warned = (words) => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24">'
    + '<path d="M12 2L1 22h22z" fill="#DDB84B" stroke="#272727" stroke-width="2"/>'
    + '<path d="M11 9h2v7h-2zM11 18h2v2h-2z" fill="#272727"/></svg>';
  return `<img src="data:image/svg+xml,${encodeURIComponent(svg)}" alt="${WARNING_ALT}" width="16" height="16"> ${words}`;
};

/** A result cell in the screen's words. */
const mdCell = (c) => (c.status ? `**${c.text}**` : c.text) + (c.depends ? `<br>${DEPENDS_ON_SIZE}` : '')
  + (c.estimate ? `<br>${warned(ESTIMATE_DEPENDS)}` : '');

/** The verdict cards: a column for each check group, its result, then what it counts. */
function summarySection(entries, failed) {
  const cards = summaryCards(entries.map((e) => e.report), failed);
  return table(cards.map((c) => c.label), [
    cards.map((c) => mdCell({ text: c.word, status: c.status, depends: c.depends, estimate: c.estimate })),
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
    + '<rect x="0.5" y="0.5" width="13" height="35" fill="none" stroke="#797D83"/></svg>';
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

/** One pair's row under its column headings, so its block reads alone. */
function pairSummary(report, p) {
  const on = reportChecks(report);
  const groups = resultGroups(on);
  const size = SIZE_OPTIONS[effectiveLarge(p) ? 1 : 0].label;
  return table([...PAIR_COLUMNS.slice(1), ...groups.map((g) => g.short)], [[
    p.examples.map(esc).join(', '),
    isOverridden(p) ? `${size}<br>${screenSizeStatus(p, reliesOnChoice(p, on))}` : size,
    `${swatch(p.fgHex, p.bgHex)}${swatchText(p.fgHex)}<br>${swatchBackground(p.bgHex)}`
      + (p.uncertain ? `<br>${warned(UNCERTAIN_NOTE)}` : ''),
    ...resultCells(report, p).map(mdCell)
  ]], groups.length);
}

/**
 * One pair's block: the picture of its line, its row, then what the screen shows
 * behind its details button.
 */
function pairBlock(report, p, slices = []) {
  const on    = reportChecks(report);
  const twin  = report.colourPairs.some((q) => q !== p && q.fgHex === p.fgHex && q.bgHex === p.bgHex);

  const lines = [`##### ${pairBlockHeading(pairHeading(p, twin), p.examples.map(esc).join(', '))}`, ''];
  slices.forEach((src, i) => lines.push(image(i ? '' : wholeLineAlt(p.examples.join(', ')), src), ''));
  lines.push(...pairSummary(report, p), '');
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
    lines.push(`#### ${PAIRS_HEADING}`, '');
    for (const p of orderedPairs(entry)) {
      lines.push(...pairBlock(report, p, entry.pairAssets?.find((a) => a.pair === p)?.lineSlices));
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
    `${GENERATED_BY} [${APP_NAME}](${SITE_URL})`, '',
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
