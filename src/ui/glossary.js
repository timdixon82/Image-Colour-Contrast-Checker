/**
 * "What checks can be performed?": the section above the step buttons, opened
 * in place. The text lives in index.html.
 *
 * @module ui/glossary
 */

/**
 * The button opens and closes the section and keeps focus. A link ending
 * #check-info-<id> (from a report) opens that entry and moves focus to it.
 *
 * @param {HTMLElement} toggle
 * @param {HTMLElement} section
 */
export function initGlossary(toggle, section) {
  const setOpen = (open) => {
    section.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => setOpen(section.hidden));

  const fromHash = () => {
    const id = location.hash.slice(1);
    if (id !== section.id && !id.startsWith('check-info-')) return;
    const target = document.getElementById(id);
    if (!target) return;
    setOpen(true);
    if (target.tagName === 'DETAILS') target.open = true;
    target.scrollIntoView({ block: 'start' });
    target.querySelector(':scope > summary')?.focus({ preventScroll: true });
  };
  window.addEventListener('hashchange', fromHash);
  // On a fresh load the browser resets focus when it jumps to the address's
  // fragment, so wait until after that.
  if (document.readyState === 'complete') fromHash();
  else window.addEventListener('load', () => setTimeout(fromHash));
}
