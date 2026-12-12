import { describe, it, expect } from 'vitest';
import { vestibularCheckerUrl, VESTIBULAR_CHECKER_FULL_LABEL, sizeLine, SIZE_NOTE, sizeFlippedNote, SIZE_CHOICES,
  pairButtonName, sizeControlLabel, checkerLinkName, webaimCheckerUrl,
  notImages, chosenFiles, densityLine, DENSITY_HELP } from './strings.js';
import { pairChecks } from './checks.js';

describe('vestibularCheckerUrl', () => {
  it('builds the VADChecker URL with txt and bg, hash stripped', () => {
    expect(vestibularCheckerUrl('#FFFFFF', '#122222'))
      .toBe('https://vadchecker.com/tool/?txt=ffffff&bg=122222');
  });
  it('accepts hex without a hash and lower-cases it', () => {
    expect(vestibularCheckerUrl('AbCdEf', '0C3B64'))
      .toBe('https://vadchecker.com/tool/?txt=abcdef&bg=0c3b64');
  });
  it('falls back to the bare tool URL when a colour is invalid', () => {
    const bare = 'https://vadchecker.com/tool/';
    expect(vestibularCheckerUrl('#fff', '#122222')).toBe(bare);
    expect(vestibularCheckerUrl('#ffffff', 'zzzzzz')).toBe(bare);
    expect(vestibularCheckerUrl(undefined, null)).toBe(bare);
    expect(vestibularCheckerUrl('#ffffff&x=1', '#122222')).toBe(bare);
  });
  it('keeps the new-window announcement in the full label', () => {
    expect(VESTIBULAR_CHECKER_FULL_LABEL).toContain('VADchecker');
    expect(VESTIBULAR_CHECKER_FULL_LABEL).toContain('(opens in new window)');
  });
});

describe('text size wording', () => {
  it('sizeLine names the choice and the detected size', () => {
    expect(sizeLine({ sizeChoice: 'detected', detectedLarge: true })).toBe('Text size: large. Detected from the image');
    expect(sizeLine({ sizeChoice: 'small', detectedLarge: true })).toBe('Text size: small. Manual override (detected: large)');
    expect(SIZE_CHOICES.map((c) => c.value)).toEqual(['large', 'small']);
  });
  it('choices are in pixels and the note keeps the warnings', () => {
    expect(SIZE_CHOICES.map((c) => c.label)).toEqual(['Large: 24 px or more', 'Small: under 24 px']);
    expect(SIZE_NOTE).toMatch(/may be wrong/);
    expect(SIZE_NOTE).toMatch(/Set large only if all of them are large/);
    expect(SIZE_NOTE).toMatch(/18\.66 px or more if bold/);
  });
  it('rows with the same colours never share a control or button name', () => {
    const pair = (detectedLarge, sizeChoice) => ({ fgHex: '#898989', bgHex: '#FBFBFB', detectedLarge, sizeChoice });
    const [a, b] = [pair(false, 'large'), pair(true, 'detected')];
    expect(pairButtonName(pair(false, 'detected'))).toBe('Text #898989 Background #FBFBFB, small text');
    expect(pairButtonName(a, true)).not.toBe(pairButtonName(b, true));
    expect(sizeControlLabel(a, true)).not.toBe(sizeControlLabel(b, true));
    expect(sizeControlLabel(a)).toBe('Text size for #898989 on #FBFBFB');
  });
  it('checker links start with the visible name and say which colours', () => {
    const p = { fgHex: '#898989', bgHex: '#FBFBFB' };
    expect(checkerLinkName('WebAIM', p)).toBe('WebAIM Contrast Checker, text #898989 on #FBFBFB, opens in new window');
    expect(checkerLinkName('VADchecker', p)).toBe('VADchecker, text #898989 on #FBFBFB, opens in new window');
    expect(webaimCheckerUrl('#898989', '#FBFBFB')).toBe('https://webaim.org/resources/contrastchecker/?fcolor=898989&bcolor=FBFBFB');
  });
  it('the flip label shows on the WCAG check that flipped, as the screen report reads it', () => {
    const p = {
      contrast: 3.54, pass: true, passAaa: false, required: 3, requiredAaa: 4.5,
      sizeFlipAa: true, sizeFlipAaa: false,
      cvd: { deuteranopia: { contrast: 3 }, protanopia: { contrast: 3 }, tritanopia: { contrast: 3 } }, cvdRisk: false,
      apca: { lc: 50 }, vestibular: { maxSat: 0 }, cognitive: {}
    };
    const [aa, aaa] = pairChecks(p);
    expect(aa.detail).toBe('needs 3:1 for this text size' + sizeFlippedNote('AA'));
    expect(aaa.detail).toBe('needs 4.5:1 for this text size');
  });
});

describe('step flow wording', () => {
  it('names every file that is not an image', () => {
    expect(notImages(['a.txt'])).toBe('a.txt is not an image, so it was not added.');
    expect(notImages(['a.txt', 'b.pdf'])).toBe('a.txt and b.pdf are not images, so they were not added.');
  });
  it('lists the files kept', () => {
    expect(chosenFiles(['a.png'])).toBe('1 image chosen: a.png');
  });
  it('tells the reader to check pixel density for print images', () => {
    expect(DENSITY_HELP).toContain('For print images');
    expect(densityLine(2)).toBe('Pixel density used: 2x');
  });
});
