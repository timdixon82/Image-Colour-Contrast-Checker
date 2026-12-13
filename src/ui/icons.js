/**
 * Small line icons and the buttons that show one.
 *
 * @module ui/icons
 */

const PATHS = {
  info:  'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v6M12 7.5v.01',
  down:  'M6 9l6 6 6-6',
  cross: 'M6 6l12 12M18 6L6 18',
  warning: 'M12 3L2 21h20zM12 10v5M12 18v.01'
};

function lineIcon(icon) {
  const ns  = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', PATHS[icon]);
  svg.append(path);
  return svg;
}

function namedButton(className, name, ...shown) {
  const button = document.createElement('button');
  button.type      = 'button';
  button.className = className;
  const text = document.createElement('span');
  text.className   = 'sr-only';
  text.textContent = name;
  button.append(...shown, text);
  return button;
}

/** An icon that says something on its own: `name` is its text alternative. */
export function namedIcon(icon, name) {
  const svg = lineIcon(icon);
  svg.setAttribute('aria-hidden', 'false');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', name);
  return svg;
}

/** A round button, 44 pixels square. `name` is read, not shown. */
export function iconButton(icon, name, className = '') {
  return namedButton(`icon-button ${className}`.trim(), name, lineIcon(icon));
}

/** Makes `button` open and close `panel` in place. Focus stays on the button. */
export function disclosure(button, panel) {
  const show = (open) => {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  };
  show(false);
  button.addEventListener('click', () => show(panel.hidden));
}

/**
 * A picture that is itself a button: it opens the whole picture in the page.
 *
 * @param {Object} opts
 * @param {Node} opts.shown      what the closed button shows; its images need no alt
 * @param {string} opts.name     the button's name
 * @param {string} opts.alt      alt text of the whole picture
 * @param {() => string|string[]} opts.full  its source, or the slices of it in
 *   order, drawn only when first opened; the first one carries the alt text
 * @param {string} opts.id       id of the panel
 * @returns {[HTMLButtonElement, HTMLDivElement]}  the button and its panel
 */
export function pictureButton({ shown, name, alt, full, id }) {
  const cue = lineIcon('down');
  cue.setAttribute('class', 'picture-cue');
  const button = namedButton('picture-button', name, shown, cue);
  const panel = document.createElement('div');
  panel.className = 'whole-picture';
  panel.id = id;
  button.setAttribute('aria-controls', id);
  disclosure(button, panel);
  let drawn = false;
  button.addEventListener('click', () => {
    if (drawn) return;
    drawn = true;
    [full()].flat().forEach((src, i) => {
      const img = document.createElement('img');
      img.src = src;
      img.alt = i ? '' : alt;
      panel.append(img);
    });
  });
  return [button, panel];
}
