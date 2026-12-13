/**
 * A button that says it is working. Its label changes and it cannot be pressed
 * again; it keeps focus and its size.
 *
 * @module ui/busy-button
 */

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @param {HTMLButtonElement} button
 * @param {string} label             shown while the task runs
 * @param {() => Promise<void>} task
 * @param {number} [minMs]           shortest time a success shows the label, so it never flickers
 */
export async function whileBusy(button, label, task, minMs = 1000) {
  const idle = button.textContent;
  button.style.minWidth      = `${button.offsetWidth}px`;
  button.style.minHeight     = `${button.offsetHeight}px`;
  button.style.pointerEvents = 'none';
  button.setAttribute('aria-disabled', 'true');
  button.textContent = label;
  try {
    const shown = wait(minMs);
    // Lets the label be drawn before the task takes the main thread.
    await wait(50);
    await task();
    await shown;
  } finally {
    button.textContent = idle;
    button.removeAttribute('aria-disabled');
    Object.assign(button.style, { minWidth: '', minHeight: '', pointerEvents: '' });
  }
}
