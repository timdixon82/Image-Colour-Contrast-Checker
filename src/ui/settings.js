/**
 * Step 2: the pixel density selectors, one per image, and "Set all to".
 * The single selector is also used on each result card.
 *
 * @module ui/settings
 */

import { makeThumb } from '../render/canvas.js';
import {
  DENSITY_LABEL, DENSITY_OPTIONS, DENSITY_GUESS_SUFFIX, DENSITY_SET_ALL_LABEL,
  DENSITY_SET_ALL_PROMPT, densityLabelSuffix, failedItem, REMOVE_LABEL, removeSuffix
} from '../export/strings.js';

/** A native select with its visible label. */
function labelledSelect(id, text) {
  const label = document.createElement('label');
  label.htmlFor     = id;
  label.textContent = text;
  const select = document.createElement('select');
  select.id        = id;
  select.className = 'theme-select scale-select';
  return { label, select };
}

/**
 * The selector for one image's pixel density. The file name is spoken but not
 * shown: it is already on screen above.
 */
export function densityControl(entry, helpId, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'scale-control';

  const { label, select } = labelledSelect(`${helpId}-${entry.id}`, DENSITY_LABEL);
  const name = document.createElement('span');
  name.className   = 'sr-only';
  name.textContent = densityLabelSuffix(entry.filename);
  label.append(name);

  select.setAttribute('aria-describedby', helpId);
  for (const o of DENSITY_OPTIONS) {
    const guess = o.value === entry.guessedScale ? DENSITY_GUESS_SUFFIX : '';
    select.add(new Option(o.label + guess, String(o.value)));
  }
  select.value = String(entry.screenshotScale);
  select.addEventListener('change', () => onChange(Number(select.value)));

  wrap.append(label, select);
  return wrap;
}

/** The button that takes one chosen file out before it is checked. */
export function removeButton(entry, entries, onRemove) {
  const button = document.createElement('button');
  button.type        = 'button';
  button.className   = 'button remove-file';
  button.textContent = REMOVE_LABEL;
  const name = document.createElement('span');
  name.className   = 'sr-only';
  const twin = entries.filter((e) => e.filename === entry.filename).length > 1;
  name.textContent = removeSuffix(entry.filename, twin ? entries.indexOf(entry) + 1 : 0);
  button.append(name);
  button.addEventListener('click', () => onRemove(entry));
  return button;
}

/**
 * @param {HTMLElement} listEl
 * @param {Object[]} entries  each with `sourceCanvas`, or `error` when unreadable
 * @param {string} helpId
 * @param {(scale: number) => void} onSetAll  called after "Set all to" is applied
 * @param {(entry: Object) => void} onRemove
 * @param {() => void} onDensity  called after one image's density changes
 */
export function renderSettings(listEl, entries, helpId, onSetAll, onRemove, onDensity) {
  listEl.replaceChildren();
  const readable = entries.filter((e) => e.sourceCanvas);

  if (readable.length > 1) {
    const wrap = document.createElement('div');
    wrap.className = 'scale-control';
    const { label, select } = labelledSelect('density-all', DENSITY_SET_ALL_LABEL);
    select.setAttribute('aria-describedby', helpId);
    select.add(new Option(DENSITY_SET_ALL_PROMPT, ''));
    for (const o of DENSITY_OPTIONS) select.add(new Option(o.label, String(o.value)));
    select.addEventListener('change', () => {
      const scale = Number(select.value);
      if (!scale) return;
      for (const e of readable) {
        e.screenshotScale = scale;
        document.getElementById(`${helpId}-${e.id}`).value = String(scale);
      }
      onSetAll(scale);
    });
    wrap.append(label, select);
    listEl.append(wrap);
  }

  for (const entry of entries) {
    const item = document.createElement('div');
    item.className = 'density-item';
    if (!entry.sourceCanvas) {
      item.classList.add('density-item-failed');
      item.textContent = failedItem(entry.filename, entry.error);
    } else {
      // Decorative: the file name beside it says which image this is.
      const thumb = makeThumb(entry.sourceCanvas, 96).canvas;
      thumb.setAttribute('aria-hidden', 'true');
      thumb.className = 'density-thumb';
      const body = document.createElement('div');
      const name = document.createElement('p');
      name.className   = 'density-name';
      name.textContent = entry.filename;
      body.append(name, densityControl(entry, helpId, (scale) => {
        entry.screenshotScale = scale;
        onDensity();
      }));
      item.append(thumb, body);
    }
    item.append(removeButton(entry, entries, onRemove));
    listEl.append(item);
  }
}
