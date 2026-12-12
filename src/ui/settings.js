/**
 * Step 2: the image scale selectors, one per image, and "Set all to".
 * The single selector is also used on each result card.
 *
 * @module ui/settings
 */

import { makeThumb } from '../render/canvas.js';
import { isFromFile } from '../core/screenshot-scale.js';
import {
  DENSITY_LABEL, DENSITY_OPTIONS, densitySource, DENSITY_SET_ALL_LABEL,
  DENSITY_SET_ALL_PROMPT, densityLabelSuffix, failedItem, REMOVE_LABEL, removeSuffix,
  densityFromFile, DENSITY_CHANGE_LABEL, densityChangeSuffix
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

function hidden(text) {
  const span = document.createElement('span');
  span.className   = 'sr-only';
  span.textContent = text;
  return span;
}

/**
 * The control for one image's scale. A scale read from the file is shown as
 * text, with a button that swaps in the dropdown. The file name is spoken but
 * not shown: it is already on screen above.
 */
export function densityControl(entry, helpId, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'scale-control';

  const { label, select } = labelledSelect(`${helpId}-${entry.id}`, DENSITY_LABEL);
  label.append(hidden(densityLabelSuffix(entry.filename)));

  const source = document.createElement('p');
  source.id        = `${select.id}-source`;
  source.className = 'scale-source';
  // A stated 1 is also what "the file says nothing" gives, so it stays a guess.
  source.textContent = densitySource(entry.guessedScale,
    entry.guessedScale > 1 && entry.statedScale === entry.guessedScale);
  select.setAttribute('aria-describedby', `${source.id} ${helpId}`);
  for (const o of DENSITY_OPTIONS) select.add(new Option(o.label, String(o.value)));
  select.value = String(entry.screenshotScale);
  select.addEventListener('change', () => onChange(Number(select.value)));

  if (!isFromFile(entry)) {
    wrap.append(label, select, source);
    return wrap;
  }

  const read = document.createElement('div');
  read.className = 'scale-read';
  const text = document.createElement('p');
  text.append(DENSITY_LABEL, hidden(densityLabelSuffix(entry.filename)), `: ${densityFromFile(entry.screenshotScale)}`);
  const change = document.createElement('button');
  change.type        = 'button';
  change.className   = 'button scale-change';
  change.textContent = DENSITY_CHANGE_LABEL;
  change.append(hidden(densityChangeSuffix(entry.filename)));
  change.addEventListener('click', () => {
    wrap.replaceChildren(label, select, source);
    select.focus();
  });
  read.append(text, change);
  wrap.append(read);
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
  const controls = new Map();
  let setAll;
  const control = (entry) => {
    const next = densityControl(entry, helpId, (scale) => {
      entry.screenshotScale = scale;
      // One image now differs, so "Set all to" no longer describes them.
      if (setAll) setAll.value = '';
      onDensity();
    });
    controls.get(entry)?.replaceWith(next);
    controls.set(entry, next);
    return next;
  };

  if (readable.length > 1) {
    const wrap = document.createElement('div');
    wrap.className = 'scale-control';
    const { label, select } = labelledSelect('density-all', DENSITY_SET_ALL_LABEL);
    setAll = select;
    select.setAttribute('aria-describedby', helpId);
    select.add(new Option(DENSITY_SET_ALL_PROMPT, ''));
    for (const o of DENSITY_OPTIONS) select.add(new Option(o.label, String(o.value)));
    select.addEventListener('change', () => {
      const scale = Number(select.value);
      if (!scale) return;
      for (const e of readable) {
        e.screenshotScale = scale;
        control(e); // redrawn: a changed scale is no longer the file's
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
      // Decorative: the file name beside it says which image this is. Drawn at
      // twice the largest size shown, to stay sharp on a high density screen.
      const thumb = makeThumb(entry.sourceCanvas, 480).canvas;
      thumb.setAttribute('aria-hidden', 'true');
      thumb.className = 'density-thumb';
      const body = document.createElement('div');
      const name = document.createElement('p');
      name.className   = 'density-name';
      name.textContent = entry.filename;
      body.append(name, control(entry));
      item.append(thumb, body);
    }
    item.append(removeButton(entry, entries, onRemove));
    listEl.append(item);
  }
}
