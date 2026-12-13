/**
 * Choosing which checks run: the scope sentence, honest
 * verdict wording, the exports, and the at-least-one rule.
 */

import { describe, it, expect } from 'vitest';
import { analyseImage, setPairSize, CHECK_IDS, normaliseChecks, pairFails } from '../core/analyse.js';
import {
  CHECK_OPTIONS, scopeSentence, checksSummary, namesForPass, groupAllPass
} from './strings.js';
import {
  pairChecks, pairBadges, badgeWord, wcagLine, advancedLine, resultDetail, imageBadges, reportScope, overallLine
} from './checks.js';
import { buildMarkdown } from './markdown.js';
import { buildPdf, summaryTable } from './pdf.js';
import { loadChecks, saveChecks, CHECKS_STORAGE_KEY } from '../ui/check-options.js';

// Grey bars on white: 3.54:1, small text, so AA and AAA fail.
function greyReport(checks) {
  const width = 120, height = 60;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const left of [20, 40, 60]) {
    for (let y = 20; y < 34; y++) for (let x = left; x < left + 8; x++) data.set([136, 136, 136], (y * width + x) * 4);
  }
  const bbox = { x: 16, y: 18, w: 56, h: 18 };
  return analyseImage({ width, height, data }, [{ text: 'III', score: 1, bbox }], 1, checks);
}
const entryFor = (report) => ({ filename: 'shot.png', screenshotScale: 1, pairAssets: [], report });

describe('check ids', () => {
  it('match the six checks pairChecks() builds', () => {
    const pair = greyReport().colourPairs[0];
    expect(pairChecks(pair).map((c) => c.id)).toEqual(CHECK_IDS);
    expect(CHECK_OPTIONS.map((o) => o.id).sort()).toEqual([...CHECK_IDS].sort());
  });
  it('normaliseChecks drops unknown ids and repeats, in display order', () => {
    expect(normaliseChecks(['apca', 'nope', 'wcag-aa', 'apca'])).toEqual(['wcag-aa', 'apca']);
    expect(normaliseChecks('junk')).toEqual([]);
  });
});

describe('scope sentence', () => {
  it('reads grammatically for 1 to 6 checks', () => {
    expect(scopeSentence(['wcag-aa'])).toBe('This report checks the image for WCAG AA only.');
    expect(scopeSentence(['wcag-aa', 'apca'])).toBe('This report checks the image for WCAG AA and APCA only.');
    expect(scopeSentence(['wcag-aa', 'wcag-aaa', 'cvd'])).toBe('This report checks the image for WCAG AA, WCAG AAA and colour vision only.');
    expect(scopeSentence(CHECK_IDS.slice(0, 4))).toBe('This report checks the image for WCAG AA, WCAG AAA, APCA and colour vision only.');
    expect(scopeSentence(CHECK_IDS.slice(0, 5))).toContain('and vestibular only.');
    expect(scopeSentence(CHECK_IDS)).toBe('This report checks the image for all six checks.');
  });
  it('uses the plural for several images', () => {
    expect(scopeSentence(['apca'], true)).toBe('This report checks the images for APCA only.');
  });
  it('names the checks a pass covers, with correct grammar for 1, 2 and 3 or more', () => {
    expect(namesForPass(['wcag-aa'])).toBe('WCAG AA only');
    expect(namesForPass(['wcag-aa', 'cvd'])).toBe('WCAG AA and colour vision');
    expect(namesForPass(['wcag-aa', 'apca', 'cvd'])).toBe('WCAG AA, APCA and colour vision');
    expect(groupAllPass(['cvd'])).toBe('all pass colour vision only');
    expect(groupAllPass(['wcag-aa', 'wcag-aaa'])).toBe('all pass WCAG AA and WCAG AAA');
  });
  it('summary text for the live region', () => {
    expect(checksSummary(6)).toBe('All 6 checks on');
    expect(checksSummary(2)).toBe('2 of 6 checks on');
    expect(checksSummary(0)).toMatch(/at least one check/);
  });
});

describe('at least one check', () => {
  it('a run with none on is empty and cannot pass or fail a pair', () => {
    expect(greyReport([]).checks).toEqual([]);
    expect(pairBadges(greyReport().colourPairs[0], [])).toEqual([]);
    expect(pairChecks(greyReport().colourPairs[0], [])).toEqual([]);
  });
});

describe('default is unchanged', () => {
  it('runs all six and keeps the original verdict, detail and lines', () => {
    const report = greyReport();
    expect(report.checks).toEqual(CHECK_IDS);
    expect(report.verdict).toBe('FAIL');
    expect(report.detail).toMatch(/fails WCAG 2.2 AA/);
    expect(resultDetail(report)).toBe(report.detail);
    expect(imageBadges(report).map(badgeWord).slice(0, 2)).toEqual(['Fail', 'Fail']);
    expect(wcagLine(report)).toMatch(/^WCAG contrast/);
    expect(advancedLine(report)).toMatch(/^Advanced checks/);
    expect(reportScope([entryFor(report)])).toEqual({ sentence: 'This report checks the image for all six checks.' });
  });
});

describe('reduced runs count only the checks that were run', () => {
  it('APCA only: no WCAG rows, badges or line, and the AA failure does not decide', () => {
    const report = greyReport(['apca']);
    const pair = report.colourPairs[0];
    expect(pair.pass).toBe(false); // computed, but not counted
    expect(pairFails(pair, ['apca'])).toBe(pair.overall === 'FAIL');
    expect(pairChecks(pair, report.checks).map((c) => c.id)).toEqual(['apca']);
    expect(pairBadges(pair, report.checks).map((b) => b.id)).toEqual(['advanced']);
    expect(wcagLine(report)).toBe('');
    expect(advancedLine(report)).toMatch(/^Advanced checks/);
  });
  it('AA only: a pass names the check it covers', () => {
    const report = greyReport(['wcag-aa']);
    const pair = report.colourPairs[0];
    setPairSize(report, pair, 'large', 1); // 3.54:1 now passes AA
    expect(report.verdict).toBe('PASS');
    expect(imageBadges(report).map(badgeWord)).toEqual(['Pass: WCAG AA only']);
    expect(resultDetail(report)).toBe('1 colour combination checked. Passes: WCAG AA only. Depends on your text size.');
    expect(report.detail).not.toMatch(/range/);
    expect(overallLine(report)).toContain('all pass WCAG AA');
    expect(wcagLine(report)).toBe('WCAG contrast, 1 colour combination, all pass WCAG AA only. Depends on your text size');
  });
  it('AA off, AAA on: AAA decides the verdict', () => {
    const report = greyReport(['wcag-aaa']);
    expect(report.verdict).toBe('FAIL');
    expect(wcagLine(report)).toMatch(/1 fail/);
  });
});

// #727272 on white: 4.83:1, so AA passes and AAA fails.
function g727272(checks) {
  const width = 120, height = 60;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const left of [20, 40, 60]) {
    for (let y = 20; y < 34; y++) for (let x = left; x < left + 8; x++) data.set([114, 114, 114], (y * width + x) * 4);
  }
  return analyseImage({ width, height, data }, [{ text: 'III', score: 1, bbox: { x: 16, y: 18, w: 56, h: 18 } }], 1, checks);
}

describe('reduced run wording: pass is never overclaimed', () => {
  it('AA pass and AAA fail names what passed and what needs review', () => {
    const report = g727272(['wcag-aa', 'wcag-aaa']);
    expect(report.colourPairs[0].pass).toBe(true);
    expect(report.colourPairs[0].passAaa).toBe(false);
    expect(imageBadges(report).map(badgeWord)).toEqual(['Pass: WCAG AA only', 'Fail']);
    expect(resultDetail(report)).toBe('1 colour combination checked. Passes: WCAG AA only. Fail: WCAG AAA.');
  });
  it('every pair badge in Markdown names its checks on a pass', async () => {
    const report = g727272(['wcag-aa']);
    expect(badgeWord(pairBadges(report.colourPairs[0], report.checks)[0])).toBe('Pass: WCAG AA only');
    const md = buildMarkdown([entryFor(report)], 'now');
    expect(md).toContain('| **Pass: WCAG AA only** |');
    expect(md).not.toContain('**Pass** | Not run');
    const both = buildMarkdown([entryFor(g727272(['wcag-aa', 'wcag-aaa']))], 'now');
    expect(both).toContain('Passes: WCAG AA only. Fail: WCAG AAA.');
    expect(both).toContain('| **Pass: WCAG AA only** | **Fail** | Not run |');
    expect(await buildPdf([entryFor(g727272(['wcag-aa', 'wcag-aaa']))], 'now')).toBeTruthy();
  });
  it('a full run keeps the original wording and plain badges', () => {
    const report = g727272();
    expect(resultDetail(report)).toBe(report.detail);
    const md = buildMarkdown([entryFor(report)], 'now');
    expect(md).toContain('| **Pass** | **Fail** |');
    expect(md).not.toContain('Pass:');
  });
});

describe('exports', () => {
  it('markdown opens with the scope, and leaves out switched-off checks', () => {
    const report = greyReport(['wcag-aa', 'apca']);
    const md = buildMarkdown([entryFor(report)], 'now');
    expect(md).toContain('**This report checks the image for WCAG AA and APCA only.**');
    expect(md).toContain('WCAG AA');
    expect(md).not.toMatch(/WCAG AAA:|\[WCAG AAA\]/);
    expect(md).not.toMatch(/\| \[Vestibular\]|\| \[Cognitive\]|\| \[Colour vision\]/);
    expect(md).toContain('| Not run |'); // the WCAG AAA column, as on screen
  });
  it('markdown with everything on has the full scope', () => {
    const md = buildMarkdown([entryFor(greyReport())], 'now');
    expect(md).toContain('This report checks the image for all six checks.');
  });
  it('markdown never prints a bare PASS for a reduced pass', () => {
    const report = greyReport(['wcag-aa']);
    setPairSize(report, report.colourPairs[0], 'large', 1);
    const md = buildMarkdown([entryFor(report)], 'now');
    expect(md).toContain('**Pass: WCAG AA only**');
    expect(md).toContain('WCAG AA: **Pass: WCAG AA only**');
  });
  it('the PDF builds for a reduced run', async () => {
    const doc = await buildPdf([entryFor(greyReport(['apca']))], 'now');
    expect(doc).toBeTruthy();
  });
});

describe('separate results in exports', () => {
  const header = (entries) => summaryTable(entries).data[0].map((c) => c.text);
  const row = (entries) => summaryTable(entries).data[1].map((c) => c.text);

  it('full run, AA pass and AAA fail: three results, never one PASS', () => {
    const e = [entryFor(g727272())];
    expect(header(e)).toEqual(['Image', 'WCAG AA', 'WCAG AAA', 'Advanced checks']);
    const [, aa, aaa, adv] = row(e);
    expect([aa, aaa]).toEqual(['Pass', 'Fail']);
    expect(adv).toBe(badgeWord(imageBadges(e[0].report)[2]));
    const md = buildMarkdown(e, 'now');
    expect(md).toContain('| Image | WCAG AA | WCAG AAA | Advanced checks |');
    expect(md).toContain('**Result:** WCAG AA: **Pass** · WCAG AAA: **Fail** · Advanced checks:');
    expect(md).toContain('colour combination passes WCAG 2.2 AA (range');
  });
  it('reduced run: only the groups that ran, and a pass names its checks', () => {
    const e = [entryFor(g727272(['wcag-aa', 'apca']))];
    expect(header(e)).toEqual(['Image', 'WCAG AA', 'WCAG AAA', 'Advanced checks']);
    expect(row(e).slice(1, 3)).toEqual(['Pass: WCAG AA only', 'Not run']);
    expect(buildMarkdown(e, 'now')).not.toMatch(/WCAG AAA:/);
  });
  it('an image with no text says so in every column, not Review', () => {
    const none = { hasText: false, colourPairs: [], checks: CHECK_IDS, verdict: 'NO_TEXT', flag: false, detail: 'No text detected by OCR' };
    expect(row([entryFor(none)])).toEqual(['shot.png', 'No text detected', 'No text detected', 'No text detected']);
    expect(buildMarkdown([entryFor(none)], 'now')).toContain('| No text detected | No text detected | No text detected |');
  });
  it('the columns fill the page width', () => {
    for (const checks of [['wcag-aa'], CHECK_IDS]) {
      const { columnStyles } = summaryTable([entryFor(g727272(checks))]);
      expect(columnStyles.reduce((sum, c) => sum + c.width, 0)).toBe(515);
    }
  });
});

describe('remembered choices', () => {
  const fake = (initial) => {
    const m = new Map(initial ? [[CHECKS_STORAGE_KEY, initial]] : []);
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m };
  };
  it('defaults to all on when nothing is stored', () => {
    expect(loadChecks(fake())).toEqual(CHECK_IDS);
  });
  it('round-trips a reduced selection and clears the key for all six', () => {
    const s = fake();
    saveChecks(['apca', 'wcag-aa'], s);
    expect(s.m.get(CHECKS_STORAGE_KEY)).toBe('["wcag-aa","apca"]');
    expect(loadChecks(s)).toEqual(['wcag-aa', 'apca']);
    saveChecks(CHECK_IDS, s);
    expect(s.m.has(CHECKS_STORAGE_KEY)).toBe(false);
    saveChecks(['apca'], s);
    saveChecks([], s);
    expect(s.m.has(CHECKS_STORAGE_KEY)).toBe(false); // none on: no '[]' is stored
  });
  it('pair badges carry a scope only when fewer than six checks ran', () => {
    const p = greyReport().colourPairs[0];
    expect(pairBadges(p, ['apca']).every((b) => b.scope === 'APCA only')).toBe(true);
    expect(pairBadges(p).some((b) => b.scope)).toBe(false);
  });
  it('falls back to all on when the value is corrupt, empty or unknown', () => {
    for (const bad of ['{not json', '[]', '"x"', '["bogus"]', '42']) expect(loadChecks(fake(bad))).toEqual(CHECK_IDS);
  });
  it('falls back to all on when storage is blocked, and saving does not throw', () => {
    const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
    expect(loadChecks(blocked)).toEqual(CHECK_IDS);
    expect(() => saveChecks(['apca'], blocked)).not.toThrow();
    expect(loadChecks(null)).toEqual(CHECK_IDS);
  });
});
