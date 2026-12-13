/**
 * Shapes one ColourPair into the checks shown in the expandable detail panel,
 * grouped into WCAG compliance and Advanced checks. Shared by the web report,
 * PDF and Markdown so all three stay in sync.
 *
 * Each check `id` is also the anchor (`#check-info-<id>`) of that check's
 * entry in the on-page "What the checks mean" section.
 *
 * @module export/checks
 */

import { CHECK_IDS, pairFails, cvdStatus } from '../core/analyse.js';
import { thresholdsFor } from '../core/contrast.js';
import {
  sizeFlippedNote, scopeSentence, splitWithScope, passNote, groupAllPass,
  aaaFailBits, batchAnnouncement, shortfall, RESULT_COLUMN_IDS, NOT_RUN, NO_TEXT,
  DEPENDS_ON_SIZE, SIZE_DETECTED, isOverridden, summaryCount, SWITCHED_OFF, INCOMPLETE, noTextNote, failedHeading,
  uncheckedHeading
} from './strings.js';

/** The check ids a report ran. A report without the field ran all six. */
export const reportChecks = (report) => report?.checks ?? CHECK_IDS;

/** True when fewer than all six checks were run. */
export const isReduced = (report) => reportChecks(report).length < CHECK_IDS.length;

/**
 * The scope statement for the top of every export. Uses the first entry: one
 * batch shares one selection.
 *
 * @param {import('../core/schema.js').AnalysedEntry[]} entries
 * @returns {{ sentence: string }}
 */
export function reportScope(entries) {
  const ids = reportChecks(entries[0]?.report);
  return { sentence: scopeSentence(ids, entries.length > 1) };
}

/**
 * The result sentence for an image. A full report keeps the analysis wording;
 * a reduced one names the checks that were run and never reads as a full pass.
 */
export function resultDetail(report) {
  const missed = report.unchecked?.length;
  if (!missed) return checkedDetail(report);
  return `${checkedDetail(report).replace(/\.$/, '')}. ${uncheckedHeading(missed)}.`;
}

function checkedDetail(report) {
  if (!report.hasText) return report.detail;
  if (!isReduced(report)) return report.flag ? report.detail : withSizeCaveat(report.detail, report, ['wcag-aa']);
  const ids  = reportChecks(report);
  const n    = report.colourPairs.length;
  const fail = report.colourPairs.filter((p) => pairFails(p, ids)).length;
  const pairsWord = `colour combination${n === 1 ? '' : 's'}`;
  const { passed, failed, review } = passSplit(report);
  if (fail) {
    const bad = report.colourPairs.filter((p) => ids.some((id) => severity(checkStatus(p, id)) === 2)).length;
    return `${bad} of ${n} ${pairsWord} ${bad === 1 ? 'fails' : 'fail'} at least one check. ${shortfall(failed, review)}.`;
  }
  // The verdict is decided by AA, so a run check can still be short of a pass: name it.
  return withSizeCaveat(`${n} ${pairsWord} checked. ${splitWithScope(passed, failed, review)}`, report, passed);
}

/** The pair flag saying a check passes only because of the size set by hand. */
const SIZE_FLAGS = { 'wcag-aa': 'sizeFlipAa', 'wcag-aaa': 'sizeFlipAaa', cvd: 'sizeFlipCvd', cognitive: 'sizeFlipCognitive' };

const reliesOnSetSize = (report, ids) =>
  report.colourPairs.some((p) => ids.some((id) => p[SIZE_FLAGS[id]]));

/** Whether a check passes this pair only because OCR detected the text as large. */
function reliesOnDetectedSize(p, id) {
  if (!p.detectedLarge || isOverridden(p)) return false;
  const small = thresholdsFor(0);
  if (id === 'wcag-aa' || id === 'cognitive') return p.pass && p.contrast < small.required;
  if (id === 'wcag-aaa') return p.passAaa && p.contrast < small.requiredAaa;
  return id === 'cvd' && cvdStatus(p) === 'PASS' && Object.values(p.cvd).some((c) => c.contrast < small.required);
}

/** A sentence that claims a pass, followed by the screen's text size warnings that apply. */
function withSizeCaveat(sentence, report, passed) {
  const caveats = [];
  if (reliesOnSetSize(report, passed)) caveats.push(`${DEPENDS_ON_SIZE}.`);
  if (report.colourPairs.some((p) => passed.some((id) => reliesOnDetectedSize(p, id)))) caveats.push(SIZE_DETECTED);
  return caveats.length ? [`${sentence.replace(/\.$/, '')}.`, ...caveats].join(' ') : sentence;
}

/**
 * The warning on an "all pass" group line. A detected size needs none here: the
 * size note that says so sits with these lines.
 */
const lineCaveat = (report, ids) => (reliesOnSetSize(report, ids) ? `. ${DEPENDS_ON_SIZE}` : '');

/** One check's status for one pair, as pairChecks() reports it. */
const checkStatus = (p, id) => pairChecks(p, [id])[0].status;

/**
 * The run checks every pair passes cleanly, and the run checks short of that:
 * failed by any pair, or otherwise needing review.
 */
function passSplit(report) {
  const worst = (id) => Math.max(...report.colourPairs.map((p) => severity(checkStatus(p, id))));
  const ids   = reportChecks(report);
  return {
    passed: ids.filter((id) => worst(id) === 0),
    failed: ids.filter((id) => worst(id) === 2),
    review: ids.filter((id) => worst(id) === 1)
  };
}

/**
 * The mark beside a pair: 'fail' when a run check fails the pair, 'warn' when
 * any run check is short of a pass, and 'pass' only when every one is clean.
 */
export function rowTone(p, on = CHECK_IDS) {
  if (p.overall === 'FAIL') return 'fail';
  return pairChecks(p, on).every((c) => severity(c.status) === 0) ? 'pass' : 'warn';
}

/**
 * Screen order: fails WCAG AA first (AAA when AA is off), then other
 * shortfalls, then passes. Worst contrast stays first within each.
 */
export function pairOrder(report) {
  const on   = reportChecks(report);
  const lead = ['wcag-aa', 'wcag-aaa'].find((id) => on.includes(id));
  const rank = (p) => {
    if (lead ? checkStatus(p, lead) === 'FAIL' : p.overall === 'FAIL') return 0;
    return rowTone(p, on) === 'pass' ? 2 : 1;
  };
  return [...report.colourPairs].sort((a, b) => rank(a) - rank(b));
}

/**
 * The pairs in the order shown. The screen fixes it when the image is first
 * drawn, so exports follow the same order after a size is changed.
 *
 * @param {{ report: Object, pairOrder?: Object[] }} entry
 */
export function orderedPairs(entry) {
  const pairs = entry.report.colourPairs;
  const kept  = entry.pairOrder;
  return kept?.length === pairs.length && kept.every((p) => pairs.includes(p)) ? kept : pairOrder(entry.report);
}

/**
 * The three result cells of a table row, in column order, shared by the screen
 * and both exports. Without a pair they are the whole image's results.
 *
 * @param {import('../core/schema.js').ReportData} report
 * @param {import('../core/schema.js').ColourPair} [pair]
 * @returns {Array<{ text:string, status:string|null, depends:boolean }>}
 */
export function resultCells(report, pair) {
  const on      = reportChecks(report);
  const pairs   = pair ? [pair] : report.colourPairs;
  const badges  = pair ? pairBadges(pair, on) : imageBadges(report);
  const hasText = Boolean(pair) || (report.hasText && pairs.length > 0);
  return RESULT_COLUMN_IDS.map((id) => {
    const b = badges.find((x) => x.id === id);
    if (b) return { text: badgeWord(b), status: b.status, depends: dependsOnSize(pairs, id, on) };
    // Never a dash: say whether the check was off or there was no text for it.
    const noText = !hasText && resultGroups(on).some((g) => g.id === id);
    return { text: noText ? NO_TEXT : NOT_RUN, status: null, depends: false };
  });
}

/**
 * Whether a result shown for these pairs (one pair, or a whole image) relies on
 * a text size set by hand. Uses the same flags as the detail panel's warning.
 *
 * @param {import('../core/schema.js').ColourPair[]} pairs
 * @param {'wcag-aa'|'wcag-aaa'|'advanced'} group
 */
export function dependsOnSize(pairs, group, on = CHECK_IDS) {
  if (!on.includes(group) && group !== 'advanced') return false;
  if (group === 'advanced') {
    return pairs.every((p) => advancedStatus(p, on) !== 'FAIL')
      && pairs.some((p) => (on.includes('cvd') && p.sizeFlipCvd) || (on.includes('cognitive') && p.sizeFlipCognitive));
  }
  const [pass, flip] = group === 'wcag-aa' ? ['pass', 'sizeFlipAa'] : ['passAaa', 'sizeFlipAaa'];
  return pairs.every((p) => p[pass]) && pairs.some((p) => p[flip]);
}

/**
 * The end-of-batch verdict, counted in images.
 *
 * @param {import('../core/schema.js').ReportData[]} reports  the checked images
 * @param {number} failed  images that could not be checked
 */
export function batchSummary(reports, failed) {
  const on       = reportChecks(reports[0]);
  const withText = reports.filter((r) => r.hasText && r.colourPairs.length);
  const missed   = reports.filter((r) => r.unchecked?.length);
  const failing  = (id) => (on.includes(id)
    ? withText.filter((r) => r.colourPairs.some((p) => checkStatus(p, id) === 'FAIL'))
    : []);
  const lead      = ['wcag-aa', 'wcag-aaa'].find((id) => on.includes(id)) ?? null;
  const leadFails = lead ? failing(lead) : withText.filter((r) => r.flag);
  // Said beside a WCAG verdict, so "None fail WCAG AA" is never heard as all clear.
  const advanced  = lead ? withText.map((r) => imageBadges(r).find((b) => b.id === 'advanced')?.status) : [];
  return batchAnnouncement({
    checked:    reports.length,
    noText:     reports.filter((r) => !withText.includes(r) && !missed.includes(r)).length,
    unchecked:  missed.length,
    withText:   withText.length,
    lead,
    leadFails:  leadFails.length,
    aaaFails:   lead === 'wcag-aa' ? failing('wcag-aaa').length : 0,
    advFails:   advanced.filter((s) => s === 'FAIL').length,
    advReview:  advanced.filter((s) => s === 'WARN' || s === 'HARSH').length,
    review:     lead ? 0 : withText.filter((r) => !r.flag && r.colourPairs.some((p) => p.overall === 'WARN')).length,
    failed
  });
}

/** One-line summary of how many combinations fail or need review. */
export function overallLine(report) {
  const pairs = report.colourPairs;
  const fails = pairs.filter((p) => p.overall === 'FAIL').length;
  const warns = pairs.filter((p) => p.overall === 'WARN').length;
  const bits  = [`${pairs.length} colour combination${pairs.length === 1 ? '' : 's'}`];
  if (fails) bits.push(`${fails} fail`);
  if (warns) bits.push(`${warns} ${warns === 1 ? 'needs' : 'need'} review`);
  if (!fails && !warns) bits.push(isReduced(report) ? groupAllPass(reportChecks(report)) : 'all pass every check');
  return bits.join(' · ');
}

/**
 * One-line summary for the WCAG checks only (AA and AAA).
 * With both levels on, AA failures and AAA-only failures are counted apart.
 *
 * @param {import('../core/schema.js').ReportData} report
 * @returns {string}
 */
export function wcagLine(report) {
  const on    = reportChecks(report);
  const reduced = on.length < CHECK_IDS.length;
  const aa    = on.includes('wcag-aa');
  const aaa   = on.includes('wcag-aaa');
  if (!aa && !aaa) return '';
  const pairs = report.colourPairs;
  const n     = pairs.length;
  const fails = pairs.filter((p) => (aa ? !p.pass : !p.passAaa)).length;
  const warns = aa && aaa ? pairs.filter((p) => p.pass && !p.passAaa).length : 0;
  const bits  = [`${n} colour combination${n === 1 ? '' : 's'}`];
  if (warns) bits.push(...aaaFailBits(fails, warns));
  else if (fails) bits.push(`${fails} fail`);
  const wcagOn = on.filter((id) => id.startsWith('wcag'));
  if (!fails && !warns) bits.push(reduced ? groupAllPass(wcagOn) : 'all pass');
  const line = reduced ? `WCAG contrast, ${bits.join(', ')}` : `WCAG contrast — ${bits.join(' · ')}`;
  return line + (!fails && !warns ? lineCaveat(report, wcagOn) : '');
}

/**
 * One-line summary for the Advanced checks only (APCA, CVD, vestibular, cognitive).
 * Uses the rolled-up advancedStatus() for each pair.
 *
 * @param {import('../core/schema.js').ReportData} report
 * @returns {string}
 */
export function advancedLine(report) {
  const on    = reportChecks(report);
  if (!ADVANCED_IDS.some((id) => on.includes(id))) return '';
  const pairs = report.colourPairs;
  const n     = pairs.length;
  const statuses = pairs.map((p) => advancedStatus(p, on));
  const fails = statuses.filter((s) => s === 'FAIL').length;
  const warns = statuses.filter((s) => s === 'WARN').length;
  const bits  = [`${n} colour combination${n === 1 ? '' : 's'}`];
  if (fails) bits.push(`${fails} fail`);
  if (warns) bits.push(`${warns} ${warns === 1 ? 'needs' : 'need'} review`);
  const reduced = on.length < CHECK_IDS.length;
  const advancedOn = on.filter((id) => ADVANCED_IDS.includes(id));
  if (!fails && !warns) bits.push(reduced ? groupAllPass(advancedOn) : 'all pass');
  const line = reduced ? `Advanced checks, ${bits.join(', ')}` : `Advanced checks — ${bits.join(' · ')}`;
  return line + (!fails && !warns ? lineCaveat(report, advancedOn) : '');
}

const ADVANCED_IDS = ['apca', 'cvd', 'vestibular', 'cognitive'];

export { cvdStatus };

/** Severity ordering so a group can roll up to its worst check. */
function severity(status) {
  if (status === 'FAIL' || status === 'HIGH') return 2;
  if (status === 'WARN' || status === 'HARSH') return 1;
  return 0; // PASS, SAFE
}

/**
 * Worst-of verdict across the four advanced checks (APCA, CVD contrast,
 * Vestibular, Cognitive). Uses the same per-check statuses the detail panel
 * shows, so the rolled-up badge never disagrees with the rows beneath it.
 *
 * @param {import('../core/schema.js').ColourPair} p
 * @returns {'PASS'|'WARN'|'FAIL'}
 */
export function advancedStatus(p, on = CHECK_IDS) {
  const has = (id) => on.includes(id);
  const worst = Math.max(
    has('apca') ? severity(p.apca.status) : 0,
    has('cvd') ? severity(cvdStatus(p)) : 0,
    has('vestibular') ? severity(p.vestibular.status) : 0,
    has('cognitive') ? severity(p.cognitive.status) : 0
  );
  return worst === 2 ? 'FAIL' : worst === 1 ? 'WARN' : 'PASS';
}

/** Plain-language label for a check status. */
export function statusWord(status) {
  if (status === 'PASS' || status === 'SAFE') return 'Pass';
  if (status === 'FAIL' || status === 'HIGH') return 'Fail';
  if (status === 'INCOMPLETE') return INCOMPLETE;
  if (status === 'HARSH') return 'Harsh';
  return 'Review'; // WARN
}

/**
 * The two check groups, in display order. `id` matches the `group` field on
 * each check returned by pairChecks().
 */
export const CHECK_GROUPS = [
  { id: 'wcag',     label: 'WCAG compliance' },
  { id: 'advanced', label: 'Advanced checks' }
];

/** The result groups that were run: WCAG AA, WCAG AAA and the Advanced checks. */
export function resultGroups(on) {
  return [
    { id: 'wcag-aa',  label: 'WCAG AA',         short: 'AA' },
    { id: 'wcag-aaa', label: 'WCAG AAA',        short: 'AAA' },
    { id: 'advanced', label: 'Advanced checks', short: 'Advanced' }
  ].filter((g) => (g.id === 'advanced' ? ADVANCED_IDS.some((id) => on.includes(id)) : on.includes(g.id)));
}

const withStatus = (status, on) =>
  resultGroups(on).map((g) => ({ ...g, status: status[g.id], scope: badgeScope(g.id, on) }));

/**
 * The three roll-up badges shown on a collapsed result row: the two formal
 * WCAG levels plus the combined Advanced-checks verdict.
 *
 * @param {import('../core/schema.js').ColourPair} p
 * @returns {Array<{ id:string, label:string, short:string, status:string }>}
 */
export function pairBadges(p, on = CHECK_IDS) {
  return withStatus({
    'wcag-aa':  p.pass ? 'PASS' : 'FAIL',
    'wcag-aaa': p.passAaa ? 'PASS' : 'FAIL',
    advanced:   advancedBadge(p, on)
  }, on);
}

/** The Advanced verdict as shown: "Harsh" when that is the only shortfall, not "Review". */
function advancedBadge(p, on) {
  const status = advancedStatus(p, on);
  const review = () => pairChecks(p, on).some((c) => c.group === 'advanced' && c.status === 'WARN');
  return status === 'WARN' && !review() ? 'HARSH' : status;
}

/** The worst of a list of verdicts. */
const worstOf = (statuses) => ['FAIL', 'WARN', 'HARSH'].find((s) => statuses.includes(s)) ?? 'PASS';

/**
 * The image-level results, shown on screen and in both exports: every pair must
 * pass for a group to pass, and no text may be left unchecked. Empty when the
 * image has no text to check.
 *
 * @param {import('../core/schema.js').ReportData} report
 */
export function imageBadges(report) {
  const pairs  = report.colourPairs;
  const missed = report.unchecked?.length;
  const on     = reportChecks(report);
  const word   = (status) => (status === 'PASS' && missed ? 'INCOMPLETE' : status);
  if (!report.hasText || !pairs.length) {
    return missed ? withStatus({ 'wcag-aa': word('PASS'), 'wcag-aaa': word('PASS'), advanced: word('PASS') }, on) : [];
  }
  const adv = pairs.map((p) => advancedBadge(p, on));
  return withStatus({
    'wcag-aa':  word(pairs.every((p) => p.pass) ? 'PASS' : 'FAIL'),
    'wcag-aaa': word(pairs.every((p) => p.passAaa) ? 'PASS' : 'FAIL'),
    advanced:   word(worstOf(adv))
  }, on);
}

/**
 * What a Pass on a badge covers, named; null on a full run. A group badge
 * names only the checks of that group that are on.
 */
export function badgeScope(id, on) {
  if (on.length >= CHECK_IDS.length) return null;
  const ids = id === 'advanced' ? on.filter((c) => ADVANCED_IDS.includes(c)) : [id];
  return passNote(ids);
}

/** Badge text word: "Pass", or "Pass: WCAG AA only" on a reduced run. */
export const badgeWord = (b) => statusWord(b.status) + (b.scope && b.status === 'PASS' ? `: ${b.scope}` : '');

/**
 * @param {import('../core/schema.js').ColourPair} p
 * @returns {Array<{ id:string, group:string, label:string, value:string, status:string, detail:string }>}
 */
export function pairChecks(p, on = CHECK_IDS) {
  return [
    {
      id: 'wcag-aa', group: 'wcag', label: 'WCAG AA',
      value: `${p.contrast.toFixed(2)}:1`, status: p.pass ? 'PASS' : 'FAIL',
      detail: `needs ${p.required}:1 for this text size` + (p.sizeFlipAa ? sizeFlippedNote('AA') : '')
    },
    {
      id: 'wcag-aaa', group: 'wcag', label: 'WCAG AAA',
      value: `${p.contrast.toFixed(2)}:1`, status: p.passAaa ? 'PASS' : 'FAIL',
      detail: `needs ${p.requiredAaa}:1 for this text size` + (p.sizeFlipAaa ? sizeFlippedNote('AAA') : '')
    },
    {
      id: 'apca', group: 'advanced', label: 'APCA',
      value: `Lc ${p.apca.lc}`, status: p.apca.status, detail: p.apca.message
    },
    {
      id: 'cvd', group: 'advanced', label: 'Colour vision',
      value: '', status: cvdStatus(p),
      detail: `Deuteranopia ${p.cvd.deuteranopia.contrast.toFixed(2)}:1 · `
            + `Protanopia ${p.cvd.protanopia.contrast.toFixed(2)}:1 · `
            + `Tritanopia ${p.cvd.tritanopia.contrast.toFixed(2)}:1`
            + (p.sizeFlipCvd ? sizeFlippedNote('AA') : '')
    },
    {
      id: 'vestibular', group: 'advanced', label: 'Vestibular',
      value: `${p.vestibular.maxSat}% saturation`, status: p.vestibular.status,
      detail: p.vestibular.message
    },
    {
      id: 'cognitive', group: 'advanced', label: 'Cognitive',
      value: '', status: p.cognitive.status, detail: p.cognitive.message + (p.sizeFlipCognitive ? sizeFlippedNote('AA') : '')
    }
  ].filter((c) => on.includes(c.id));
}

/** Whether a pass in one of the checks run comes from the text size set by hand. */
export const reliesOnChoice = (p, on = CHECK_IDS) => on.some((id) => p[SIZE_FLAGS[id]]);

/** The one line under a check's name on screen, in the same words as the reports. */
export function checkLine(c) {
  if (c.group === 'wcag') return `${c.value}, ${c.detail}`;
  if (!c.value) return c.detail;
  return severity(c.status) === 0 ? c.value : `${c.value}. ${c.detail}`;
}

/**
 * The three verdict cards at the top of the results screen, over every checked
 * image. A Pass never stands while an image could not be checked.
 *
 * @param {import('../core/schema.js').ReportData[]} reports
 * @param {number} failed  images that could not be checked
 */
export function summaryCards(reports, failed) {
  const on     = reportChecks(reports[0]);
  const pairs  = reports.flatMap((r) => (r.hasText ? r.colourPairs : []));
  const missed = reports.reduce((n, r) => n + (r.unchecked?.length ?? 0), 0);
  const noText = reports.filter((r) => !(r.hasText && r.colourPairs.length) && !r.unchecked?.length).length;
  const groups = resultGroups(CHECK_IDS);
  return groups.map(({ id, label }) => {
    const card = { id, label, word: NOT_RUN, status: null, note: SWITCHED_OFF, depends: false };
    if (!resultGroups(on).some((g) => g.id === id)) return card;
    const notes = (...first) => [...first, noText ? noTextNote(noText) : ''].filter(Boolean).join('. ');
    const listed = missed ? uncheckedHeading(missed) : '';
    if (!pairs.length) {
      return missed
        ? { ...card, word: INCOMPLETE, status: 'WARN', note: notes(failed ? failedHeading(failed) : '', listed) }
        : { ...card, word: NO_TEXT, note: noTextNote(noText) };
    }
    const statuses = pairs.map((p) => pairBadges(p, on).find((b) => b.id === id).status);
    const status   = worstOf(statuses);
    const note = notes(summaryCount(status, statuses.filter((s) => s === status).length, pairs.length), listed);
    const word = badgeWord({ status, scope: badgeScope(id, on) });
    const depends = dependsOnSize(pairs, id, on);
    if (status === 'PASS' && (failed || missed)) {
      return { ...card, word: INCOMPLETE, status: 'WARN', note: failed ? `${failedHeading(failed)}. ${note}` : note, depends };
    }
    return { ...card, word, status, note, depends };
  });
}
