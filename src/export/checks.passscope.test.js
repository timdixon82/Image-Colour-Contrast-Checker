/**
 * No unnamed Pass on a reduced run: every Pass, Passes or "all pass" in the
 * screen strings, the Markdown and the PDF text names the checks it covers, or
 * sits under a row label or column heading that does. Checks that were not run
 * have no column, row or "Not run".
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
  pairBadges, badgeWord, wcagLine, advancedLine, imageBadges, overallLine, summaryCards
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
  const advanced = CHECK_IDS.slice(2).every((id) => ids.includes(id)) ? ['Advanced checks'] : [];
  const names = [...ids.flatMap(namesOf), ...advanced].map((n) => n.toLowerCase());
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
  // Nor is a card's count of pairs, which sits under the check's name.
  const count = /(^|\| )\d+ of \d+ colour pairs? pass(es)?/;
  return lines.filter((l) => l !== passScopeNote() && !count.test(l) && /\bpass(es)?\b/i.test(l) && !names.some((n) => hasName(l, n)));
}

/** Markdown lines, with each table cell prefixed by its column heading. */
function headedLines(md) {
  let head = null;
  return md.split('\n').flatMap((line, i, all) => {
    if (!line.startsWith('|')) { head = null; return [line]; }
    if (/^\|(---|:---:)\|/.test(all[i + 1] ?? '')) {
      const full = { AA: 'WCAG AA', AAA: 'WCAG AAA', Advanced: 'Advanced checks' };
      head = line.split(' | ').map((c) => { const name = c.replace(/^\| | \|$/g, ''); return full[name] ?? name; });
      return [];
    }
    // The check tables name the check on each row, so those rows stay whole.
    if (!head || head[0] === 'Check') return [line];
    return line.split(' | ').map((cell, n) => `${head[n]} ${cell}`);
  });
}

describe.each(Object.entries(SELECTIONS))('no bare Pass: %s', (_label, ids) => {
  it('screen strings, Markdown and PDF name the checks behind every Pass', async () => {
    for (const rgb of COLOURS) {
      const r = report(rgb, ids);
      const screen = [
        ...imageBadges(r).map((b) => `${b.label} ${badgeWord(b)}`), overallLine(r), wcagLine(r), advancedLine(r),
        ...r.colourPairs.flatMap((p) => pairBadges(p, ids).map((b) => `${b.label} ${badgeWord(b)}`))
      ].filter(Boolean);
      expect(barePasses(screen, ids), 'screen').toEqual([]);
      const md = buildMarkdown([entryFor(r)], 'now');
      expect(barePasses(headedLines(md), ids), 'markdown').toEqual([]);
      expect(md).not.toMatch(/Not run|Turned off|Switched off/);
      for (const [id, column] of [['wcag-aa', '| WCAG AA |'], ['wcag-aaa', '| WCAG AAA |']]) {
        expect(md.includes(column), column).toBe(ids.includes(id));
      }
      pdfText.length = 0;
      await buildPdf([entryFor(r)], 'now');
      expect(pdfText.length).toBeGreaterThan(0);
      // A cell that is exactly "Pass" is labelled by its column heading or row.
      const cells = pdfText.flatMap((t) => t.split('\n'));
      expect(barePasses(cells.filter((t) => t !== 'Pass'), ids), 'pdf').toEqual([]);
      expect(pdfText.join('\n')).not.toMatch(/Not run|Turned off|Switched off/);
    }
  });
});

describe('words never used on screen or in exports', () => {
  it('no "partial" and no "only these checks" in any reduced report', () => {
    for (const ids of Object.values(SELECTIONS)) {
      const md = buildMarkdown([entryFor(report([0, 0, 0], ids))], 'now');
      expect(md).not.toMatch(/partial|checks run only|only these checks|this report checks/i);
    }
  });
});

describe('a pass names only the checks that passed', () => {
  const both = ['wcag-aa', 'wcag-aaa'];
  const grey = [114, 114, 114]; // AA pass, AAA fail

  const words = (r) => imageBadges(r).map((b) => `${b.label} ${badgeWord(b)}`);

  it('image results pass AA and fail AAA', () => {
    expect(words(report(grey, both))).toEqual(['WCAG AA Pass', 'WCAG AAA Fail']);
  });

  it('Markdown and PDF tables put Pass and Fail in their own columns', async () => {
    const r = report(grey, both);
    const md = buildMarkdown([entryFor(r)], 'now');
    expect(md).toContain('| WCAG AA | WCAG AAA |\n|:---:|:---:|\n| **Pass** | **Fail** |');
    expect(md).toContain('| Image | File | AA | AAA |\n');
    expect(md).not.toContain('PASS: WCAG AA and WCAG AAA');
    pdfText.length = 0;
    await buildPdf([entryFor(r)], 'now');
    const text = pdfText.join('\n');
    expect(text).toContain('WCAG AA\nWCAG AAA\nPass\nFail');
    expect(text).not.toMatch(/pass(es)?: WCAG AA and/i);
  });

  it('still names each when both pass', () => {
    expect(words(report([0, 0, 0], both))).toEqual(['WCAG AA Pass', 'WCAG AAA Pass']);
  });

  it('uses singular agreement for one combination', () => {
    expect(summaryCards([report([136, 136, 136], both)], 0)[0].note).toBe('1 of 1 colour pair fails');
    expect(overallLine(report(grey, ['wcag-aa', 'apca', 'cvd', 'vestibular', 'cognitive']))).not.toMatch(/\b1 need review/);
  });
});
