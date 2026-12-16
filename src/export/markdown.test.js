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
      .toContain('Image scale: 2x');
  });

  it('says what a pass leaves out, under the scope sentence', () => {
    expect(buildMarkdown([entry(true)], 'now'))
      .toMatch(/All checks have been included: .*cite them\.\n\nSingle characters and very pale text may not be found at all, especially at 16 px and under, so a pass covers only the text that was found\. Check such text by hand\.\n/);
  });

  it('says nothing about scale when there is no text to size', () => {
    expect(buildMarkdown([entry(false)], 'now')).not.toContain('Image scale:');
  });
});

describe('Markdown report with untrusted text', () => {
  const hostile = '![x](https://example.invalid/p.png) `c` \\[y]';
  const md = buildMarkdown(
    [{ ...entry(false), filename: hostile }], 'now', [{ filename: hostile, error: hostile }]
  );

  it('leaves no link, picture or code syntax from a file name or message', () => {
    expect(md).not.toContain('](https://example.invalid');
    expect(md).not.toContain('`');
    expect(md).toContain('### !&#91;x&#93;&#40;https://example.invalid/p.png&#41; &#96;c&#96; &#92;&#91;y&#93;');
  });

  it('escapes picture alt text once', () => {
    const withPreview = buildMarkdown([{ ...entry(false), filename: '[a].png', previewDataUrl: 'data:p' }], 'now');
    expect(withPreview).toContain('![Preview of &#91;a&#93;.png](data:p)');
  });
});

describe('Markdown report pictures of text', () => {
  const pair = {
    fgHex: '#888888', bgHex: '#FFFFFF', contrast: 3.54, pass: false, passAaa: false,
    required: 4.5, requiredAaa: 7, examples: ['[a]'], bboxes: [], overall: 'FAIL',
    cvd: { deuteranopia: { contrast: 3.5 }, protanopia: { contrast: 3.5 }, tritanopia: { contrast: 3.5 } },
    apca: { lc: 50, status: 'PASS', message: '' }, vestibular: { maxSat: 0, status: 'SAFE', message: '' },
    cognitive: { status: 'PASS', message: '' }, cvdRisk: false
  };
  const md = buildMarkdown([{
    filename: 'shot.png', screenshotScale: 1,
    pairAssets: [{ pair, cropDataUrl: 'data:start', lineSlices: ['data:line', 'data:rest'], cut: true }],
    uncheckedAssets: ['data:area'],
    report: {
      hasText: true, verdict: 'FAIL', flag: true, detail: '', colourPairs: [pair],
      unchecked: [{ text: '', place: 'top right', bbox: {} }]
    }
  }], 'now');

  it('puts each pair in one block: line picture, its row with headings, then its checks', () => {
    expect(md).toContain('##### &#91;a&#93;. Text #888888 on #FFFFFF, small text\n\n![The whole line: &#91;a&#93;](data:line)\n\n![](data:rest)\n\n| Text | Text size | Colours | AA | AAA | Advanced |');
    expect(md.indexOf('| Check | Value |')).toBeGreaterThan(md.indexOf('| Text | Text size |'));
    expect(md).not.toContain('data:start');
  });

  it('shows each unchecked area in its row', () => {
    expect(md).toContain('| Picture | Area | Colours |');
    expect(md).toContain('| ![The whole area near the top right that could not be checked](data:area) | Area 1:');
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
      .toContain('| Under 24 px |');
  });

  it('says the size was set by the user and labels the dependent pass', () => {
    const md = buildMarkdown([pairEntry('large')], 'now');
    expect(md).toContain('24 px or more<br>Manual override. A pass here relies on it.');
    expect(md).toContain('depends on the text size you set');
  });
});
