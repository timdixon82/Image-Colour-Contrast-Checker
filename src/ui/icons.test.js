import { describe, it, expect, vi, afterEach } from 'vitest';
import { pictureButton } from './icons.js';

/** Just enough of an element to click. */
function el(tag) {
  const listeners = [];
  const node = {
    tag, hidden: false, children: [], attrs: {},
    append(...kids) { node.children.push(...kids); },
    setAttribute(name, value) { node.attrs[name] = value; },
    addEventListener(_, fn) { listeners.push(fn); },
    click() { listeners.forEach((fn) => fn()); }
  };
  return node;
}

describe('a picture button', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('opens and closes the whole picture, drawing it once', () => {
    vi.stubGlobal('document', { createElement: el, createElementNS: (_, tag) => el(tag) });
    const full = vi.fn(() => 'data:whole');
    const [button, panel] = pictureButton({ shown: el('img'), name: 'Show the whole line: Hi', alt: 'The whole line: Hi', full, id: 'whole-1' });

    expect(button.type).toBe('button');
    expect(button.attrs).toMatchObject({ 'aria-expanded': 'false', 'aria-controls': 'whole-1' });
    expect(panel.hidden).toBe(true);
    expect(full).not.toHaveBeenCalled();

    button.click();
    expect(panel.hidden).toBe(false);
    expect(button.attrs['aria-expanded']).toBe('true');
    expect(panel.children[0]).toMatchObject({ src: 'data:whole', alt: 'The whole line: Hi' });

    button.click();
    button.click();
    expect(panel.hidden).toBe(false);
    expect(panel.children).toHaveLength(1);
    expect(full).toHaveBeenCalledTimes(1);
  });
});
