/**
 * The results screen: verdict cards that never claim too much, and the detail
 * cards and override wording of a colour pair.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyseImage, setPairSize, CHECK_IDS } from '../core/analyse.js';
import { summaryCards, pairBadges, checkLine, pairChecks, reliesOnChoice } from '../export/checks.js';
import { screenScope, screenSizeStatus } from '../export/strings.js';
import { detailContent, renderImageCard, renderResultsHeader } from './report-view.js';
import { scaleSource } from './settings.js';

vi.mock('../render/canvas.js', () => {
  const picture = () => ({ dataUrl: '' });
  return { makeClip: picture, makePreview: picture, makeSwatch: picture, makeCbSim: picture };
});

// Grey bars on white. 0: passes AA and AAA; 114: fails AAA only; 136: fails AA.
function report(grey, checks) {
  const width = 120, height = 60;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const left of [20, 40, 60]) {
    for (let y = 20; y < 34; y++) for (let x = left; x < left + 8; x++) data.set([grey, grey, grey], (y * width + x) * 4);
  }
  return analyseImage({ width, height, data }, [{ text: 'III', score: 1, bbox: { x: 16, y: 18, w: 56, h: 18 } }], 1, checks);
}
const card = (cards, id) => cards.find((c) => c.id === id);

describe('verdict cards', () => {
  it('count the pairs that share the worst result', () => {
    const cards = summaryCards([report(0), report(136)], 0);
    expect(card(cards, 'wcag-aa')).toMatchObject({ word: 'Fail', note: '1 of 2 colour pairs fails' });
  });
  it('read "Incomplete", not "Pass", while an image was not checked', () => {
    expect(card(summaryCards([report(0)], 0), 'wcag-aa').word).toBe('Pass');
    expect(card(summaryCards([report(0)], 1), 'wcag-aa')).toMatchObject({
      word: 'Incomplete', status: 'WARN', note: '1 image could not be checked. 1 of 1 colour pair passes'
    });
    expect(card(summaryCards([report(136)], 1), 'wcag-aa').word).toBe('Fail');
  });
  it('show only the checks that were run', () => {
    const cards = summaryCards([report(0, ['wcag-aa'])], 0);
    expect(cards.map((c) => [c.id, c.word])).toEqual([['wcag-aa', 'Pass']]);
  });
  it('never turn "no text" into a pass', () => {
    const none = analyseImage({ width: 4, height: 4, data: new Uint8ClampedArray(64).fill(255) }, [], 1);
    expect(card(summaryCards([none], 0), 'wcag-aa')).toMatchObject({ word: 'No text detected', status: null });
    expect(card(summaryCards([none, report(0)], 0), 'wcag-aa').note).toContain('1 image has no text to check.');
  });
  it('say "Harsh" when that is the only shortfall', () => {
    const r = report(0, ['cognitive']);
    r.colourPairs[0].cognitive = { status: 'HARSH', message: 'Very strong contrast' };
    expect(pairBadges(r.colourPairs[0], r.checks)[0].status).toBe('HARSH');
    expect(card(summaryCards([r], 0), 'advanced')).toMatchObject({ word: 'Harsh', note: '1 of 1 colour pair is harsh' });
  });
});

describe('scope statement on screen', () => {
  it('says what was and was not included', () => {
    expect(screenScope(CHECK_IDS)).toMatch(/^All checks have been included: /);
    expect(screenScope(['wcag-aa', 'cvd'])).toMatch(/^The following checks have been included: WCAG AA and colour vision\. Not included: .*check by hand/);
  });
});

describe('results layout', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('says under the scope line what a pass leaves out', () => {
    let shown;
    vi.stubGlobal('document', { createElement: el });
    renderResultsHeader({ replaceChildren: (...kids) => { shown = kids; } }, CHECK_IDS);
    expect(shown.map((p) => p.textContent)[1]).toMatch(/^Single characters and very pale text .* a pass covers only the text that was found\./);
  });

  it('puts the closed colour-blindness views above the result rows', () => {
    vi.stubGlobal('document', { createElement: el, createElementNS: (_, tag) => el(tag) });
    const entry = { id: 'a', filename: 'a.png', sourceCanvas: {}, report: { hasText: false, colourPairs: [], checks: CHECK_IDS } };
    const card = renderImageCard(el('div'), entry);
    expect(card.children.map((c) => c.className)).toEqual(['image-head', 'image-views', 'plain pair-list']);
    // A native expander, closed to begin with, holding the pictures.
    const views = card.children[1];
    expect(views.tag).toBe('details');
    expect(views.children.map((c) => c.tag)).toEqual(['summary', 'div']);
    expect(views.attrs.open).toBeUndefined();
  });

  it('puts "What checks can be performed?" before the step buttons', () => {
    const page = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    const order = ['id="help"', 'id="check-glossary"', 'class="steps"'].map((s) => page.indexOf(s));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order[0]).toBeGreaterThan(-1);
  });

  it('gives every result picture button one width, with its picture centred', () => {
    const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
    expect(css).toContain('.crop .picture-button, .unchecked .picture-button { width: 11rem; }');
    expect(css).toContain('.crop .picture-button, .unchecked .picture-button { width: 100%; }');
    expect(css).toContain('.picture-button .thumb { object-position: center; }');
    expect(css).not.toMatch(/\.(crop-picture|area-picture) \{[^}]*object-position/);
  });

  it('keeps every step at the width of the step bar, with the checks button across all of it', () => {
    const page = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
    expect(page).not.toContain('narrow');
    expect(css).not.toMatch(/\.(narrow|step|check-glossary) \{[^}]*max-width/);
    expect(css).toContain('.help-bar .button { width: 100%; justify-content: flex-start; text-align: start; }');
  });
});

describe('a text size set by hand', () => {
  it('is marked on the row and in the detail line', () => {
    const r = report(136);
    const [p] = r.colourPairs;
    setPairSize(r, p, 'large');
    expect(screenSizeStatus(p, reliesOnChoice(p, r.checks))).toBe('Manual override. A pass here relies on it.');
    expect(screenSizeStatus(p, false)).toBe('Manual override (detected: under 24 px)');
    expect(checkLine(pairChecks(p, ['wcag-aa'])[0])).toContain('depends on the text size you set');
  });
});

describe('image scale source', () => {
  it('says read from the file, best guess or set by you', () => {
    expect(scaleSource({ statedScale: 2, guessedScale: 2, screenshotScale: 2 })).toBe('read from the file');
    expect(scaleSource({ statedScale: 1, guessedScale: 1, screenshotScale: 1 })).toBe('best guess');
    expect(scaleSource({ statedScale: 2, guessedScale: 2, screenshotScale: 2, scaleSet: true })).toBe('set by you');
  });
});

/** Just enough of an element to see what a detail card holds. */
function el(tag) {
  const node = {
    tag, hidden: false, textContent: '', className: '', children: [], attrs: {},
    append(...kids) { node.children.push(...kids); },
    replaceChildren(...kids) { node.children = kids; },
    setAttribute(name, value) { node.attrs[name] = value; },
    addEventListener(type, fn) { node[`on${type}`] = fn; }
  };
  return node;
}

describe('detail cards', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('show one card per run check, with an "i" button that opens its explanation', () => {
    vi.stubGlobal('document', { createElement: el, createElementNS: (_, tag) => el(tag) });
    const [p] = report(136).colourPairs;
    const [cards] = detailContent(p, ['wcag-aa', 'apca'], 'x');
    expect(cards.children).toHaveLength(2);
    const [top, , tip] = cards.children[0].children;
    const info = top.children[2];
    expect(info.children[1].textContent).toBe('About WCAG AA');
    expect(info.attrs['aria-controls']).toBe(tip.id);
    expect(tip.hidden).toBe(true);
    info.onclick();
    expect(tip.hidden).toBe(false);
    expect(info.attrs['aria-expanded']).toBe('true');
  });
});
