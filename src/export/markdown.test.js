import { describe, it, expect } from 'vitest';
import { buildMarkdown } from './markdown.js';

const entry = (hasText) => ({
  filename: 'shot.png',
  screenshotScale: 2,
  report: { hasText, colourPairs: [], verdict: hasText ? 'PASS' : 'NO_TEXT', flag: false, detail: '' }
});

describe('Markdown report', () => {
  it('states the screenshot scale used for an image with text', () => {
    expect(buildMarkdown([entry(true)], 'now'))
      .toContain('Screenshot scale used: 2x. Text size is judged as image pixels divided by 2.');
  });

  it('says nothing about scale when there is no text to size', () => {
    expect(buildMarkdown([entry(false)], 'now')).not.toContain('Screenshot scale used');
  });
});
