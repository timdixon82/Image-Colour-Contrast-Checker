/**
 * Step 2: the image scale selectors, one per image, and "Set all to".
 * The single selector is also used on each result card.
 *
 * @module ui/settings
 */

import { makeThumb, sourceDataUrl } from '../render/canvas.js';
import { isFromFile } from '../core/screenshot-scale.js';
import {
  DENSITY_LABEL, DENSITY_OPTIONS, DENSITY_SET_ALL_LABEL, DENSITY_SET_ALL_PROMPT,
  densityLabelSuffix, failedImage, showPicture, wholePictureAlt, REMOVE_LABEL, removeSuffix, densityNow, SCALE_FROM_FILE,
  SCALE_GUESSED, SCALE_SET, DENSITY_CHANGE_LABEL, densityChangeSuffix
} from '../export/strings.js';
import { iconButton, pictureButton } from './icons.js';

function hidden(text) {
  const span = document.createElement('span');
  span.className   = 'sr-only';
  span.textContent = text;
  return span;
}

function scaleSelect() {
  const select = document.createElement('select');
  select.className = 'theme-select scale-select';
  return select;
}

/** Where the scale now set came from. A stated 1 stays a guess: it also means "nothing said". */
export const scaleSource = (entry) => {
  if (entry.scaleSet) return SCALE_SET;
  return isFromFile(entry) ? SCALE_FROM_FILE : SCALE_GUESSED;
};

/**
 * The control for one image's scale: the scale and where it came from, with a
 * button that swaps in the dropdown. The file name is spoken but not shown: it
 * is already on screen beside it.
 */
export function densityControl(entry, helpId, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'scale-control';

  const text = document.createElement('span');
  text.append(DENSITY_LABEL, hidden(densityLabelSuffix(entry.filename)),
    `: ${densityNow(entry.screenshotScale, scaleSource(entry))}`);
  const change = document.createElement('button');
  change.type        = 'button';
  change.className   = 'link-button scale-change';
  change.textContent = DENSITY_CHANGE_LABEL;
  change.append(hidden(densityChangeSuffix(entry.filename)));
  change.addEventListener('click', () => {
    const select = scaleSelect();
    select.id = `scale-${entry.id}`;
    const label = document.createElement('label');
    label.htmlFor = select.id;
    label.append(DENSITY_LABEL, hidden(densityLabelSuffix(entry.filename)));
    if (helpId) select.setAttribute('aria-describedby', helpId);
    for (const o of DENSITY_OPTIONS) select.add(new Option(o.label, String(o.value)));
    select.value = String(entry.screenshotScale);
    // The select stays after a choice, so arrowing through it never moves focus.
    select.addEventListener('change', () => {
      entry.scaleSet = true;
      onChange(Number(select.value));
    });
    wrap.replaceChildren(label, select);
    select.focus();
  });
  wrap.append(text, change);
  return wrap;
}

/** The button that takes one chosen file out before it is checked. */
export function removeButton(entry, entries, onRemove) {
  const twin = entries.filter((e) => e.filename === entry.filename).length > 1;
  const button = iconButton('cross',
    `${REMOVE_LABEL}${removeSuffix(entry.filename, twin ? entries.indexOf(entry) + 1 : 0)}`, 'remove-file');
  button.addEventListener('click', () => onRemove(entry));
  return button;
}

/**
 * @param {HTMLElement} listEl
 * @param {HTMLElement} setAllEl  holds "Set all to", beside the step's heading
 * @param {Object[]} entries  each with `sourceCanvas`, or `error` when unreadable
 * @param {string} helpId
 * @param {(scale: number) => void} onSetAll  called after "Set all to" is applied
 * @param {(entry: Object) => void} onRemove
 * @param {() => void} onDensity  called after one image's density changes
 */
export function renderSettings(listEl, setAllEl, entries, helpId, onSetAll, onRemove, onDensity) {
  listEl.replaceChildren();
  setAllEl.replaceChildren();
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
    const label = document.createElement('label');
    label.htmlFor     = 'density-all';
    label.textContent = DENSITY_SET_ALL_LABEL;
    setAll = scaleSelect();
    setAll.id = 'density-all';
    setAll.setAttribute('aria-describedby', helpId);
    setAll.add(new Option(DENSITY_SET_ALL_PROMPT, ''));
    for (const o of DENSITY_OPTIONS) setAll.add(new Option(`${o.value}x`, String(o.value)));
    setAll.addEventListener('change', () => {
      const scale = Number(setAll.value);
      if (!scale) return;
      for (const e of readable) {
        e.screenshotScale = scale;
        e.scaleSet = true;
        control(e); // redrawn: it now says "set by you"
      }
      onSetAll(scale);
    });
    setAllEl.append(label, setAll);
  }

  for (const entry of entries) {
    const item = document.createElement('div');
    item.className = 'card image-item';
    if (!entry.sourceCanvas) {
      const error = document.createElement('p');
      error.className   = 'image-item-failed';
      error.textContent = failedImage(entry.filename, entry.error);
      item.append(error, removeButton(entry, entries, onRemove));
    } else {
      // Drawn at more than the size shown, to stay sharp on a high density screen.
      const thumb = document.createElement('img');
      thumb.className = 'thumb';
      thumb.src = makeThumb(entry.sourceCanvas, 480).dataUrl;
      thumb.alt = '';
      const [open, whole] = pictureButton({
        shown: thumb,
        name: showPicture(entry.filename),
        alt: wholePictureAlt(entry.filename),
        full: () => sourceDataUrl(entry.sourceCanvas),
        id: `whole-set-${entry.id}`
      });
      const body = document.createElement('div');
      const name = document.createElement('h4');
      name.textContent = entry.filename;
      body.append(name, control(entry));
      item.append(open, body, removeButton(entry, entries, onRemove), whole);
    }
    listEl.append(item);
  }
}
