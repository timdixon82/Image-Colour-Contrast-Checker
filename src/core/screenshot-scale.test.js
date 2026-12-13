import { describe, it, expect } from 'vitest';
import { guessScreenshotScale, isFromFile, pngDpi, statedScale } from './screenshot-scale.js';
import { analyseImage } from './analyse.js';

const u32 = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const chunk = (type, data) => [...u32(data.length), ...Buffer.from(type), ...data, 0, 0, 0, 0];
const png = (...chunks) => new Uint8Array([0x89, 0x50, 0x4E, 0x47, 13, 10, 26, 10, ...chunks.flat()]);

const phys = (perMetre, unit = 1) => chunk('pHYs', [...u32(perMetre), ...u32(perMetre), unit]);
// The layout macOS writes: big-endian TIFF with XResolution and ResolutionUnit.
const exif = (dpi, unit = 2) => chunk('eXIf', [
  0x4D, 0x4D, 0, 42, ...u32(8),
  0, 2,
  0x01, 0x1A, 0, 5, ...u32(1), ...u32(38),
  0x01, 0x28, 0, 3, ...u32(1), 0, unit, 0, 0,
  ...u32(0),
  ...u32(dpi), ...u32(1)
]);

describe('pngDpi', () => {
  it('reads the eXIf density a macOS Retina screenshot carries', () => {
    expect(pngDpi(png(exif(144)))).toBe(144);
  });

  it('reads pHYs in pixels per metre', () => {
    expect(Math.round(pngDpi(png(phys(5669))))).toBe(144);
  });

  it('reads eXIf in pixels per centimetre', () => {
    expect(pngDpi(png(exif(100, 3)))).toBe(254);
  });

  it('ignores a pHYs that is only an aspect ratio, and anything after the pixels', () => {
    expect(pngDpi(png(phys(5669, 0)))).toBe(0);
    expect(pngDpi(png(chunk('IDAT', [0]), phys(5669)))).toBe(0);
  });

  it('returns 0 for other, empty or damaged files without throwing', () => {
    expect(pngDpi(new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0, 0, 0, 0, 0]))).toBe(0);
    expect(pngDpi(new Uint8Array(0))).toBe(0);
    expect(pngDpi(png(exif(144)).subarray(0, 30))).toBe(0);
    expect(pngDpi(png(chunk('eXIf', [1, 2])))).toBe(0);
  });
});

describe('guessScreenshotScale', () => {
  const none = png();

  it.each([
    ['Mac Retina screenshot of a small window', png(exif(144)), 600, 400, 2],
    ['216 dpi', png(exif(216)), 600, 400, 3],
    ['72 dpi desktop image', png(exif(72)), 1440, 900, 1],
    ['96 dpi Windows screenshot', png(phys(3780)), 1920, 1080, 1],
    ['1080p screenshot, no density', none, 1920, 1080, 1],
    ['large screenshot, no density', none, 2560, 1440, 2],
    ['large screenshot that claims 72 dpi', png(exif(72)), 2880, 1800, 2],
    ['newer phone', none, 1170, 2532, 3],
    ['older phone', none, 750, 1334, 2],
    ['small image', none, 400, 300, 1],
    ['A4 at 300 dpi, no density', none, 2480, 3508, 3],
    ['A4 landscape, no density', none, 3508, 2480, 3],
    ['US Letter at 300 dpi, no density', none, 2550, 3300, 3],
    ['A4 with 3 mm bleed, no density', none, 2551, 3579, 3],
    ['paper shape at the 2400 px limit', none, 1697, 2400, 3],
    ['paper shape just under the limit', none, 1696, 2399, 2],
    ['4:3 tablet', none, 2732, 2048, 2],
    ['4:3 tablet portrait', none, 2048, 2732, 2],
    ['7:5 tablet', none, 2800, 2000, 2],
    ['iPad Pro 11 inch', none, 2420, 1668, 2],
    ['5:4 screen', none, 2560, 2048, 2],
    ['paper shape with 300 dpi density', png(phys(11811)), 2480, 3508, 3],
    ['paper shape with 72 dpi density', png(exif(72)), 2480, 3508, 2],
    ['paper shape with 144 dpi density', png(exif(144)), 2480, 3508, 2]
  ])('%s', (_, header, width, height, expected) => {
    expect(guessScreenshotScale(header, width, height)).toBe(expected);
  });
});

describe('isFromFile: when the scale may be called read from the file', () => {
  const entry = (header, width, height, chosen) => {
    const guessedScale = guessScreenshotScale(header, width, height);
    return { statedScale: statedScale(header), guessedScale, screenshotScale: chosen ?? guessedScale };
  };

  it.each([
    ['the file states 2x', entry(png(exif(144)), 600, 400), true],
    ['the file states 3x', entry(png(exif(216)), 600, 400), true],
    ['the size rule guessed higher than the file', entry(png(exif(144)), 1170, 2532), false],
    ['the size rule alone gave 2x', entry(png(), 2560, 1440), false],
    ['the file states a standard screen', entry(png(exif(72)), 600, 400), false],
    ['the reader changed it', entry(png(exif(144)), 600, 400, 3), false]
  ])('%s', (_, given, expected) => {
    expect(isFromFile(given)).toBe(expected);
  });
});

describe('screenshot scale in analysis', () => {
  it('text that is large at 1x is normal size at 2x', () => {
    const width = 200, height = 80;
    const data = new Uint8ClampedArray(width * height * 4).fill(255);
    for (const left of [20, 40, 60]) {
      for (let y = 20; y < 60; y++) {
        for (let x = left; x < left + 8; x++) data.set([136, 136, 136], (y * width + x) * 4);
      }
    }
    const words = [{ text: 'III', score: 1, bbox: { x: 16, y: 18, w: 56, h: 44 } }];
    const pair = (screenshotScale) => analyseImage({ width, height, data }, words, screenshotScale).colourPairs[0];
    expect(pair(1)).toMatchObject({ required: 3, pass: true });
    expect(pair(2)).toMatchObject({ required: 4.5, pass: false });
    expect(pair(3)).toMatchObject({ required: 4.5, pass: false });
  });
});
