/**
 * What the page does when a batch ends, and when it is reset: which sections
 * show, the list of images that could not be checked, where focus goes and
 * what is announced. An entry is checked when it has a `report` and failed
 * when it has an `error`.
 *
 * @module ui/batch-end
 */

import { batchSummary } from '../export/checks.js';
import { failedHeading, failedItem } from '../export/strings.js';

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

/**
 * @param {Object} els  landing, processing, results, actionBar, header, failures, status
 * @param {Array<{ filename: string, report?: Object, error?: string }>} entries
 */
export function showBatchEnd(els, entries) {
  // A second drop can overlap the first: wait until every image has an outcome.
  if (entries.some((e) => !e.report && !e.error)) return;

  const reports = entries.filter((e) => e.report).map((e) => e.report);
  const failed  = entries.filter((e) => e.error);
  const any     = reports.length > 0;

  // With nothing checked, keep the queue (with its errors) and the dropzone on
  // screen so the failure is visible and the user can retry.
  els.results.hidden    = !any;
  els.actionBar.hidden  = !any;
  els.landing.hidden    = any;
  els.processing.hidden = any;

  if (any) {
    renderFailures(els.failures, failed);
    const heading = els.header.querySelector('h2');
    heading.tabIndex = -1;
    heading.focus();
  }
  els.status.textContent = batchSummary(reports, failed.length);
}

/** Back to the start, with focus on the "Choose files" button once it is visible. */
export function showLanding(els, chooseBtn) {
  renderFailures(els.failures, []);
  els.results.hidden    = true;
  els.processing.hidden = true;
  els.actionBar.hidden  = true;
  els.landing.hidden    = false;
  els.status.textContent = '';
  chooseBtn.focus();
}
