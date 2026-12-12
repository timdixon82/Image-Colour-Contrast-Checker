/**
 * Which step is on screen (1 choose images, 2 settings, 3 results), where
 * focus goes, the chosen files on step 1, the list of images that could not be
 * checked and what is announced. An entry is checked when it has a `report` and
 * failed when it has an `error`.
 *
 * @module ui/batch-end
 */

import { batchSummary } from '../export/checks.js';
import { failedHeading, failedItem, chosenCount } from '../export/strings.js';
import { removeButton } from './settings.js';

/** Lists each image that could not be checked, with its reason. */
function renderFailures(el, failed) {
  el.replaceChildren();
  el.hidden = !failed.length;
  if (!failed.length) return;
  const h3 = document.createElement('h3');
  h3.textContent = failedHeading(failed.length);
  const ul = document.createElement('ul');
  for (const e of failed) {
    const li = document.createElement('li');
    li.textContent = failedItem(e.filename, e.error);
    ul.append(li);
  }
  el.append(h3, ul);
}

/** Focus lands on the heading of the step just shown. */
function focusHeading(heading) {
  heading.tabIndex = -1;
  heading.focus();
}

/**
 * Shows step 1, 2 or 3 and puts focus on its heading.
 *
 * @param {Object} els  landing, settings, processing, results, startHeading,
 *   settingsHeading, resultsHeading
 * @param {number} step
 */
export function showStep(els, step) {
  els.landing.hidden  = step !== 1;
  els.settings.hidden = step !== 2;
  els.results.hidden  = step !== 3;
  // Progress from an earlier try is cleared.
  if (step === 2) els.processing.hidden = true;
  focusHeading([els.startHeading, els.settingsHeading, els.resultsHeading][step - 1]);
}

/**
 * The end of a batch, or null while an image has no outcome. With nothing
 * checked there are no results to show: the reader stays on step 2 with the
 * queue (and its errors) and can try again.
 *
 * @param {Object} els  failures
 * @param {Array<{ filename: string, report?: Object, error?: string }>} entries
 * @returns {?{ show: boolean, message: string }}
 */
export function batchEnd(els, entries) {
  if (entries.some((e) => !e.report && !e.error)) return null;

  const reports = entries.filter((e) => e.report).map((e) => e.report);
  const failed  = entries.filter((e) => e.error);
  renderFailures(els.failures, reports.length ? failed : []);
  return { show: reports.length > 0, message: batchSummary(reports, failed.length) };
}

/** The files kept on step 1, each with its own Remove button. */
export function renderChosen(els, entries, onRemove) {
  els.chosen.hidden = !entries.length;
  // Never empty: an empty heading fails WCAG 1.3.1 even while hidden.
  els.chosenCount.textContent = chosenCount(entries.length);
  els.chosenList.replaceChildren();
  for (const entry of entries) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = entry.filename;
    li.append(name, removeButton(entry, entries, onRemove));
    els.chosenList.append(li);
  }
}
