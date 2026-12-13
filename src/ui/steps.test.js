/** Which steps can be opened, stale results, the step buttons and Back. */

import { describe, it, expect } from 'vitest';
import { signature, reachable, stepReason, resultsNotice, drawSteps, createStepHistory } from './steps.js';

const files = (...scales) => scales.map((screenshotScale, i) => ({ id: `f${i}`, screenshotScale }));
const made = signature(files(2, 2), ['wcag-aa', 'apca']);
const view = (entries, checks = ['wcag-aa', 'apca'], checked = made) =>
  ({ count: entries.length, checked, now: signature(entries, checks) });

describe('results are current only for the choices that made them', () => {
  it('opens step 3 when nothing changed', () => {
    expect(reachable(3, view(files(2, 2)))).toBe(true);
  });
  it.each([
    ['an image scale changes', view(files(2, 3))],
    ['a file is removed', view(files(2))],
    ['a file is added', view(files(2, 2, 2))],
    ['a check is switched off', view(files(2, 2), ['wcag-aa'])],
    ['nothing was checked', view(files(2, 2), undefined, '')]
  ])('closes step 3 when %s', (_, v) => {
    expect(reachable(3, v)).toBe(false);
    expect(reachable(2, v)).toBe(true);
  });
  it('opens again when the change is undone', () => {
    const entries = files(2, 2);
    entries[0].screenshotScale = 3;
    expect(reachable(3, view(entries))).toBe(false);
    entries[0].screenshotScale = 2;
    expect(reachable(3, view(entries))).toBe(true);
  });
  it('needs files for steps 2 and 3, and says why', () => {
    const none = view([]);
    expect([1, 2, 3].map((n) => reachable(n, none))).toEqual([true, false, false]);
    expect(stepReason(3, none)).toBe('Choose at least one image first.');
    expect(stepReason(3, view(files(1)))).toBe('Press Check images on step 2 first.');
  });
});

describe('announcing the state of the results', () => {
  it('says they are hidden, then that they are current again', () => {
    const changed = resultsNotice(false, view(files(2, 3)));
    expect(changed).toEqual({ stale: true, message: expect.stringContaining('hidden') });
    const undone = resultsNotice(changed.stale, view(files(2, 2)));
    expect(undone).toEqual({ stale: false, message: 'Your results are current again. Step 3 is open.' });
  });
  it('says nothing when they were never out of date, or there are none', () => {
    expect(resultsNotice(false, view(files(2, 2))).message).toBe('');
    expect(resultsNotice(true, view([])).message).toBe('');
    expect(resultsNotice(false, view(files(2), undefined, '')).message).toBe('');
  });
});

function button() {
  const attrs = {};
  const hidden = new Set();
  const note = { textContent: '', hidden, classList: { toggle: (c, on) => (on ? hidden.add(c) : hidden.delete(c)) } };
  const comma = { textContent: '' };
  return {
    attrs, note, comma,
    querySelector: (selector) => (selector === '.step-comma' ? comma : note),
    setAttribute: (k, v) => { attrs[k] = v; },
    removeAttribute: (k) => { delete attrs[k]; }
  };
}

describe('step buttons', () => {
  it('marks the current step and says which is out of date', () => {
    const buttons = [button(), button(), button()];
    drawSteps(buttons, 2, view(files(3, 2)), false);
    expect(buttons.map((b) => b.attrs)).toEqual([{}, { 'aria-current': 'step' }, { 'aria-disabled': 'true' }]);
    expect(buttons.map((b) => b.note.textContent)).toEqual(['', '', ' out of date']);
    expect(buttons.map((b) => b.comma.textContent)).toEqual(['', '', ',']);
    // "out of date" is shown; "not ready" is only spoken.
    expect(buttons[2].note.hidden.has('sr-only')).toBe(false);
  });
  it('says "not ready" before there is anything', () => {
    const buttons = [button(), button(), button()];
    drawSteps(buttons, 1, view([], undefined, ''), false);
    expect(buttons.map((b) => b.note.textContent)).toEqual(['', ' not ready', ' not ready']);
    expect(buttons[2].note.hidden.has('sr-only')).toBe(true);
  });
  it('locks every step while images are worked on', () => {
    const buttons = [button(), button(), button()];
    drawSteps(buttons, 2, view(files(2, 2)), true);
    expect(buttons.every((b) => b.attrs['aria-disabled'] === 'true')).toBe(true);
  });
});

function fakeHistory() {
  const h = {
    stack: [null], at: 0,
    replaceState(s) { h.stack[h.at] = s; },
    pushState(s) { h.stack.length = ++h.at; h.stack.push(s); },
    go(d) { h.at += d; }
  };
  return h;
}

describe('browser history', () => {
  it('goes back one step, even after jumping forward two', () => {
    const h = fakeHistory();
    const steps = createStepHistory(h);
    steps.moveTo(3);
    expect(h.stack.map((s) => s.step)).toEqual([1, 2, 3]);
    h.go(-1); // Back
    expect(steps.popped(h.stack[h.at])).toBe(2);
  });
  it('unwinds when a step button goes back, and ignores its own move', () => {
    const h = fakeHistory();
    const steps = createStepHistory(h);
    steps.moveTo(3);
    steps.moveTo(1);
    expect(h.at).toBe(0);
    expect(steps.popped(h.stack[h.at])).toBeNull();
  });
  it('ignores an entry that is not a step, such as a hash change', () => {
    expect(createStepHistory(fakeHistory()).popped(null)).toBeNull();
  });
});
