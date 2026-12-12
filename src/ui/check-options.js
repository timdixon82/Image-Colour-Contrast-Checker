// The "Advanced options" control: which of the six checks to run.
// Choices are kept in localStorage under one small key that holds only the
// selection, never images. Blocked or corrupt storage falls back to all on.

import { CHECK_IDS, normaliseChecks } from '../core/analyse.js';
import {
  CHECK_OPTIONS, ADV_OPTIONS_SUMMARY, ADV_OPTIONS_LEGEND, ADV_OPTIONS_INTRO,
  SELECT_ALL_LABEL, checksSummary, CHECKS_BLOCKED, CHECKS_STORAGE_NOTE
} from '../export/strings.js';

export const CHECKS_STORAGE_KEY = 'iccc-checks';

/** The browser's localStorage, or null when it is blocked (private mode, policy). */
function defaultStorage() {
  try { return window.localStorage; } catch { return null; }
}

/** Remembered selection, or all six when nothing usable is stored. */
export function loadChecks(storage = defaultStorage()) {
  try {
    const parsed = JSON.parse(storage?.getItem(CHECKS_STORAGE_KEY) ?? 'null');
    const ids = normaliseChecks(parsed);
    return ids.length ? ids : [...CHECK_IDS];
  } catch {
    return [...CHECK_IDS];
  }
}

/** Remembers a selection. All six on (the default) or none on clears the key instead. */
export function saveChecks(ids, storage = defaultStorage()) {
  try {
    const n = normaliseChecks(ids).length;
    if (n === CHECK_IDS.length || n === 0) storage?.removeItem(CHECKS_STORAGE_KEY);
    else storage?.setItem(CHECKS_STORAGE_KEY, JSON.stringify(normaliseChecks(ids)));
  } catch { /* blocked storage: the choice still works for this visit */ }
}

/**
 * Builds the control inside `mount` and returns its handle.
 * `status` and `alert` are the always-visible live lines under the disclosure.
 *
 * @param {HTMLElement} mount
 * @returns {{ get: () => string[], blocked: () => void }}
 */
export function initCheckOptions(mount) {
  let selected = loadChecks();

  const details = document.createElement('details');
  details.className = 'advanced-details';
  const summary = document.createElement('summary');
  summary.textContent = ADV_OPTIONS_SUMMARY;

  const body = document.createElement('div');
  body.className = 'advanced-body';
  const intro = document.createElement('p');
  intro.textContent = ADV_OPTIONS_INTRO;

  const fieldset = document.createElement('fieldset');
  fieldset.className = 'check-options';
  const legend = document.createElement('legend');
  legend.textContent = ADV_OPTIONS_LEGEND;
  fieldset.append(legend);

  const boxes = new Map();
  for (const o of CHECK_OPTIONS) {
    const row   = document.createElement('div');
    row.className = 'check-option';
    const label = document.createElement('label');
    const box   = document.createElement('input');
    box.type = 'checkbox';
    box.id   = `check-opt-${o.id}`;
    box.setAttribute('aria-describedby', `${box.id}-hint`);
    const name = document.createElement('span');
    name.textContent = o.label;
    label.append(box, name);
    const hint = document.createElement('p');
    hint.id = `${box.id}-hint`;
    hint.className = 'check-hint';
    hint.textContent = o.hint;
    row.append(label, hint);
    fieldset.append(row);
    boxes.set(o.id, box);
    box.addEventListener('change', () => {
      selected = CHECK_IDS.filter((id) => boxes.get(id).checked);
      saveChecks(selected);
      refresh();
    });
  }

  const selectAll = document.createElement('button');
  selectAll.type = 'button';
  selectAll.className = 'button';
  selectAll.textContent = SELECT_ALL_LABEL;
  selectAll.addEventListener('click', () => {
    selected = [...CHECK_IDS];
    saveChecks(selected); // all six on clears the stored value
    refresh();
  });

  const note = document.createElement('p');
  note.className = 'checks-note';
  note.textContent = CHECKS_STORAGE_NOTE;

  body.append(intro, fieldset, selectAll, note);
  details.append(summary, body);

  const status = document.createElement('p');
  status.className = 'checks-status';
  status.setAttribute('role', 'status'); // polite live region
  const alert = document.createElement('p');
  alert.className = 'checks-alert';
  alert.setAttribute('role', 'alert');

  mount.append(details, status, alert);

  function refresh() {
    for (const [id, box] of boxes) box.checked = selected.includes(id);
    status.textContent = checksSummary(selected.length);
    if (selected.length) alert.textContent = '';
  }
  refresh();

  return {
    get: () => [...selected],
    /** Called when analysis is refused because no check is on. */
    blocked() {
      details.open = true;
      alert.textContent = CHECKS_BLOCKED;
      boxes.get(CHECK_IDS[0]).focus();
    }
  };
}
