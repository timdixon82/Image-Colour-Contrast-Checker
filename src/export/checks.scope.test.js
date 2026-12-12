/**
 * Choosing which checks run: the scope sentence, the partial line, honest
 * verdict wording, the exports, and the at-least-one rule.
 */

import { describe, it, expect } from 'vitest';
import { analyseImage, setPairSize, CHECK_IDS, normaliseChecks, pairFails } from '../core/analyse.js';
import {
  CHECK_OPTIONS, scopeSentence, partialLine, checksSummary
} from './strings.js';
import {
  pairChecks, pairBadges, wcagLine, advancedLine, resultDetail, verdictWord, reportScope, overallLine
} from './checks.js';
import { buildMarkdown } from './markdown.js';
import { buildPdf } from './pdf.js';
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
  it('uses the plural for several images, and the partial line counts the checks', () => {
    expect(scopeSentence(['apca'], true)).toBe('This report checks the images for APCA only.');
    expect(partialLine(2)).toBe('Partial report: 2 of 6 checks were run. This is not a full accessibility check.');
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
    expect(report.detail).toMatch(/fail WCAG 2.2 AA/);
    expect(resultDetail(report)).toBe(report.detail);
    expect(verdictWord(report)).toBe('FAIL');
    expect(wcagLine(report)).toMatch(/^WCAG contrast/);
    expect(advancedLine(report)).toMatch(/^Advanced checks/);
    expect(reportScope([entryFor(report)]).partial).toBeNull();
  });
});

describe('partial runs count only the checks that were run', () => {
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
  it('AA only: a pass is worded as a pass of the checks that were run', () => {
    const report = greyReport(['wcag-aa']);
    const pair = report.colourPairs[0];
    setPairSize(report, pair, 'large', 1); // 3.54:1 now passes AA
    expect(report.verdict).toBe('PASS');
    expect(verdictWord(report)).toBe('PASS (checks run only)');
    expect(resultDetail(report)).toBe('Passes the checks that were run: WCAG AA (1 colour combination)');
    expect(report.detail).not.toMatch(/range/);
    expect(overallLine(report)).toContain('all pass the checks that were run');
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

describe('partial run wording: pass is never overclaimed', () => {
  it('AA pass and AAA fail names what passed and what needs review', () => {
    const report = g727272(['wcag-aa', 'wcag-aaa']);
    expect(report.colourPairs[0].pass).toBe(true);
    expect(report.colourPairs[0].passAaa).toBe(false);
    expect(verdictWord(report)).toBe('PASS (checks run only)');
    const detail = resultDetail(report);
    expect(detail).toBe('Passes: WCAG AA. Needs review: WCAG AAA. (1 colour combination)');
    expect(detail).not.toMatch(/Passes the checks that were run/);
  });
  it('every pair badge in Markdown and PDF text says checks run only on a pass', async () => {
    const report = g727272(['wcag-aa']);
    expect(pairBadges(report.colourPairs[0], report.checks)[0].partial).toBe(true);
    const md = buildMarkdown([entryFor(report)], 'now');
    expect(md).toContain('[AA PASS (checks run only)]');
    expect(md).not.toContain('[AA PASS]');
    const both = buildMarkdown([entryFor(g727272(['wcag-aa', 'wcag-aaa']))], 'now');
    expect(both).toContain('Passes: WCAG AA. Needs review: WCAG AAA.');
    expect(both).toContain('[AA PASS (checks run only)]');
    expect(both).toContain('[AAA FAIL]');
    expect(await buildPdf([entryFor(g727272(['wcag-aa', 'wcag-aaa']))], 'now')).toBeTruthy();
  });
  it('a full run keeps the original wording and plain badges', () => {
    const report = g727272();
    expect(resultDetail(report)).toBe(report.detail);
    const md = buildMarkdown([entryFor(report)], 'now');
    expect(md).toContain('[AA PASS]');
    expect(md).not.toContain('checks run only');
  });
});

describe('exports', () => {
  it('markdown opens with the scope and a partial line, and leaves out switched-off checks', () => {
    const report = greyReport(['wcag-aa', 'apca']);
    const md = buildMarkdown([entryFor(report)], 'now');
    expect(md).toContain('**This report checks the image for WCAG AA and APCA only.**');
    expect(md).toContain('Partial report: 2 of 6 checks were run. This is not a full accessibility check.');
    expect(md).toContain('WCAG AA');
    expect(md).not.toMatch(/WCAG AAA/);
    expect(md).not.toMatch(/\| \[Vestibular\]|\| \[Cognitive\]|\| \[CVD contrast\]/);
    expect(md).not.toContain('Not run');
  });
  it('markdown with everything on has the full scope and no partial line', () => {
    const md = buildMarkdown([entryFor(greyReport())], 'now');
    expect(md).toContain('This report checks the image for all six checks.');
    expect(md).not.toContain('Partial report');
  });
  it('markdown never prints a bare PASS for a partial pass', () => {
    const report = greyReport(['wcag-aa']);
    setPairSize(report, report.colourPairs[0], 'large', 1);
    const md = buildMarkdown([entryFor(report)], 'now');
    expect(md).toContain('**[PASS (checks run only)]**');
    expect(md).not.toMatch(/\*\*Result:\*\* \*\*\[PASS\]|\.png\)[^\n]*\*\*\[PASS\]/); // the single-check row may say PASS: it is labelled
  });
  it('the PDF builds for a partial report', async () => {
    const doc = await buildPdf([entryFor(greyReport(['apca']))], 'now');
    expect(doc).toBeTruthy();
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
  it('round-trips a partial selection and clears the key for all six', () => {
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
  it('pair badges are marked partial only when fewer than six checks ran', () => {
    const p = greyReport().colourPairs[0];
    expect(pairBadges(p, ['apca']).every((b) => b.partial)).toBe(true);
    expect(pairBadges(p).some((b) => b.partial)).toBe(false);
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
