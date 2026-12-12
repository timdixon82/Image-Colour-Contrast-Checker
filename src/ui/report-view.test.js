/**
 * The About button sits under the check name in the first column, so focusing it
 * never scrolls the check table sideways.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { checkRows } from './report-view.js';

/** Just enough of an element to see what goes in which cell. */
function el(tag) {
  const node = {
    tag, hidden: false, textContent: '', children: [], attrs: {},
    append(...kids) { node.children.push(...kids); },
    setAttribute(name, value) { node.attrs[name] = value; },
    addEventListener(type, fn) { node[`on${type}`] = fn; }
  };
  return node;
}

afterEach(() => vi.unstubAllGlobals());

describe('check table row', () => {
  it('holds the About button under the check name, and opens a full-width row', () => {
    vi.stubGlobal('document', { createElement: el, getElementById: () => null });
    const check = { id: 'apca', label: 'APCA', value: 'Lc 90', status: 'pass', detail: 'Fine' };
    const [tr, row] = checkRows(check, 'about-1', 4, []);

    expect(tr.children).toHaveLength(4);
    const [nameCell] = tr.children;
    const [name, about] = nameCell.children;
    expect(name.textContent).toBe('APCA');
    expect(nameCell.attrs['aria-labelledby']).toBe(name.id);
    expect(about.tag).toBe('button');
    expect(about.attrs['aria-controls']).toBe(row.id);
    expect(row.children[0].colSpan).toBe(4);
    expect(row.hidden).toBe(true);
    about.onclick();
    expect(row.hidden).toBe(false);
  });
});
