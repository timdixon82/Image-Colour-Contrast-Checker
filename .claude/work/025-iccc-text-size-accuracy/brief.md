# Brief: judge text size and thin text colour more accurately

Status: active

Tier: 1

## Request

Tim asked on 2026-12-11 to fix the remaining wrong fails after pull request 118.

## Evidence

Arial on a screenshot, true ratio against the app's AA and AAA verdicts, from the Chrome run of pull request 118:

- 24 px `#767676` on white, true 4.54: AA wrong fail. 24 px is large text under WCAG, so AA needs 3:1.
- 30 px `#1b5e20`-style text at true 7.00: AAA wrong fail.
- 12 px `#222` on white, true 15.91: AA and AAA wrong fails. 10 px `#444`, true 9.74: same. Thin strokes are mostly edge pixels, so the ink reads light.

## Scope

1. Find why each case fails by measuring: size estimate, ink colour, or both.
2. Improve the size estimate. The rule in `src/core/contrast.js` (`glyphHeight`, `thresholdsFor` callers) now needs a median ink piece height of 26 px, which is much more than the 24 px font that WCAG calls large. Consider using the letters OCR found (capital and ascender letters give cap height; WCAG large is 18 pt or 14 pt bold, which is 24 or 18.66 CSS px) and the screenshot scale. Bold text counts as large from 18.66 px; say whether bold can be detected.
3. Improve the ink colour for thin text where it is safe.

## Out of scope

- OCR, detection and box handling (a separate work item splits boxes at gaps).
- Threshold numbers.
- Any change that adds a false pass compared with the live site.

## Risk and rollback

A wrong pass is the failure to avoid. A wrong fail is acceptable only when no safe rule fixes it. Rollback is reverting the pull request.

## Definition of done

- A measured table of wrong passes and wrong fails by font size, from 8 px to 64 px, for several fonts, regular and bold, on light and dark backgrounds, JPEG and PNG, at scales 1x, 2x and 3x: live site versus the change.
- Zero new wrong passes on that corpus. Wrong fails reduced; say how much, and which cases remain and why.
- OCR, detection, boxes and thresholds unchanged. Same text read on 10 sample images in Chrome.
- All tests and lint pass; version bumped; pull request opened, not merged.
- If no safe improvement exists for a case, say so with numbers and leave that case as is.
