/**
 * Markdown export — single .md file with embedded base64 images.
 * Accepts AnalysedEntry[] (see core/schema.js); no app internals needed.
 *
 * @module export/markdown
 */

import {
  APP_NAME, SITE_URL, THRESHOLDS_FOOTER, DISCLAIMER_TEXT, checkInfoUrl,
  vestibularCheckerUrl, webaimCheckerUrl, VESTIBULAR_CHECKER_BRAND_LABEL, WEBAIM_LABEL,
  checkerLinkName, CHECK_ELSEWHERE, densityLine, sizeLine,
  REPORT_TITLE, SUMMARY_HEADING, IMAGES_HEADING, PAIRS_HEADING, CHECKS_HEADING,
  SUMMARY_COLUMNS, PAIR_COLUMNS, CHECK_COLUMNS, RESULT_LABEL, NO_TEXT, DEPENDS_ON_SIZE,
  REPORT_SIZE_NOTE, CLIP_CAPTION, CB_SIM_HEADING, CB_SIM_NOTE, cbSimAlt, clipAlt, previewAlt,
  passScopeNote, textColourLabel, backgroundLabel, pairHeading, textItems, failedHeading, failedItem, uncheckedHeading, uncheckedItem, UNCHECKED_NOTE
} from './strings.js';
import {
  pairChecks, wcagLine, advancedLine, badgeWord, statusWord, CHECK_GROUPS,
  reportChecks, reportScope, imageBadges, resultDetail, resultCells, resultGroups, orderedPairs, dependsOnSize
} from './checks.js';
import { logoDataUrl } from './logo.js';

function anchor(filename) {
  return filename.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/*
 * File names, error messages and words read from an image are untrusted: stop
 * them breaking a table or becoming HTML.
 */
const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/\|/g, '&#124;').replace(/[\r\n]+/g, ' ');

/** One Markdown table: a header row, then the rows. */
const table = (columns, rows) => [
  `| ${columns.join(' | ')} |`,
  `|${columns.map(() => '---|').join('')}`,
  ...rows.map((cells) => `| ${cells.join(' | ')} |`)
];

/** A result cell in the screen's words. */
const mdCell = (c) => (c.status ? `**${c.text}**` : c.text) + (c.depends ? `<br>${DEPENDS_ON_SIZE}` : '');

/** A table's columns: the fixed ones, then one for each group that was run. */
const columnsFor = (fixed, report) => [...fixed, ...resultGroups(reportChecks(report)).map((g) => g.label)];

/** The image's result line: each group named, as the screen's badges are. */
function resultLine(report) {
  const badges = imageBadges(report);
  if (!badges.length) return `**${RESULT_LABEL}** ${NO_TEXT}`;
  const on = reportChecks(report);
  return `**${RESULT_LABEL}** ${badges.map((b) => `${b.label}: **${badgeWord(b)}**`
    + (dependsOnSize(report.colourPairs, b.id, on) ? ` (${DEPENDS_ON_SIZE})` : '')).join(' · ')}`;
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

/** One colour pair: its heading, its row from the screen's table, then all the detail. */
function pairSection(report, p, asset) {
  const on    = reportChecks(report);
  const twin  = report.colourPairs.some((q) => q !== p && q.fgHex === p.fgHex && q.bgHex === p.bgHex);
  const words = p.examples.map((e) => `"${esc(e)}"`).join(', ');

  const lines = [`##### ${pairHeading(p, twin)}`, ''];
  lines.push(...table(columnsFor(PAIR_COLUMNS, report), [[
    `${swatch(p.fgHex, p.bgHex)}${textColourLabel(p.fgHex)}<br>${backgroundLabel(p.bgHex)}`,
    [words, textItems(p.bboxes.length), sizeLine(p)].filter(Boolean).join('<br>'),
    ...resultCells(report, p).map(mdCell)
  ]]), '');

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

  if (asset?.clipDataUrl) lines.push(CLIP_CAPTION, '', `![${clipAlt(p)}](${asset.clipDataUrl})`, '');
  return lines;
}

/** One image, in the order the screen shows it. */
function imageSection(entry) {
  const { filename, report, previewDataUrl, pairAssets = [], cbSimAssets = [] } = entry;
  const lines = [`### ${esc(filename)}`, ''];
  if (previewDataUrl) lines.push(`![${esc(previewAlt(filename))}](${previewDataUrl})`, '');
  lines.push(resultLine(report), '');
  // Reports only: one sentence naming what failed or passed.
  if (report.hasText) lines.push(resultDetail(report), '');
  if (report.hasText) lines.push(densityLine(entry.screenshotScale), '');
  const missed = report.unchecked ?? [];
  if (missed.length) {
    lines.push(`#### ${uncheckedHeading(missed.length)}`, '', UNCHECKED_NOTE, '');
    lines.push(...missed.map((u) => `- ${esc(uncheckedItem(u))}`), '');
  }

  if (report.hasText && report.colourPairs.length) {
    lines.push(`#### ${PAIRS_HEADING}`, '');
    for (const line of [wcagLine(report), advancedLine(report)]) if (line) lines.push(line, '');
    lines.push(REPORT_SIZE_NOTE, '');
    const assetByPair = new Map(pairAssets.map((a) => [a.pair, a]));
    for (const p of orderedPairs(entry)) lines.push(...pairSection(report, p, assetByPair.get(p)));
  }

  if (cbSimAssets.length) {
    lines.push(`#### ${CB_SIM_HEADING}`, '', CB_SIM_NOTE, '');
    for (const a of cbSimAssets) {
      lines.push(`![${esc(cbSimAlt(filename, a))}](${a.dataUrl})`, '', `${a.label}: ${a.note}`, '');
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
    `**${reportScope(entries).sentence}**`, '',
    passScopeNote(), '',
    `> ${DISCLAIMER_TEXT}`, ''
  ];

  if (failed.length) {
    lines.push(`## ${failedHeading(failed.length)}`, '');
    for (const f of failed) lines.push(`- ${esc(failedItem(f.filename, f.error))}`);
    lines.push('');
  }

  lines.push(`## ${SUMMARY_HEADING}`, '');
  lines.push(...table(columnsFor(SUMMARY_COLUMNS, entries[0]?.report), entries.map((e) => [
    `[${esc(e.filename)}](#${anchor(e.filename)})`,
    ...resultCells(e.report).map(mdCell)
  ])), '');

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
