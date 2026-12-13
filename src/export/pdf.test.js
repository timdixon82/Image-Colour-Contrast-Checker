/**
 * PDF export — Vitest integration tests.
 *
 * Generates a full ICCC audit-report PDF from mock AnalysedEntry data
 * and validates it with veraPDF PDF/UA-1. Mock data exercises every
 * code path: branded header, disclaimer, summary table, per-image sections,
 * CVD simulations, contrast results, per-pair blocks (with and without clip
 * images), and the footer.
 *
 * Test data is specified in `.claude/work/013-iccc-pdf-ua/tad-requirements.md`
 * sections 5.2–5.5.
 *
 * veraPDF is an external tool, not an npm dependency — see
 * `src/lib/pdf-ua/verapdf-test-utils.js` for how availability is detected and
 * how the veraPDF-dependent test below is skipped (not failed) when it is
 * absent, such as on CI.
 */

import { describe, it, expect, vi } from 'vitest';
import { deflateSync } from 'node:zlib';

import { buildPdf, PDF_TEXT_PAIRS } from './pdf.js';
import { screenSizeStatus, passScopeNote } from './strings.js';

// PDF text is compressed, so spy on the lines the PDF asks for instead.
vi.mock('./strings.js', async (orig) => {
  const m = await orig();
  return { ...m, screenSizeStatus: vi.fn(m.screenSizeStatus), passScopeNote: vi.fn(m.passScopeNote) };
});
import { hexToRgb, luminance, wcagContrast } from '../core/contrast.js';
import { veraPdfAvailable, verapdfXml } from '../lib/pdf-ua/verapdf-test-utils.js';

/**
 * Create a minimal valid N×N black RGB PNG as a Buffer.
 * Uses Node.js zlib so the compressed data is correct — no hand-crafted bytes.
 */
function makeTestPng(size = 4) {
  // CRC-32 lookup table
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c;
  }
  const crc32 = (buf, start = 0, end = buf.length) => {
    let c = 0xFFFFFFFF;
    for (let i = start; i < end; i++) c = crcTable[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  };
  const chunk = (type, data) => {
    const t = Buffer.from(type, 'ascii');
    const d = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const len = Buffer.alloc(4); len.writeUInt32BE(d.length);
    const crcBuf = Buffer.concat([t, d]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(crcBuf));
    return Buffer.concat([len, t, d, crc]);
  };
  // PNG signature
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  // IHDR: size×size, 8-bit RGB (colour type 2)
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  // IDAT: filter byte (0) + RGB black pixels per scanline
  const scanline = Buffer.alloc(1 + size * 3, 0);
  const rows = Buffer.concat(Array.from({ length: size }, () => scanline));
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

// 4×4 black PNG as data URL — generated via deflateSync (guaranteed valid)
const PNG_1X1 = 'data:image/png;base64,' + makeTestPng(4).toString('base64');

// ── Mock colour pairs ─────────────────────────────────────────────────────

const pairFail = {
  fgHex: '#767676',
  bgHex: '#ffffff',
  contrast: 4.48,
  pass: false,
  required: 4.5,
  passAaa: false,
  requiredAaa: 7,
  examples: ['Button label', 'Link text'],
  bboxes: [],
  cvd: {
    deuteranopia: { fgHex: '#767676', bgHex: '#ffffff', contrast: 4.48, pass: false },
    protanopia:   { fgHex: '#767676', bgHex: '#ffffff', contrast: 4.48, pass: false },
    tritanopia:   { fgHex: '#767676', bgHex: '#ffffff', contrast: 4.48, pass: false },
  },
  cvdRisk: false,
  apca:       { lc: 53.2,  status: 'WARN', message: 'Below the recommended Lc 60 threshold for body text.' },
  vestibular: { fgSat: 0, bgSat: 0, maxSat: 0, status: 'SAFE', message: 'No highly saturated colours detected.' },
  cognitive:  { status: 'PASS', message: 'No cognitive load concerns detected.' },
  overall: 'FAIL',
};

const pairPass = {
  fgHex: '#000000',
  bgHex: '#ffffff',
  contrast: 21.0,
  pass: true,
  required: 4.5,
  passAaa: true,
  requiredAaa: 7,
  examples: [],
  bboxes: [],
  cvd: {
    deuteranopia: { fgHex: '#000000', bgHex: '#ffffff', contrast: 21.0, pass: true },
    protanopia:   { fgHex: '#000000', bgHex: '#ffffff', contrast: 21.0, pass: true },
    tritanopia:   { fgHex: '#000000', bgHex: '#ffffff', contrast: 21.0, pass: true },
  },
  cvdRisk: false,
  apca:       { lc: 106.0, status: 'PASS', message: 'Meets the recommended Lc 60 threshold.' },
  vestibular: { fgSat: 0, bgSat: 0, maxSat: 0, status: 'SAFE', message: 'No highly saturated colours detected.' },
  cognitive:  { status: 'PASS', message: 'No cognitive load concerns detected.' },
  overall: 'PASS',
};

// ── Mock entries ──────────────────────────────────────────────────────────

const entries = [
  {
    id: 'entry-1',
    filename: 'homepage-hero.png',
    screenshotScale: 2,
    report: {
      hasText: true,
      verdict: 'FAIL',
      flag: true,
      detail: '2 colour combinations found — 1 fails WCAG AA.',
      colourPairs: [pairFail, pairPass],
    },
    previewDataUrl: PNG_1X1,
    pairAssets: [
      { pair: pairFail, cropDataUrl: PNG_1X1, cut: true },
      { pair: pairPass, cropDataUrl: null     },
    ],
    cbSimAssets: [
      { key: 'deuteranopia',  label: 'Deuteranopia',  note: 'green-blind',            dataUrl: PNG_1X1 },
      { key: 'protanopia',    label: 'Protanopia',    note: 'red-blind',              dataUrl: PNG_1X1 },
      { key: 'tritanopia',    label: 'Tritanopia',    note: 'blue-blind',             dataUrl: PNG_1X1 },
      { key: 'achromatopsia', label: 'Achromatopsia', note: 'total colour-blindness', dataUrl: PNG_1X1 },
    ],
  },
  {
    id: 'entry-2',
    filename: 'decorative-banner.png',
    screenshotScale: 1,
    report: {
      hasText: false,
      verdict: 'NO_TEXT',
      flag: false,
      detail: 'No text detected.',
      colourPairs: [],
    },
    previewDataUrl: PNG_1X1,
    pairAssets:   [],
    cbSimAssets:  [],
  },
];

// ── Tests ─────────────────────────────────────────────────────────────────
// Skipped (not failed) when veraPDF is not available — e.g. on CI. See
// ../lib/pdf-ua/verapdf-test-utils.js.

describe.skipIf(!veraPdfAvailable)('pdf export — veraPDF PDF/UA-1 compliance', () => {
  it('produces a compliant PDF from a full mock AnalysedEntry array', async () => {
    const buffer = await buildPdf(entries, '1 June 2026 at 10:00');

    // Structural checks
    expect(buffer.length).toBeGreaterThan(1000);
    expect(buffer.slice(0, 4).toString()).toBe('%PDF');

    // veraPDF PDF/UA-1 validation
    const xml = verapdfXml(buffer, 'pdf-export-test');
    expect(xml, 'veraPDF XML should be non-empty — is verapdf on PATH (or VERAPDF_PATH set)?')
      .toBeTruthy();
    expect(xml).toContain('isCompliant="true"');
    expect(xml).toContain('profileName="PDF/UA-1 validation profile"');

    const failedMatch = xml.match(/failedChecks="(\d+)"/);
    if (failedMatch) {
      expect(parseInt(failedMatch[1], 10)).toBe(0);
    }
  });
});

describe.skipIf(!veraPdfAvailable)('pdf export — long lines and missing characters', () => {
  it('stays compliant when a line runs over pages and holds characters the font lacks', async () => {
    const odd = { ...pairFail, examples: ['\u2605 \u4E2D \u{1F600}'] };
    const e = {
      ...entries[0], filename: '\u4E2D.png', report: { ...entries[0].report, colourPairs: [odd, pairPass] },
      pairAssets: [{ pair: odd, lineSlices: Array(40).fill(PNG_1X1) }],
    };
    const xml = verapdfXml(await buildPdf([e], '1 June 2026 at 10:00'), 'pdf-long-line-test');
    expect(xml).toContain('isCompliant="true"');
  });
});

describe('PDF palette contrast (WCAG 2.2 AAA)', () => {
  const lum = (hex) => luminance(...hexToRgb(hex));

  it('declares text/background pairs', () => {
    expect(PDF_TEXT_PAIRS.length).toBeGreaterThan(0);
  });

  it.each(PDF_TEXT_PAIRS.map((p) => [p.name, p]))('%s is at least 7:1', (_name, p) => {
    expect(wcagContrast(lum(p.fg), lum(p.bg))).toBeGreaterThanOrEqual(7);
  });
});

describe('pdf text size line', () => {
  it('prints the size line for each pair, including a hand-set choice', async () => {
    const set = { ...pairFail, sizeChoice: 'large', detectedLarge: false };
    const e = { ...entries[0], report: { ...entries[0].report, colourPairs: [set] }, pairAssets: [{ pair: set, cropDataUrl: null }] };
    screenSizeStatus.mockClear();
    await buildPdf([e], '1 June 2026 at 10:00');
    expect(screenSizeStatus).toHaveBeenCalledWith(set, false);
    expect(screenSizeStatus.mock.results[0].value).toBe('Manual override (detected: under 24 px)');
  });
});

describe('pdf pass limit line', () => {
  it('asks for the line that says what a pass leaves out', async () => {
    passScopeNote.mockClear();
    await buildPdf([entries[0]], '1 June 2026 at 10:00');
    expect(passScopeNote).toHaveBeenCalled();
  });
});
