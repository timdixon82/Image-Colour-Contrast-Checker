import { describe, it, expect } from 'vitest';
import { buildMarkdown } from './markdown.js';

const entry = (hasText) => ({
  filename: 'shot.png',
  screenshotScale: 2,
  report: { hasText, colourPairs: [], verdict: hasText ? 'PASS' : 'NO_TEXT', flag: false, detail: '' }
});

describe('Markdown report', () => {
  it('states the image scale used for an image with text', () => {
    expect(buildMarkdown([entry(true)], 'now'))
      .toContain('Image scale used: 2x');
  });

  it('says what a pass leaves out, under the scope sentence', () => {
    expect(buildMarkdown([entry(true)], 'now'))
      .toMatch(/All checks have been included: .*\*\*\n\nA pass covers only the text that was found\. Very faint or small text may be missed\.\n/);
  });

  it('says nothing about scale when there is no text to size', () => {
    expect(buildMarkdown([entry(false)], 'now')).not.toContain('Image scale used');
  });
});

describe('Markdown report text size line', () => {
  const pairEntry = (sizeChoice) => ({
    filename: 'shot.png', screenshotScale: 1, pairAssets: [],
    report: {
      hasText: true, verdict: 'PASS', flag: false, detail: '',
      colourPairs: [{
        fgHex: '#888888', bgHex: '#FFFFFF', contrast: 3.54, pass: true, passAaa: false,
        required: 3, requiredAaa: 4.5, examples: ['III'], bboxes: [], overall: 'WARN',
        detectedLarge: false, sizeChoice, sizeFlipAa: sizeChoice === 'large', sizeFlipAaa: false,
        cvd: { deuteranopia: { contrast: 3.5 }, protanopia: { contrast: 3.5 }, tritanopia: { contrast: 3.5 } },
        apca: { lc: 50, status: 'PASS', message: '' }, vestibular: { maxSat: 0, status: 'SAFE', message: '' },
        cognitive: { status: 'PASS', message: '' }, cvdRisk: false
      }]
    }
  });

  it('shows the size choice alone when no override was made', () => {
    expect(buildMarkdown([pairEntry('detected')], 'now'))
      .toContain('Small: under 24 px');
  });

  it('says the size was set by the user and labels the dependent pass', () => {
    const md = buildMarkdown([pairEntry('large')], 'now');
    expect(md).toContain('Large: 24 px or more. Manual override (detected: small)');
    expect(md).toContain('depends on the text size you set');
  });
});
