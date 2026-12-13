import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { whileBusy } from './busy-button.js';

function fakeButton() {
  const attributes = new Map();
  return {
    textContent: 'Download', offsetWidth: 200, offsetHeight: 44, style: {}, attributes,
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: (name) => attributes.delete(name)
  };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('a busy button', () => {
  it('holds its label and size for a fast task, then returns', async () => {
    const button = fakeButton();
    let done = false;
    const run = whileBusy(button, 'Preparing', async () => {}).then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(999);
    expect(done).toBe(false);
    expect(button.textContent).toBe('Preparing');
    expect(button.style.minWidth).toBe('200px');
    expect(button.attributes.get('aria-disabled')).toBe('true');
    await vi.advanceTimersByTimeAsync(1);
    await run;
    expect(button.textContent).toBe('Download');
    expect(button.style.minWidth).toBe('');
    expect(button.attributes.size).toBe(0);
  });

  it('returns at once when the task fails', async () => {
    const button = fakeButton();
    const run = whileBusy(button, 'Preparing', async () => { throw new Error('no'); });
    const failed = expect(run).rejects.toThrow('no');
    await vi.advanceTimersByTimeAsync(50);
    await failed;
    expect(button.textContent).toBe('Download');
    expect(button.attributes.size).toBe(0);
  });
});
