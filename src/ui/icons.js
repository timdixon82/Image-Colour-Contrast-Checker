/**
 * Small line icons and the round icon-only button that shows one.
 *
 * @module ui/icons
 */

const PATHS = {
  info:  'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v6M12 7.5v.01',
  down:  'M6 9l6 6 6-6',
  cross: 'M6 6l12 12M18 6L6 18'
};

/** A round button, 44 pixels square. `name` is read, not shown. */
export function iconButton(icon, name, className = '') {
  const button = document.createElement('button');
  button.type      = 'button';
  button.className = `icon-button ${className}`.trim();
  const ns  = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', PATHS[icon]);
  svg.append(path);
  const text = document.createElement('span');
  text.className   = 'sr-only';
  text.textContent = name;
  button.append(svg, text);
  return button;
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
