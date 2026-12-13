/**
 * No bare Pass on a reduced run: every Pass, Passes or "all pass" in the screen
 * strings, the Markdown and the PDF text names the checks it covers.
 */

import { describe, it, expect, vi } from 'vitest';

const pdfText = [];
vi.mock('../lib/pdf-ua/index.js', async (orig) => {
  const m = await orig();
  return {
    ...m,
    createDocument: (...args) => {
      const doc = m.createDocument(...args);
      const text = doc.text.bind(doc);
      doc.text = (t, ...rest) => { if (typeof t === 'string') pdfText.push(t); return text(t, ...rest); };
      return doc;
    }
  };
});

import { analyseImage, CHECK_IDS } from '../core/analyse.js';
import { CHECK_OPTIONS, passScopeNote } from './strings.js';
import {
  pairBadges, badgeWord, wcagLine, advancedLine, resultDetail, imageBadges, overallLine
} from './checks.js';
import { buildMarkdown } from './markdown.js';
import { buildPdf } from './pdf.js';

function report(rgb, checks) {
  const width = 120, height = 60;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const left of [20, 40, 60]) {
    for (let y = 20; y < 34; y++) for (let x = left; x < left + 8; x++) data.set(rgb, (y * width + x) * 4);
  }
  return analyseImage({ width, height, data }, [{ text: 'III', score: 1, bbox: { x: 16, y: 18, w: 56, h: 18 } }], 1, checks);
}
const entryFor = (r) => ({ filename: 'shot.png', screenshotScale: 1, pairAssets: [], report: r });

// The nine selections from the second review.
const SELECTIONS = {
  'colour vision': ['cvd'],
  'colour vision + APCA + vestibular': ['apca', 'cvd', 'vestibular'],
  vestibular: ['vestibular'],
  APCA: ['apca'],
  AA: ['wcag-aa'],
  AAA: ['wcag-aaa'],
  'AA + AAA': ['wcag-aa', 'wcag-aaa'],
  cognitive: ['cognitive'],
  'all but AA': CHECK_IDS.filter((id) => id !== 'wcag-aa')
};
// Black passes everything; #727272 passes AA only; #888888 fails.
const COLOURS = [[0, 0, 0], [114, 114, 114], [136, 136, 136]];

const NAMES = { cvd: ['colour vision', 'CVD contrast'] };
const namesOf = (id) => NAMES[id] ?? [CHECK_OPTIONS.find((o) => o.id === id).phrase];

/** Every line with a pass word must name one of the selected checks in the same line. */
function barePasses(lines, ids) {
  const names = ids.flatMap(namesOf).map((n) => n.toLowerCase());
  // A name counts only when it is not a fragment of a longer word (so "AA" does not match "AAA").
  const hasName = (line, n) => {
    const l = line.toLowerCase();
    for (let i = l.indexOf(n); i !== -1; i = l.indexOf(n, i + 1)) {
      const before = l[i - 1] ?? ' ';
      const after  = l[i + n.length] ?? ' ';
      if (!/[a-z]/.test(before) && !/[a-z]/.test(after)) return true;
    }
    return false;
  };
  // The limit on every pass is not a verdict, so it names no check.
  return lines.filter((l) => l !== passScopeNote() && /\bpass(es)?\b/i.test(l) && !names.some((n) => hasName(l, n)));
}

describe.each(Object.entries(SELECTIONS))('no bare Pass: %s', (_label, ids) => {
  it('screen strings, Markdown and PDF name the checks behind every Pass', async () => {
    for (const rgb of COLOURS) {
      const r = report(rgb, ids);
      const screen = [
        ...imageBadges(r).map((b) => `${b.label} ${badgeWord(b)}`), resultDetail(r), overallLine(r), wcagLine(r), advancedLine(r),
        ...r.colourPairs.flatMap((p) => pairBadges(p, ids).map((b) => `${b.label} ${badgeWord(b)}`))
      ].filter(Boolean);
      expect(barePasses(screen, ids), 'screen').toEqual([]);
      expect(barePasses(buildMarkdown([entryFor(r)], 'now').split('\n'), ids), 'markdown').toEqual([]);
      pdfText.length = 0;
      await buildPdf([entryFor(r)], 'now');
      expect(pdfText.length).toBeGreaterThan(0);
      // A lone "Pass" is a check-table cell: the check name sits in a cell just before it.
      const cells = pdfText.flatMap((t) => t.split('\n'));
      const lines = cells.map((t, i) => (/^pass$/i.test(t) ? `${cells.slice(Math.max(0, i - 3), i).join(' ')} ${t}` : t));
      expect(barePasses(lines, ids), 'pdf').toEqual([]);
    }
  });
});

describe('words never used on screen or in exports', () => {
  it('no "partial" and no "checks run only" in any reduced report', () => {
    for (const ids of Object.values(SELECTIONS)) {
      const md = buildMarkdown([entryFor(report([0, 0, 0], ids))], 'now');
      expect(md).not.toMatch(/partial|checks run only/i);
    }
  });
});

describe('a pass names only the checks that passed', () => {
  const both = ['wcag-aa', 'wcag-aaa'];
  const grey = [114, 114, 114]; // AA pass, AAA fail

  const words = (r) => imageBadges(r).map((b) => `${b.label} ${badgeWord(b)}`);

  it('image results pass AA and fail AAA', () => {
    expect(words(report(grey, both))).toEqual(['WCAG AA Pass: WCAG AA only', 'WCAG AAA Fail']);
  });

  it('Markdown summary, result line and PDF text never claim an AAA pass', async () => {
    const r = report(grey, both);
    const md = buildMarkdown([entryFor(r)], 'now');
    expect(md).toContain('| Image | WCAG AA | WCAG AAA | Advanced checks |');
    expect(md).toContain('| **Pass: WCAG AA only** | **Fail** | Not run |');
    expect(md).toContain('**Result:** WCAG AA: **Pass: WCAG AA only** · WCAG AAA: **Fail**');
    expect(md).not.toContain('PASS: WCAG AA and WCAG AAA');
    expect(md).not.toContain('Passes: WCAG AA and WCAG AAA');
    pdfText.length = 0;
    await buildPdf([entryFor(r)], 'now');
    const text = pdfText.join('\n');
    expect(text).toContain('WCAG AA: Pass: WCAG AA only');
    expect(text).toContain('WCAG AAA: Fail');
    expect(text).not.toMatch(/pass(es)?: WCAG AA and/i);
  });

  it('still names each when both pass', () => {
    expect(words(report([0, 0, 0], both))).toEqual(['WCAG AA Pass: WCAG AA only', 'WCAG AAA Pass: WCAG AAA only']);
  });

  it('uses singular agreement for one combination', () => {
    const fail = resultDetail(report([136, 136, 136], both));
    expect(fail).toMatch(/^1 of 1 colour combination fails /);
    expect(overallLine(report(grey, ['wcag-aa', 'apca', 'cvd', 'vestibular', 'cognitive']))).not.toMatch(/\b1 need review/);
  });
});
