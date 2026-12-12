import { describe, it, expect } from 'vitest';
import { vestibularCheckerUrl, VESTIBULAR_CHECKER_FULL_LABEL, sizeLine, SIZE_NOTE, sizeFlippedNote, SIZE_CHOICES } from './strings.js';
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
    expect(VESTIBULAR_CHECKER_FULL_LABEL).toContain('VADChecker');
    expect(VESTIBULAR_CHECKER_FULL_LABEL).toContain('(opens in new window)');
  });
});

describe('text size wording', () => {
  it('sizeLine names the choice and the detected size', () => {
    expect(sizeLine({ sizeChoice: 'detected', detectedLarge: true })).toBe('Text size: large. Detected from the image');
    expect(sizeLine({ sizeChoice: 'small', detectedLarge: true })).toBe('Text size: small. Manual override (detected: large)');
    expect(SIZE_CHOICES.map((c) => c.value)).toEqual(['large', 'small']);
  });
  it('the note says the detector leans strict', () => {
    expect(SIZE_NOTE).toMatch(/leans strict, so text it calls small may really be large/);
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
