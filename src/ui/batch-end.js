/**
 * Which step is on screen (1 choose images, 2 settings, 3 results), where
 * focus goes, the list of images that could not be checked and what is
 * announced. An entry is checked when it has a `report` and failed when it
 * has an `error`.
 *
 * @module ui/batch-end
 */

import { batchSummary } from '../export/checks.js';
import { failedHeading, failedItem, chosenFiles } from '../export/strings.js';

/** Lists each image that could not be checked, with its reason. */
function renderFailures(el, failed) {
  el.replaceChildren();
  el.hidden = !failed.length;
  if (!failed.length) return;
  const h2 = document.createElement('h2');
  h2.textContent = failedHeading(failed.length);
  const ul = document.createElement('ul');
  for (const e of failed) {
    const li = document.createElement('li');
    li.textContent = failedItem(e.filename, e.error);
    ul.append(li);
  }
  el.append(h2, ul);
}

/** Focus lands on the heading of the step just shown. */
function focusHeading(heading) {
  heading.tabIndex = -1;
  heading.focus();
}

/** Shows one step: 'start', 'settings' or 'results'. */
function showStep(els, step) {
  els.landing.hidden   = step !== 'start';
  els.settings.hidden  = step !== 'settings';
  els.results.hidden   = step !== 'results';
  els.actionBar.hidden = step !== 'results';
}

/**
 * @param {Object} els  landing, settings, processing, results, actionBar, header, failures,
 *   status, chosen, chosenList, startHeading, settingsHeading
 * @param {Array<{ filename: string, report?: Object, error?: string }>} entries
 */
export function showBatchEnd(els, entries) {
  if (entries.some((e) => !e.report && !e.error)) return;

  const reports = entries.filter((e) => e.report).map((e) => e.report);
  const failed  = entries.filter((e) => e.error);

  // With nothing checked, stay on step 2 with the queue (and its errors) so the
  // failure is visible and the user can retry.
  if (reports.length) {
    showStep(els, 'results');
    renderFailures(els.failures, failed);
    focusHeading(els.header.querySelector('h2'));
  }
  els.status.textContent = batchSummary(reports, failed.length);
}

/** Step 2, with any progress from an earlier try cleared. */
export function showSettings(els) {
  showStep(els, 'settings');
  els.processing.hidden = true;
  els.status.textContent = '';
  focusHeading(els.settingsHeading);
}

/** Step 1. Chosen files are kept, listed, and offer a way back to settings. */
export function showStart(els, names = []) {
  renderFailures(els.failures, []);
  showStep(els, 'start');
  els.chosen.hidden = !names.length;
  els.chosenList.textContent = names.length ? chosenFiles(names) : '';
  els.status.textContent = '';
  focusHeading(els.startHeading);
}
