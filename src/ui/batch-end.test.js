/**
 * End of a batch and reset: failed images, focus, announcement, and the same
 * "Fail" wording on screen and in exports.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { analyseImage } from '../core/analyse.js';
import { batchSummary, pairBadges, badgeWord, wcagLine, imageBadges, resultDetail } from '../export/checks.js';
import { buildMarkdown } from '../export/markdown.js';
import { showBatchEnd, showSettings, showStart } from './batch-end.js';

// Grey bars on white. 0: passes all; 114: fails AAA only; 136: fails AA.
function report(grey, checks) {
  const width = 120, height = 60;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const left of [20, 40, 60]) {
    for (let y = 20; y < 34; y++) for (let x = left; x < left + 8; x++) data.set([grey, grey, grey], (y * width + x) * 4);
  }
  return analyseImage({ width, height, data }, [{ text: 'III', score: 1, bbox: { x: 16, y: 18, w: 56, h: 18 } }], 1, checks);
}
const noText = () => analyseImage({ width: 4, height: 4, data: new Uint8ClampedArray(64).fill(255) }, [], 1);

/** Just enough of an element: like a browser, focus() does nothing inside a hidden section. */
let active;
function el(parent = null) {
  const node = {
    parent, hidden: false, textContent: '', children: [],
    append(...kids) { for (const k of kids) { k.parent = node; node.children.push(k); } },
    replaceChildren() { node.children = []; },
    querySelector: () => node.children[0],
    addEventListener(type, fn) { node[`on${type}`] = fn; },
    setAttribute() {},
    focus() {
      for (let n = node; n; n = n.parent) if (n.hidden) return;
      active = node;
    }
  };
  return node;
}

let els, heading;
const visible = () => ['landing', 'settings', 'results', 'actionBar'].filter((k) => !els[k].hidden);
beforeEach(() => {
  active = null;
  vi.stubGlobal('document', { createElement: () => el() });
  const results = el();
  const landing = el(), settings = el();
  els = {
    landing, settings, processing: el(settings), results, actionBar: el(),
    header: el(results), failures: el(results), status: el(),
    chosen: el(landing), chosenCount: el(landing), chosenList: el(landing), startHeading: el(landing), settingsHeading: el(settings)
  };
  heading = el();
  els.header.append(heading);
  results.hidden = settings.hidden = true;
});
afterEach(() => vi.unstubAllGlobals());

const ok  = (grey) => ({ filename: 'good.png', report: report(grey) });
const bad = { filename: 'broken.png', error: 'The source image could not be decoded.' };
const text = (node) => node.textContent + node.children.map(text).join('|');

describe('a batch with failed images', () => {
  it('lists the count, name and reason in the results', () => {
    showBatchEnd(els, [ok(0), bad]);
    expect(els.failures.hidden).toBe(false);
    expect(els.failures.children[0].textContent).toBe('1 image could not be checked');
    expect(text(els.failures)).toContain('broken.png: The source image could not be decoded.');
  });
  it('hides the list when every image was checked', () => {
    showBatchEnd(els, [ok(0)]);
    expect(els.failures.hidden).toBe(true);
  });
  it('does not count failed images as checked', () => {
    showBatchEnd(els, [ok(136), ok(0), bad]);
    expect(els.status.textContent).toBe('2 images checked. 1 fails WCAG AA. 1 fails Advanced checks. 1 needs review on Advanced checks. 1 could not be checked. PDF and Markdown reports are ready to download.');
  });
  it('stays on step 2 with the queue, and says so, when nothing was checked', () => {
    showSettings(els);
    els.processing.hidden = false;
    active = null;
    showBatchEnd(els, [bad, bad]);
    expect(visible()).toEqual(['settings']);
    expect(els.processing.hidden).toBe(false);
    expect(els.status.textContent).toBe('No images checked. 2 could not be checked.');
    expect(active).toBeNull();
  });
  it('waits while an image has no outcome yet', () => {
    showBatchEnd(els, [ok(0), { filename: 'slow.png' }]);
    expect(els.status.textContent).toBe('');
    expect(active).toBeNull();
  });
});

describe('focus', () => {
  it('moves to the results heading, even if the results were hidden', () => {
    showBatchEnd(els, [ok(0)]);
    expect(active).toBe(heading);
    expect(heading.tabIndex).toBe(-1);
  });
  it('lands on the step 2 heading', () => {
    showSettings(els);
    expect(visible()).toEqual(['settings']);
    expect(active).toBe(els.settingsHeading);
  });
  it('lands on the step 1 heading after a reset, with nothing kept', () => {
    showBatchEnd(els, [ok(0), bad]);
    showStart(els);
    expect(visible()).toEqual(['landing']);
    expect(els.failures.hidden).toBe(true);
    expect(els.failures.children).toEqual([]);
    expect(els.chosen.hidden).toBe(true);
    expect(active).toBe(els.startHeading);
    expect(els.status.textContent).toBe('');
  });
  it('lists the files kept when going back, each with a named Remove button', () => {
    const removed = [];
    showSettings(els);
    showStart(els, [{ filename: 'a.png' }, { filename: 'b.png' }, { filename: 'a.png' }], (e) => removed.push(e.filename));
    expect(els.chosen.hidden).toBe(false);
    expect(els.chosenCount.textContent).toBe('3 images chosen');
    const buttons = els.chosenList.children.map((li) => li.children[1]);
    expect(buttons.map((b) => b.textContent + b.children[0].textContent))
      .toEqual(['Remove a.png, number 1', 'Remove b.png', 'Remove a.png, number 3']);
    buttons[1].onclick();
    expect(removed).toEqual(['b.png']);
  });
});

describe('announcement verdict', () => {
  const say = (reports, failed = 0) => batchSummary(reports, failed).replace(' PDF and Markdown reports are ready to download.', '');
  it('states AA, and AAA when more images fail it', () => {
    expect(say([report(114)])).toBe('1 image checked. None fail WCAG AA. 1 fails WCAG AAA.');
    expect(say([report(136), report(136)])).toBe('2 images checked. 2 fail WCAG AA. 2 fail Advanced checks.');
  });
  it('never lets an image without text stand as a pass', () => {
    expect(say([noText()])).toBe('1 image checked. 1 has no text to check.');
    expect(say([report(0), noText()])).toBe('2 images checked. None fail WCAG AA. 1 needs review on Advanced checks. 1 has no text to check.');
  });
  it('names only the level that was run, and reports other failures', () => {
    expect(say([report(136, ['wcag-aaa'])])).toBe('1 image checked. 1 fails WCAG AAA.');
    expect(say([report(200, ['apca'])])).toBe('1 image checked. 1 fails the checks that were run.');
    expect(say([report(200, ['wcag-aa', 'apca'])])).toBe('1 image checked. 1 fails WCAG AA. 1 fails Advanced checks.');
    // Passes AA but fails on another run check: that must be said too.
    const flagged = report(0, ['wcag-aa', 'apca']);
    flagged.colourPairs[0].apca = { status: 'FAIL' };
    expect(say([flagged])).toBe('1 image checked. None fail WCAG AA. 1 fails Advanced checks.');
    flagged.colourPairs[0].apca = { status: 'WARN' };
    expect(say([flagged])).toBe('1 image checked. None fail WCAG AA. 1 needs review on Advanced checks.');
  });
  it('names only the checks that did not pass in the failure sentence', () => {
    expect(resultDetail(report(136, ['wcag-aa', 'wcag-aaa', 'cvd']))).not.toContain('Passes');
    const aaaOnly = resultDetail(report(114, ['wcag-aaa', 'cvd']));
    expect(aaaOnly).toBe('1 of 1 colour combination fails at least one check. Fail: WCAG AAA.');
  });
});

describe('screen and exports say "Fail" for an AAA failure', () => {
  for (const [name, checks] of [['full run', undefined], ['AA and AAA only', ['wcag-aa', 'wcag-aaa']]]) {
    it(name, () => {
      const r = report(114, checks);
      expect(badgeWord(pairBadges(r.colourPairs[0], r.checks)[1])).toBe('Fail');
      expect(wcagLine(r)).toContain('1 fails WCAG AAA');
      const md = buildMarkdown([{ filename: 'a.png', screenshotScale: 1, pairAssets: [], report: r }], 'now');
      expect(md).toContain('1 fails WCAG AAA');
      expect(`${md} ${imageBadges(r).map((b) => `${b.label} ${badgeWord(b)}`).join(' ')} ${resultDetail(r)}`).not.toMatch(/need(s)? review: WCAG|WCAG contrast.*review/i);
    });
  }
  it('counts AA and AAA-only failures apart', () => {
    const r = report(136);
    r.colourPairs.push(report(114).colourPairs[0]);
    expect(wcagLine(r)).toContain('1 fails WCAG AA · 1 more fails WCAG AAA');
  });
});
