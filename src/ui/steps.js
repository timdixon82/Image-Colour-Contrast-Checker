/**
 * The step buttons, which steps can be opened, and the browser history that
 * makes Back go back one step. No step 3 unless the results on screen were made
 * from the files, pixel densities and checks chosen now.
 *
 * @module ui/steps
 */

import {
  STEP_NOT_READY, STEP_OUT_OF_DATE, NEED_FILES, NEED_CHECK, STALE_RESULTS, RESULTS_CURRENT
} from '../export/strings.js';

/** What the results depend on. A size choice is left out: it updates results at once. */
export const signature = (entries, checks) =>
  JSON.stringify([entries.map((e) => [e.id, e.screenshotScale]), checks]);

/**
 * @typedef {Object} View
 * @property {number} count    images chosen
 * @property {string} checked  signature of the results held, or '' for none
 * @property {string} now      signature of the choices on screen
 */

/** @param {number} step  @param {View} view */
export const reachable = (step, { count, checked, now }) =>
  step === 1 || (count > 0 && (step === 2 || checked === now));

/** Why a step cannot be opened. */
export const stepReason = (step, { count }) => (count && step === 3 ? NEED_CHECK : NEED_FILES);

/**
 * What to announce about the results held after a change.
 *
 * @param {boolean} wasStale  they were out of date before the change
 * @param {View} view
 * @returns {{ stale: boolean, message: string }}
 */
export function resultsNotice(wasStale, view) {
  const stale = Boolean(view.checked && view.count) && !reachable(3, view);
  if (stale) return { stale, message: STALE_RESULTS };
  return { stale, message: wasStale && reachable(3, view) ? RESULTS_CURRENT : '' };
}

/**
 * Marks the current step and any that cannot be opened. They stay in the Tab
 * order (`aria-disabled`). All are locked while images are worked on.
 */
export function drawSteps(buttons, current, view, busy) {
  buttons.forEach((button, i) => {
    const step = i + 1;
    const open = reachable(step, view);
    const stale = step === 3 && view.checked && view.count;
    const note  = open ? '' : (stale ? STEP_OUT_OF_DATE : STEP_NOT_READY);
    // The comma is spoken only: shown, it sits alone at the start of the note's line.
    button.querySelector('.step-comma').textContent = note && ',';
    const noteEl = button.querySelector('.step-note');
    noteEl.textContent = note && ` ${note}`;
    // "Out of date" is shown; "not ready" is spoken, and seen as the dashed edge.
    noteEl.classList.toggle('sr-only', note !== STEP_OUT_OF_DATE);
    if (step === current) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
    if (open && !busy) button.removeAttribute('aria-disabled');
    else button.setAttribute('aria-disabled', 'true');
  });
}

/**
 * Keeps one history entry for each step up to the one shown, so Back always
 * goes to the step before, however the reader got there.
 *
 * @param {History} history
 */
export function createStepHistory(history) {
  let at = 1;
  history.replaceState({ step: 1 }, '');
  return {
    moveTo(step) {
      if (step < at) history.go(step - at);
      for (let s = at + 1; s <= step; s++) history.pushState({ step: s }, '');
      at = step;
    },
    /** The step a popstate asks for, or null when it is one of our own moves. */
    popped(state) {
      if (!state?.step || state.step === at) return null;
      at = state.step;
      return at;
    }
  };
}
