// Step 2: which of the six checks to run: one line saying how many are on, and
// the six choices behind a "Choose checks" button.
// Choices are kept in localStorage under one small key that holds only the
// selection, never images. Blocked or corrupt storage falls back to all on.

import { CHECK_IDS, normaliseChecks } from '../core/analyse.js';
import {
  CHECK_OPTIONS, CHECKS_LEGEND, CHOOSE_CHECKS_LABEL, checksSummary, CHECKS_BLOCKED
} from '../export/strings.js';
import { disclosure } from './icons.js';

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
 * The count line and the alert under the card are always visible.
 *
 * @param {HTMLElement} mount
 * @param {() => void} [onChange]  called after the selection changes
 * @returns {{ get: () => string[], blocked: () => void }}
 */
export function initCheckOptions(mount, onChange = () => {}) {
  let selected = loadChecks();

  const card = document.createElement('div');
  card.className = 'card';
  const head = document.createElement('div');
  head.className = 'row spread';
  const status = document.createElement('div');
  status.setAttribute('role', 'status'); // polite live region
  const count = document.createElement('h3');
  status.append(count);
  const choose = document.createElement('button');
  choose.type = 'button';
  choose.className = 'button';
  choose.textContent = CHOOSE_CHECKS_LABEL;
  head.append(status, choose);

  const fieldset = document.createElement('fieldset');
  fieldset.id = 'check-options';
  fieldset.className = 'check-options';
  const legend = document.createElement('legend');
  legend.textContent = CHECKS_LEGEND;
  fieldset.append(legend);
  choose.setAttribute('aria-controls', fieldset.id);
  disclosure(choose, fieldset);

  const boxes = new Map();
  for (const o of CHECK_OPTIONS) {
    const label = document.createElement('label');
    const box   = document.createElement('input');
    box.type = 'checkbox';
    box.id   = `check-opt-${o.id}`;
    const name = document.createElement('strong');
    name.id = `${box.id}-name`;
    name.textContent = o.label;
    const hint = document.createElement('span');
    hint.id = `${box.id}-hint`;
    hint.className = 'muted';
    hint.textContent = o.hint;
    box.setAttribute('aria-labelledby', name.id);
    box.setAttribute('aria-describedby', hint.id);
    label.append(box, name, hint);
    fieldset.append(label);
    boxes.set(o.id, box);
    box.addEventListener('change', () => {
      selected = CHECK_IDS.filter((id) => boxes.get(id).checked);
      saveChecks(selected);
      refresh();
      onChange();
    });
  }
  card.append(head, fieldset);

  const alert = document.createElement('p');
  alert.className = 'checks-alert';
  alert.setAttribute('role', 'alert');

  mount.append(card, alert);

  function refresh() {
    for (const [id, box] of boxes) box.checked = selected.includes(id);
    count.textContent = checksSummary(selected.length);
    if (selected.length) alert.textContent = '';
  }
  refresh();

  return {
    get: () => [...selected],
    /** Called when analysis is refused because no check is on. */
    blocked() {
      alert.textContent = CHECKS_BLOCKED;
      if (fieldset.hidden) choose.click();
      boxes.get(CHECK_IDS[0]).focus();
    }
  };
}
