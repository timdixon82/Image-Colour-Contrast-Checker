/**
 * Reports match the screen: title, section order, columns, words, and the
 * images that could not be checked.
 */

import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const pdfText = [];
vi.mock('../lib/pdf-ua/index.js', async (orig) => {
  const m = await orig();
  return {
    ...m,
    createDocument: (...args) => {
      const doc = m.createDocument(...args);
      const text = doc.text.bind(doc);
      doc.text = (t, ...rest) => { if (typeof t === 'string') pdfText.push(t); return text(t, ...rest); };
      return doc;
    }
  };
});

import { analyseImage, setPairSize } from '../core/analyse.js';
import { buildMarkdown } from './markdown.js';
import { buildPdf } from './pdf.js';
import { LOGO_RECTS } from './logo.js';

function report(checks) {
  const width = 120, height = 60;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const left of [20, 40, 60]) {
    for (let y = 20; y < 34; y++) for (let x = left; x < left + 8; x++) data.set([136, 136, 136], (y * width + x) * 4);
  }
  return analyseImage({ width, height, data }, [{ text: '<bb>|', score: 1, bbox: { x: 16, y: 18, w: 56, h: 18 } }], 1, checks);
}
const entry = () => ({ filename: 'shot.png', screenshotScale: 1, pairAssets: [], report: report() });
const failed = [{ filename: 'broken|<x>.png', error: 'could not be read' }];
const inOrder = (text, parts) => {
  let at = -1;
  for (const part of parts) {
    const next = text.indexOf(part, at + 1);
    expect(next, part).toBeGreaterThan(at);
    at = next;
  }
};

const ORDER = [
  'Image Colour Contrast Audit', 'All checks have been included', 'generated automatically',
  '1 image could not be checked', 'Summary', 'Results for each image', 'shot.png',
  'Image scale used: 1x', 'Colour combinations', 'on #FFFFFF, large text',
  'Manual override (detected: small)', 'Depends on your text size', 'Check elsewhere',
  'WebAIM', 'VADchecker', 'What the checks mean'
];

describe('reports match the screen', () => {
  const e = entry();
  setPairSize(e.report, e.report.colourPairs[0], 'large', 1);

  it('Markdown: section order, columns and headings', () => {
    const md = buildMarkdown([e], 'now', failed);
    inOrder(md.slice(md.indexOf('## Image')), ORDER);
    expect(md).toContain('| Colours | Text and size | WCAG AA | WCAG AAA | Advanced checks |');
    expect(md).toContain('##### Text #888888 on #FFFFFF, large text');
    expect(md).toContain('aria-label="WebAIM Contrast Checker, text #888888 on #FFFFFF">WebAIM</a>');
    expect(md).not.toMatch(/\[REVIEW\]|<details/);
  });

  it('Markdown: one picture of both colours, text above background, beside their values', () => {
    const md = buildMarkdown([e], 'now');
    const picture = md.match(/<img src="data:image\/svg\+xml,([^"]*)" alt="" width="14" height="36" align="left">Text #888888<br>Background #FFFFFF/);
    const svg = decodeURIComponent(picture[1]);
    expect(svg.indexOf('fill="#888888"')).toBeLessThan(svg.indexOf('fill="#FFFFFF"'));
    // One outline round the pair, none between the colours.
    expect(svg.match(/stroke=/g)).toHaveLength(1);
  });

  it('Markdown: untrusted file names and image words cannot add HTML or table cells', () => {
    const md = buildMarkdown([e], 'now', failed);
    expect(md).toContain('broken&#124;&lt;x&gt;.png: could not be read');
    expect(md).toContain('"&lt;bb&gt;&#124;"');
  });

  it('PDF: same section order and words', async () => {
    pdfText.length = 0;
    await buildPdf([e], 'now', failed);
    const text = pdfText.join('\n');
    // The failed list is drawn by doc.list, which the spy sees as item text.
    inOrder(text.slice(text.indexOf('Image Colour Contrast Audit')), ORDER);
  });

  it('says Harsh, not Review, where the screen does', () => {
    const harsh = entry();
    harsh.report.colourPairs[0].vestibular = { maxSat: 90, status: 'HARSH', message: 'bright' };
    expect(buildMarkdown([harsh], 'now')).toContain('| **Harsh** | bright |');
  });

  it('the report logo has the favicon shapes', () => {
    const svg = readFileSync(new URL('../../public/favicon.svg', import.meta.url), 'utf8');
    for (const r of LOGO_RECTS) expect(svg).toContain(`fill="${r.fill}"`);
    expect(svg.match(/<rect /g)).toHaveLength(LOGO_RECTS.length);
  });
});
